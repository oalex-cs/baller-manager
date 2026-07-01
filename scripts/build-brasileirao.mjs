// Constrói os clubes do Brasileirão a partir das notas do Sofascore e mescla no data/players.json.
// Fonte: data/sofascore_brasileirao_2026_raw.txt (notas médias por jogador, Série A 2026).
// O overall é derivado da NOTA DE DESEMPENHO (com regressão por nº de jogos), conforme pedido.
// Uso: node scripts/build-brasileirao.mjs
import fs from "node:fs";
import path from "node:path";

const RAW = path.join(process.cwd(), "data", "sofascore_brasileirao_2026_raw.txt");
const OUT = path.join(process.cwd(), "data", "players.json");

const POS = { G: "GK", D: "DEF", M: "MID", F: "FWD" };

// ---- helpers ----
function unescapeUnicode(s) {
  return s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
}
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0);
}
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

// Nota Sofascore -> overall. Regressão por nº de jogos para não superestimar amostras pequenas.
function ratingToOverall(rating, apps) {
  const priorMean = 6.7, priorW = 3;
  const eff = (rating * apps + priorMean * priorW) / (apps + priorW);
  const overall = Math.round(60 + (eff - 6.2) * 20);
  return clamp(overall, 57, 87);
}

// Atributos derivados de overall + posição (com leve variação determinística por jogador).
const OFFSETS = {
  GK:  { pace: -18, shooting: -25, passing: -10, dribbling: -15, defending: 0,  physical: 2 },
  DEF: { pace: -4,  shooting: -16, passing: -5,  dribbling: -8,  defending: 7,  physical: 5 },
  MID: { pace: -2,  shooting: -3,  passing: 6,   dribbling: 4,   defending: -3, physical: -1 },
  FWD: { pace: 4,   shooting: 8,   passing: -4,  dribbling: 6,   defending: -16, physical: -2 },
};
function deriveAttrs(overall, position, id) {
  const off = OFFSETS[position];
  const attr = {};
  for (const k of ["pace", "shooting", "passing", "dribbling", "defending", "physical"]) {
    const jitter = (hash(id + k) % 7) - 3; // -3..+3
    attr[k] = clamp(Math.round(overall + off[k] + jitter), 40, 94);
  }
  return attr;
}

// ---- parse ----
const lines = fs.readFileSync(RAW, "utf8").split(/\r?\n/);
const teams = [];
let cur = null;
for (const line of lines) {
  if (!line.trim() || line.startsWith("#")) continue;
  if (line.startsWith("@")) {
    const [key, name, short, sofaId] = line.slice(1).split("|");
    cur = { key, name, short, sofaId, players: [] };
    teams.push(cur);
    continue;
  }
  const [id, name, pos, rating, apps] = line.split("|");
  if (!cur || !id) continue;
  cur.players.push({ id, name: unescapeUnicode(name), pos: POS[pos] || "MID", rating: parseFloat(rating), apps: parseInt(apps, 10) || 0 });
}

// ---- build clubs ----
const MAX_SQUAD = 25;
const clubs = teams.map((t) => {
  let squad = t.players.map((p) => {
    const overall = ratingToOverall(p.rating, p.apps);
    const age = 20 + (hash(p.id + "age") % 15); // 20-34 (cosmético)
    const potential = clamp(overall + Math.max(0, Math.round((28 - age) / 2)), overall, 94);
    const value = Math.max(0, Math.round((overall - 58) * 1.6)); // milhões (cosmético)
    return {
      name: p.name,
      nationality: "Brasil", // Sofascore top-players não traz nação; ver limitação no README
      position: p.pos,
      age,
      overall,
      potential,
      ...deriveAttrs(overall, p.pos, p.id),
      value,
    };
  });
  squad.sort((a, b) => b.overall - a.overall);
  // garante ao menos 2 goleiros no elenco cortado
  const top = squad.slice(0, MAX_SQUAD);
  const gks = top.filter((p) => p.position === "GK");
  if (gks.length < 2) {
    const extraGks = squad.filter((p) => p.position === "GK" && !top.includes(p)).slice(0, 2 - gks.length);
    top.splice(top.length - extraGks.length, extraGks.length, ...extraGks);
  }
  // overall do clube = média dos 14 melhores (reflete melhor a força do time titular)
  const core = [...top].sort((a, b) => b.overall - a.overall).slice(0, 14);
  const overall = Math.round(core.reduce((s, p) => s + p.overall, 0) / core.length);
  return { name: t.name, shortName: t.short, country: "Brasil", competitionKey: "BRA", overall, players: top };
});

// ---- merge into players.json (substitui os clubes BRA, mantém a Europa) ----
const data = JSON.parse(fs.readFileSync(OUT, "utf8"));
const before = data.clubs.length;
data.clubs = data.clubs.filter((c) => c.competitionKey !== "BRA").concat(clubs);
data.clubs.sort((a, b) => a.competitionKey.localeCompare(b.competitionKey) || b.overall - a.overall);
const braNote = " | Brasileirão: Sofascore (nota->overall), season 2026";
if (!(data.source || "").includes("Sofascore")) data.source = (data.source || "") + braNote;
fs.writeFileSync(OUT, JSON.stringify(data, null, 0));

// ---- resumo ----
const braClubs = data.clubs.filter((c) => c.competitionKey === "BRA");
console.log(`Clubes BRA: ${braClubs.length} (antes total ${before}, agora ${data.clubs.length})`);
console.log("Jogadores BRA:", braClubs.reduce((s, c) => s + c.players.length, 0));
const rank = [...braClubs].sort((a, b) => b.overall - a.overall);
console.log("\nForça dos clubes (overall médio):");
for (const c of rank) console.log(`  ${String(c.overall).padStart(2)}  ${c.name}`);
console.log("\nTop 8 jogadores do Brasileirão:");
const all = braClubs.flatMap((c) => c.players.map((p) => ({ ...p, club: c.shortName })));
all.sort((a, b) => b.overall - a.overall);
for (const p of all.slice(0, 8)) console.log(`  ${p.overall}  ${p.name} (${p.club}, ${p.position})`);
