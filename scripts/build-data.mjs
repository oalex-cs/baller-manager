// Curadoria da base real -> data/players.json
// Fonte: dataset FC/FIFA (players_20.csv). Dados reais de jogador/clube/liga/nação/atributos.
//   Origem: https://raw.githubusercontent.com/ifrankandrade/data-visualization/main/datasets/players_20.csv
// Uso: node scripts/build-data.mjs <caminho-do-players.csv>
// Filtra Top-5 Europa + Brasileirão, agrupa por clube, normaliza posições e atributos.

import fs from "node:fs";
import path from "node:path";

const csvPath = process.argv[2];
if (!csvPath) {
  console.error("Informe o caminho do players.csv: node scripts/build-data.mjs <csv>");
  process.exit(1);
}

// Competições-alvo: mapeia o league_name do CSV para nossa Competition.
const COMPETITIONS = [
  { key: "BRA", name: "Brasileirão Série A", country: "Brasil", shortName: "Brasileirão", csv: "Campeonato Brasileiro Série A" },
  { key: "ENG", name: "Premier League", country: "Inglaterra", shortName: "Premier League", csv: "English Premier League" },
  { key: "ESP", name: "La Liga", country: "Espanha", shortName: "La Liga", csv: "Spain Primera Division" },
  { key: "ITA", name: "Serie A", country: "Itália", shortName: "Serie A", csv: "Italian Serie A" },
  { key: "GER", name: "Bundesliga", country: "Alemanha", shortName: "Bundesliga", csv: "German 1. Bundesliga" },
  { key: "FRA", name: "Ligue 1", country: "França", shortName: "Ligue 1", csv: "French Ligue 1" },
];
const csvToComp = new Map(COMPETITIONS.map((c) => [c.csv, c]));

const MAX_SQUAD = 23; // mantém os 23 melhores por clube
const MIN_SQUAD = 14; // descarta clubes com menos que isso (não dá pra escalar/rodar)

function parseCSV(text) {
  const rows = [];
  let row = [], field = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false; }
      else field += c;
    } else {
      if (c === '"') inQuotes = true;
      else if (c === ",") { row.push(field); field = ""; }
      else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
      else if (c === "\r") { /* skip */ }
      else field += c;
    }
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows;
}

function posGroup(playerPositions) {
  const primary = (playerPositions || "").split(",")[0].trim().toUpperCase();
  if (primary === "GK") return "GK";
  if (["CB", "LB", "RB", "LWB", "RWB"].includes(primary)) return "DEF";
  if (["CDM", "CM", "CAM", "LM", "RM", "DM", "LCM", "RCM"].includes(primary)) return "MID";
  if (["LW", "RW", "ST", "CF", "LF", "RF", "LS", "RS"].includes(primary)) return "FWD";
  return "MID"; // fallback seguro
}

function shortCode(name, used) {
  // gera um código de 3 letras único e legível a partir do nome do clube
  const clean = name.replace(/[^A-Za-zÀ-ÿ ]/g, " ").trim();
  const words = clean.split(/\s+/).filter(Boolean);
  const stop = new Set(["FC", "CF", "AC", "SC", "AS", "SS", "RC", "CD", "UD", "DE", "DO", "DA", "CLUB", "FUTBOL", "CALCIO", "REAL", "ATHLETIC", "ATLETICO"]);
  let base = words.filter((w) => !stop.has(w.toUpperCase()));
  if (base.length === 0) base = words;
  let code;
  if (base.length >= 3) code = base.slice(0, 3).map((w) => w[0]).join("");
  else if (base.length === 2) code = (base[0].slice(0, 2) + base[1][0]);
  else code = base[0].slice(0, 3);
  code = code.toUpperCase().slice(0, 3).padEnd(3, "X");
  let final = code, n = 1;
  while (used.has(final)) { final = (code.slice(0, 2) + (n++)).toUpperCase(); }
  used.add(final);
  return final;
}

const text = fs.readFileSync(csvPath, "utf8");
const rows = parseCSV(text);
const header = rows[0];
const H = Object.fromEntries(header.map((h, i) => [h, i]));
const num = (v, d = 0) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : d; };

