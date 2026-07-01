// Painel admin — autenticação por ADMIN_KEY + serviço de edição do catálogo e ligas.
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import { GameError } from "./game";

export const ADMIN_COOKIE = "craque_admin";
const POSITIONS = ["GK", "DEF", "MID", "FWD"];

function adminSecret() {
  return process.env.ADMIN_KEY || "";
}
export function adminConfigured() {
  return adminSecret().length >= 6;
}
function sessionToken() {
  return crypto.createHmac("sha256", adminSecret()).update("craque-admin-session-v1").digest("hex");
}
export function verifyKey(key: string): boolean {
  const s = adminSecret();
  if (!s) return false;
  const a = Buffer.from(String(key));
  const b = Buffer.from(s);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
export function issueSession() {
  return sessionToken();
}
export async function requireAdmin() {
  if (!adminConfigured()) throw new GameError("Painel admin não configurado (defina ADMIN_KEY no ambiente)", 503);
  const store = await cookies();
  const v = store.get(ADMIN_COOKIE)?.value;
  const expected = sessionToken();
  if (!v || v.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(v), Buffer.from(expected))) {
    throw new GameError("Não autorizado", 401);
  }
}

// ------------------------- validação -------------------------
const clampInt = (v: unknown, lo: number, hi: number, fallback: number) => {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(lo, Math.min(hi, n));
};

// ------------------------- leitura -------------------------
export async function overview() {
  const comps = await prisma.competition.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { clubs: true } } },
  });
  const players = await prisma.playerCatalog.count();
  const leagues = await prisma.league.count();
  return {
    competitions: comps.map((c) => ({ id: c.id, name: c.name, country: c.country, shortName: c.shortName, clubs: c._count.clubs })),
    totals: { players, leagues },
  };
}

export async function listClubs(competitionId?: string) {
  const clubs = await prisma.clubCatalog.findMany({
    where: competitionId ? { competitionId } : undefined,
    orderBy: [{ competitionId: "asc" }, { overall: "desc" }],
    include: { competition: true, _count: { select: { players: true } } },
  });
  return clubs.map((c) => ({
    id: c.id,
    name: c.name,
    shortName: c.shortName,
    country: c.country,
    overall: c.overall,
    competition: c.competition.name,
    competitionId: c.competitionId,
    players: c._count.players,
  }));
}

export async function getClub(id: string) {
  const club = await prisma.clubCatalog.findUnique({
    where: { id },
    include: { competition: true, players: { orderBy: { overall: "desc" } } },
  });
  if (!club) throw new GameError("Clube não encontrado", 404);
  // clubes de destino p/ transferência (todos, agrupados por competição no client)
  const allClubs = await prisma.clubCatalog.findMany({
    orderBy: [{ competitionId: "asc" }, { name: "asc" }],
    include: { competition: true },
  });
  return {
    club: { id: club.id, name: club.name, shortName: club.shortName, country: club.country, overall: club.overall, competition: club.competition.name },
    players: club.players,
    transferTargets: allClubs
      .filter((c) => c.id !== club.id)
      .map((c) => ({ id: c.id, name: c.name, competition: c.competition.shortName })),
  };
}

// ------------------------- escrita -------------------------
export async function updateClub(id: string, input: Record<string, unknown>) {
  const club = await prisma.clubCatalog.findUnique({ where: { id } });
  if (!club) throw new GameError("Clube não encontrado", 404);
  const data: Record<string, unknown> = {};
  if (typeof input.name === "string" && input.name.trim()) data.name = input.name.trim().slice(0, 60);
  if (typeof input.shortName === "string" && input.shortName.trim()) data.shortName = input.shortName.trim().toUpperCase().slice(0, 4);
  if (typeof input.country === "string" && input.country.trim()) data.country = input.country.trim().slice(0, 40);
  if (input.overall !== undefined) data.overall = clampInt(input.overall, 40, 99, club.overall);
  await prisma.clubCatalog.update({ where: { id }, data });
  return { ok: true };
}

const ATTRS = ["pace", "shooting", "passing", "dribbling", "defending", "physical"] as const;