// agrupa por (competição, clube)
const clubsMap = new Map(); // clubName -> { comp, players: [] }
for (let r = 1; r < rows.length; r++) {
  const row = rows[r];
  const comp = csvToComp.get(row[H.league_name]);
  if (!comp) continue;
  const clubName = row[H.club_name];
  if (!clubName) continue;
  const pos = posGroup(row[H.player_positions]);
  const isGK = pos === "GK";
  // atributos: para GK usa os gk_* nos 6 slots pra ter números coerentes
  const attr = isGK
    ? {
        pace: num(row[H.gk_speed], 45), shooting: num(row[H.gk_kicking], 55),
        passing: num(row[H.gk_handling], 55), dribbling: num(row[H.gk_reflexes], 60),
        defending: num(row[H.gk_positioning], 55), physical: num(row[H.gk_diving], 60),
      }
    : {
        pace: num(row[H.pace], 60), shooting: num(row[H.shooting], 55),
        passing: num(row[H.passing], 58), dribbling: num(row[H.dribbling], 60),
        defending: num(row[H.defending], 50), physical: num(row[H.physic], 62),
      };
  const player = {
    name: row[H.short_name] || row[H.long_name],
    nationality: row[H.nationality],
    position: pos,
    age: num(row[H.age], 24),
    overall: num(row[H.overall], 60),
    potential: num(row[H.potential], 65),
    ...attr,
    value: Math.max(0, Math.round(num(row[H.value_eur], 0) / 1e6)), // milhões de euros
  };
  if (!clubsMap.has(clubName)) clubsMap.set(clubName, { comp, name: clubName, players: [] });
  clubsMap.get(clubName).players.push(player);
}

// monta saída: ordena elenco por overall, corta em MAX_SQUAD, garante MIN_SQUAD e cobertura por setor
const usedCodes = new Set();
const clubs = [];
for (const c of clubsMap.values()) {
  c.players.sort((a, b) => b.overall - a.overall);
  const squad = c.players.slice(0, MAX_SQUAD);
  const byPos = (p) => squad.filter((x) => x.position === p).length;
  if (squad.length < MIN_SQUAD) continue;
  if (byPos("GK") < 1 || byPos("DEF") < 3 || byPos("MID") < 3 || byPos("FWD") < 1) continue;
  const overall = Math.round(squad.reduce((s, p) => s + p.overall, 0) / squad.length);
  clubs.push({
    name: c.name,
    shortName: shortCode(c.name, usedCodes),
    country: c.comp.country,
    competitionKey: c.comp.key,
    overall,
    players: squad,
  });
}
clubs.sort((a, b) => (a.competitionKey.localeCompare(b.competitionKey)) || b.overall - a.overall);

const out = {
  source: "players_20.csv (FC/FIFA dataset) — dados reais de jogador/clube/liga/nação",
  generatedAt: new Date().toISOString(),
  competitions: COMPETITIONS.map(({ key, name, country, shortName }) => ({ key, name, country, shortName })),
  clubs,
};

const outDir = path.join(process.cwd(), "data");
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, "players.json");
fs.writeFileSync(outPath, JSON.stringify(out, null, 0));

// resumo
const perComp = {};
for (const c of clubs) perComp[c.competitionKey] = (perComp[c.competitionKey] || 0) + 1;
const totalPlayers = clubs.reduce((s, c) => s + c.players.length, 0);
console.log("Escrito:", outPath);
console.log("Clubes por competição:", perComp);
console.log("Total de clubes:", clubs.length, "| Total de jogadores:", totalPlayers);
console.log("Tamanho JSON (KB):", Math.round(fs.statSync(outPath).size / 1024));
const sizes = clubs.map((c) => c.players.length).sort((a, b) => a - b);
console.log("Elenco min/mediana/max:", sizes[0], sizes[Math.floor(sizes.length / 2)], sizes[sizes.length - 1]);
console.log("Amostra:", clubs[0].name, `(${clubs[0].shortName}, ovr ${clubs[0].overall})`, "top:", clubs[0].players[0].name, clubs[0].players[0].overall);