export async function updatePlayer(id: string, input: Record<string, unknown>) {
  const player = await prisma.playerCatalog.findUnique({ where: { id } });
  if (!player) throw new GameError("Jogador não encontrado", 404);
  const data: Record<string, unknown> = {};
  if (typeof input.name === "string" && input.name.trim()) data.name = input.name.trim().slice(0, 60);
  if (typeof input.nationality === "string" && input.nationality.trim()) data.nationality = input.nationality.trim().slice(0, 40);
  if (typeof input.position === "string" && POSITIONS.includes(input.position)) data.position = input.position;
  if (input.age !== undefined) data.age = clampInt(input.age, 15, 45, player.age);
  if (input.overall !== undefined) data.overall = clampInt(input.overall, 30, 99, player.overall);
  if (input.potential !== undefined) data.potential = clampInt(input.potential, 30, 99, player.potential);
  if (input.value !== undefined) data.value = clampInt(input.value, 0, 500, player.value);
  for (const a of ATTRS) {
    if (input[a] !== undefined) data[a] = clampInt(input[a], 1, 99, player[a]);
  }
  await prisma.playerCatalog.update({ where: { id }, data });
  await recalcClubOverall(player.clubId);
  return { ok: true };
}

export async function transferPlayer(id: string, toClubId: string) {
  const player = await prisma.playerCatalog.findUnique({ where: { id } });
  if (!player) throw new GameError("Jogador não encontrado", 404);
  const target = await prisma.clubCatalog.findUnique({ where: { id: toClubId } });
  if (!target) throw new GameError("Clube de destino não encontrado", 404);
  const fromClubId = player.clubId;
  await prisma.playerCatalog.update({ where: { id }, data: { clubId: toClubId } });
  await recalcClubOverall(fromClubId);
  await recalcClubOverall(toClubId);
  return { ok: true, from: fromClubId, to: toClubId };
}

export async function addPlayer(clubId: string, input: Record<string, unknown>) {
  const club = await prisma.clubCatalog.findUnique({ where: { id: clubId } });
  if (!club) throw new GameError("Clube não encontrado", 404);
  const overall = clampInt(input.overall, 30, 99, 65);
  const position = typeof input.position === "string" && POSITIONS.includes(input.position) ? input.position : "MID";
  const created = await prisma.playerCatalog.create({
    data: {
      name: (typeof input.name === "string" && input.name.trim() ? input.name.trim() : "Novo Jogador").slice(0, 60),
      nationality: (typeof input.nationality === "string" && input.nationality.trim() ? input.nationality.trim() : "Brasil").slice(0, 40),
      position,
      age: clampInt(input.age, 15, 45, 24),
      overall,
      potential: clampInt(input.potential, 30, 99, overall),
      pace: clampInt(input.pace, 1, 99, overall),
      shooting: clampInt(input.shooting, 1, 99, overall),
      passing: clampInt(input.passing, 1, 99, overall),
      dribbling: clampInt(input.dribbling, 1, 99, overall),
      defending: clampInt(input.defending, 1, 99, overall),
      physical: clampInt(input.physical, 1, 99, overall),
      value: clampInt(input.value, 0, 500, 0),
      clubId,
    },
  });
  await recalcClubOverall(clubId);
  return { id: created.id };
}

export async function deletePlayer(id: string) {
  const player = await prisma.playerCatalog.findUnique({ where: { id } });
  if (!player) throw new GameError("Jogador não encontrado", 404);
  await prisma.playerCatalog.delete({ where: { id } });
  await recalcClubOverall(player.clubId);
  return { ok: true };
}

async function recalcClubOverall(clubId: string) {
  const players = await prisma.playerCatalog.findMany({
    where: { clubId },
    orderBy: { overall: "desc" },
    take: 14,
    select: { overall: true },
  });
  if (players.length === 0) return;
  const overall = Math.round(players.reduce((s, p) => s + p.overall, 0) / players.length);
  await prisma.clubCatalog.update({ where: { id: clubId }, data: { overall } });
}

// ------------------------- ligas (saves) -------------------------
export async function listLeagues() {
  const leagues = await prisma.league.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { teams: true } }, teams: { where: { isAI: false }, select: { id: true } } },
  });
  const comps = await prisma.competition.findMany();
  const compById = new Map(comps.map((c) => [c.id, c.name]));
  return leagues.map((l) => ({
    code: l.code,
    name: l.name,
    competition: compById.get(l.competitionId) ?? "?",
    status: l.status,
    currentRound: l.currentRound,
    totalRounds: l.totalRounds,
    teams: l._count.teams,
    humans: l.teams.length,
    createdAt: l.createdAt,
  }));
}

export async function deleteLeague(code: string) {
  const league = await prisma.league.findUnique({ where: { code: code.toUpperCase() } });
  if (!league) throw new GameError("Liga não encontrada", 404);
  await prisma.league.delete({ where: { id: league.id } }); // cascata remove teams/squad/fixtures
  return { ok: true };
}
