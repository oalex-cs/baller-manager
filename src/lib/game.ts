// Serviço de jogo — regras e orquestração sobre o Prisma.
// Chamado pelos Route Handlers. Todas as funções rodam no servidor.
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { newLeagueCode, newToken } from "./tokens";
import { generateFixtures, totalRounds } from "./fixtures";
import { selectStarters, FORMATIONS, type SelectablePlayer } from "./lineup";
import { makeRng, hashSeed } from "./engine/rng";
import { simulateMatch, type EnginePlayer, type EngineTeam, type Position } from "./engine/simulate";

// ------------------------- helpers -------------------------

function parseTactics(raw: string): { mentality: number; tempo: number } {
  try {
    const t = JSON.parse(raw);
    return {
      mentality: Math.max(-2, Math.min(2, Number(t.mentality) || 0)),
      tempo: Math.max(-1, Math.min(1, Number(t.tempo) || 0)),
    };
  } catch {
    return { mentality: 0, tempo: 0 };
  }
}

function parseIds(raw: string): string[] {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

class GameError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}
export { GameError };

// ------------------------- leitura pública -------------------------

export async function listCompetitions() {
  const comps = await prisma.competition.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { clubs: true } } },
  });
  return comps.map((c) => ({ id: c.id, name: c.name, country: c.country, shortName: c.shortName, clubs: c._count.clubs }));
}

// ------------------------- criação / lobby -------------------------

export async function createLeague(name: string, competitionId: string) {
  const comp = await prisma.competition.findUnique({
    where: { id: competitionId },
    include: { clubs: true },
  });
  if (!comp) throw new GameError("Competição não encontrada", 404);
  if (comp.clubs.length < 2) throw new GameError("Competição sem clubes suficientes", 400);

  // código único
  let code = newLeagueCode();
  for (let i = 0; i < 5; i++) {
    const exists = await prisma.league.findUnique({ where: { code } });
    if (!exists) break;
    code = newLeagueCode();
  }
  const hostToken = newToken();

  const league = await prisma.league.create({
    data: {
      code,
      name: name?.trim() || `${comp.name} dos Amigos`,
      competitionId,
      hostToken,
      status: "lobby",
      doubleRound: true,
      totalRounds: totalRounds(comp.clubs.length, true),
      teams: {
        create: comp.clubs.map((club) => ({ clubCatalogId: club.id, isAI: true })),
      },
    },
  });
  return { id: league.id, code: league.code, name: league.name, hostToken };
}

export async function getState(code: string) {
  const league = await prisma.league.findUnique({
    where: { code: code.toUpperCase() },
    include: {
      teams: { include: { club: true } },
      fixtures: { include: { homeTeam: { include: { club: true } }, awayTeam: { include: { club: true } } }, orderBy: { round: "asc" } },
    },
  });
  if (!league) throw new GameError("Liga não encontrada", 404);
  const comp = await prisma.competition.findUnique({ where: { id: league.competitionId } });

  const teams = [...league.teams].sort(
    (a, b) =>
      b.points - a.points ||
      b.goalsFor - b.goalsAgainst - (a.goalsFor - a.goalsAgainst) ||
      b.goalsFor - a.goalsFor ||
      a.club.name.localeCompare(b.club.name),
  );

  // artilheiros (apenas se a temporada começou)
  let topScorers: { name: string; club: string; goals: number }[] = [];
  if (league.status !== "lobby") {
    const scorers = await prisma.squadPlayer.findMany({
      where: { team: { leagueId: league.id }, goals: { gt: 0 } },
      orderBy: { goals: "desc" },
      take: 15,
      include: { player: true, team: { include: { club: true } } },
    });
    topScorers = scorers.map((s) => ({ name: s.player.name, club: s.team.club.shortName, goals: s.goals }));
  }

  return {
    league: {
      code: league.code,
      name: league.name,
      status: league.status,
      currentRound: league.currentRound,
      totalRounds: league.totalRounds,
      competition: comp ? { name: comp.name, country: comp.country } : null,
    },
    teams: teams.map((t, i) => ({
      id: t.id,
      pos: i + 1,
      club: t.club.name,
      short: t.club.shortName,
      overall: t.club.overall,
      manager: t.managerName,
      isAI: t.isAI,
      played: t.played,
      won: t.won,
      drawn: t.drawn,
      lost: t.lost,
      goalsFor: t.goalsFor,
      goalsAgainst: t.goalsAgainst,
      gd: t.goalsFor - t.goalsAgainst,
      points: t.points,
    })),
    fixtures: league.fixtures.map((f) => ({
      id: f.id,
      round: f.round,
      homeTeamId: f.homeTeamId,
      awayTeamId: f.awayTeamId,
      home: f.homeTeam.club.shortName,
      away: f.awayTeam.club.shortName,
      homeName: f.homeTeam.club.name,
      awayName: f.awayTeam.club.name,
      played: f.played,
      homeGoals: f.homeGoals,
      awayGoals: f.awayGoals,
      events: f.events ? JSON.parse(f.events) : [],
    })),
    topScorers,
  };
}

export async function claimClub(code: string, teamId: string, managerName: string) {
  const name = managerName?.trim();
  if (!name) throw new GameError("Informe um apelido", 400);
  const league = await prisma.league.findUnique({ where: { code: code.toUpperCase() } });
  if (!league) throw new GameError("Liga não encontrada", 404);
  const team = await prisma.team.findFirst({ where: { id: teamId, leagueId: league.id } });
  if (!team) throw new GameError("Clube não encontrado nesta liga", 404);
  if (!team.isAI) throw new GameError("Este clube já tem um técnico", 409);

  const managerToken = newToken();
  await prisma.team.update({
    where: { id: team.id },
    data: { managerName: name, managerToken, isAI: false },
  });
  return { teamId: team.id, managerToken };
}

// ------------------------- temporada -------------------------

export async function startSeason(code: string, hostToken: string) {
  const league = await prisma.league.findUnique({
    where: { code: code.toUpperCase() },
    include: { teams: true },
  });
  if (!league) throw new GameError("Liga não encontrada", 404);
  if (league.hostToken !== hostToken) throw new GameError("Apenas o host pode iniciar a temporada", 403);
  if (league.status !== "lobby") throw new GameError("A temporada já começou", 409);
  if (league.teams.length < 2) throw new GameError("Poucos clubes para iniciar", 400);

  // popula elencos (SquadPlayer) a partir do catálogo
  for (const team of league.teams) {
    const club = await prisma.clubCatalog.findUnique({ where: { id: team.clubCatalogId }, include: { players: true } });
    if (!club) continue;
    await prisma.squadPlayer.createMany({
      data: club.players.map((p) => ({ teamId: team.id, playerCatalogId: p.id })),
    });
  }

  // gera a tabela de jogos
  const pairs = generateFixtures(league.teams.map((t) => t.id), league.doubleRound);
  await prisma.fixture.createMany({
    data: pairs.map((p) => ({ leagueId: league.id, round: p.round, homeTeamId: p.homeId, awayTeamId: p.awayId })),
  });

  await prisma.league.update({ where: { id: league.id }, data: { status: "active", currentRound: 0 } });
  return { status: "active", totalRounds: league.totalRounds };
}

// ------------------------- escalação -------------------------

export async function saveLineup(
  code: string,
  teamId: string,
  managerToken: string,
  input: { formation?: string; starterIds?: string[]; tactics?: { mentality?: number; tempo?: number } },
) {
  const league = await prisma.league.findUnique({ where: { code: code.toUpperCase() } });
  if (!league) throw new GameError("Liga não encontrada", 404);
  const team = await prisma.team.findFirst({ where: { id: teamId, leagueId: league.id } });
  if (!team) throw new GameError("Clube não encontrado", 404);
  if (team.managerToken !== managerToken) throw new GameError("Sem permissão para escalar este clube", 403);

  const formation = input.formation && FORMATIONS[input.formation] ? input.formation : team.formation;
  const tactics = {
    mentality: Math.max(-2, Math.min(2, Number(input.tactics?.mentality) || 0)),
    tempo: Math.max(-1, Math.min(1, Number(input.tactics?.tempo) || 0)),
  };
  // valida os ids da escalação (devem pertencer ao elenco)
  let starterIds: string[] = [];
  if (Array.isArray(input.starterIds)) {
    const squadIds = new Set((await prisma.squadPlayer.findMany({ where: { teamId: team.id }, select: { id: true } })).map((s) => s.id));
    starterIds = input.starterIds.filter((id) => squadIds.has(id)).slice(0, 11);
  }
  await prisma.team.update({
    where: { id: team.id },
    data: { formation, tactics: JSON.stringify(tactics), starterIds: JSON.stringify(starterIds) },
  });
  return { ok: true };
}

// detalhe do elenco + escalação atual (para a tela de tática)
export async function getTeamDetail(code: string, teamId: string) {
  const league = await prisma.league.findUnique({ where: { code: code.toUpperCase() } });
  if (!league) throw new GameError("Liga não encontrada", 404);
  const team = await prisma.team.findFirst({
    where: { id: teamId, leagueId: league.id },
    include: { club: true, squad: { include: { player: true } } },
  });
  if (!team) throw new GameError("Clube não encontrado", 404);
  const nextRound = league.currentRound + 1;
  const squad = team.squad
    .map((sp) => ({
      id: sp.id,
      name: sp.player.name,
      position: sp.player.position as Position,
      nationality: sp.player.nationality,
      age: sp.player.age,
      overall: sp.player.overall,
      pace: sp.player.pace,
      shooting: sp.player.shooting,
      passing: sp.player.passing,
      dribbling: sp.player.dribbling,
      defending: sp.player.defending,
      physical: sp.player.physical,
      fitness: sp.fitness,
      form: sp.form,
      morale: sp.morale,
      goals: sp.goals,
      injured: sp.injuredUntil >= nextRound,
      suspended: sp.suspendedGames > 0,
    }))
    .sort((a, b) => b.overall - a.overall);
  return {
    team: { id: team.id, club: team.club.name, short: team.club.shortName, manager: team.managerName, isAI: team.isAI },
    formation: team.formation,
    tactics: parseTactics(team.tactics),
    starterIds: parseIds(team.starterIds),
    squad,
    leagueStatus: league.status,
  };
}

// ------------------------- avançar rodada (simulação) -------------------------

type SquadRow = {
  id: string;
  fitness: number;
  form: number;
  morale: number;
  injuredUntil: number;
  suspendedGames: number;
  goals: number;
  appearances: number;
  yellows: number;
  reds: number;
  player: {
    position: string;
    overall: number;
    shooting: number;
    dribbling: number;
    pace: number;
    passing: number;
    defending: number;
    physical: number;
    name: string;
  };
};

function buildEngineTeam(
  teamId: string,
  teamName: string,
  squad: SquadRow[],
  starterIds: string[],
  formation: string,
  tactics: { mentality: number; tempo: number },
  round: number,
): { engine: EngineTeam; starterSet: Set<string> } {
  const available = squad.filter((s) => s.injuredUntil < round && s.suspendedGames <= 0);
  const byId = new Map(available.map((s) => [s.id, s]));
  const selectable: SelectablePlayer[] = available.map((s) => ({
    id: s.id,
    position: s.player.position as Position,
    overall: s.player.overall,
    fitness: s.fitness,
  }));

  // começa pela escalação do manager (só os disponíveis) e completa até 11
  let chosen = starterIds.filter((id) => byId.has(id));
  if (chosen.length < 11) {
    const auto = selectStarters(selectable, formation);
    for (const id of auto) {
      if (chosen.length >= 11) break;
      if (!chosen.includes(id)) chosen.push(id);
    }
  }
  chosen = chosen.slice(0, 11);

  const starters: EnginePlayer[] = chosen.map((id) => {
    const s = byId.get(id)!;
    return {
      id: s.id,
      name: s.player.name,
      position: s.player.position as Position,
      shooting: s.player.shooting,
      dribbling: s.player.dribbling,
      pace: s.player.pace,
      passing: s.player.passing,
      defending: s.player.defending,
      physical: s.player.physical,
      overall: s.player.overall,
      fitness: s.fitness,
      form: s.form,
      morale: s.morale,
    };
  });
  return {
    engine: { id: teamId, name: teamName, starters, mentality: tactics.mentality, tempo: tactics.tempo },
    starterSet: new Set(chosen),
  };
}

export async function advanceRound(code: string, hostToken: string) {
  const league = await prisma.league.findUnique({ where: { code: code.toUpperCase() }, include: { teams: true } });
  if (!league) throw new GameError("Liga não encontrada", 404);
  if (league.hostToken !== hostToken) throw new GameError("Apenas o host pode avançar a rodada", 403);
  if (league.status !== "active") throw new GameError("A liga não está em andamento", 409);

  const round = league.currentRound + 1;
  if (round > league.totalRounds) throw new GameError("Temporada encerrada", 409);

  const fixtures = await prisma.fixture.findMany({
    where: { leagueId: league.id, round, played: false },
    include: {
      homeTeam: { include: { club: true, squad: { include: { player: true } } } },
      awayTeam: { include: { club: true, squad: { include: { player: true } } } },
    },
  });

  if (fixtures.length === 0) throw new GameError("Rodada já processada", 409);

  const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
  const ops: Prisma.PrismaPromise<unknown>[] = [];

  // classificação incremental sobre o estado atual dos times (derivada só desta rodada)
  const stats = new Map(
    league.teams.map((t) => [
      t.id,
      { played: t.played, won: t.won, drawn: t.drawn, lost: t.lost, gf: t.goalsFor, ga: t.goalsAgainst, points: t.points },
    ]),
  );

  const played = new Set<string>(); // titulares que jogaram
  const goalsBy = new Map<string, number>();
  const yellowsBy = new Map<string, number>();
  const redsBy = new Map<string, number>();
  const injuries = new Map<string, number>(); // id -> injuredUntil
  const formByTeam = new Map<string, number>(); // delta de forma por time
  const squadRows: { row: SquadRow; teamId: string }[] = [];
  const participating = new Set<string>();

  for (const fx of fixtures) {
    const home = buildEngineTeam(
      fx.homeTeamId, fx.homeTeam.club.shortName, fx.homeTeam.squad as SquadRow[],
      parseIds(fx.homeTeam.starterIds), fx.homeTeam.formation, parseTactics(fx.homeTeam.tactics), round,
    );
    const away = buildEngineTeam(
      fx.awayTeamId, fx.awayTeam.club.shortName, fx.awayTeam.squad as SquadRow[],
      parseIds(fx.awayTeam.starterIds), fx.awayTeam.formation, parseTactics(fx.awayTeam.tactics), round,
    );
    const result = simulateMatch(home.engine, away.engine, makeRng(`${league.id}:${round}:${fx.id}`));

    ops.push(
      prisma.fixture.update({
        where: { id: fx.id },
        data: { played: true, homeGoals: result.homeGoals, awayGoals: result.awayGoals, events: JSON.stringify(result.events) },
      }),
    );

    home.starterSet.forEach((id) => played.add(id));
    away.starterSet.forEach((id) => played.add(id));

    for (const ev of result.events) {
      if (ev.type === "goal") goalsBy.set(ev.playerId, (goalsBy.get(ev.playerId) || 0) + 1);
      else if (ev.type === "yellow") yellowsBy.set(ev.playerId, (yellowsBy.get(ev.playerId) || 0) + 1);
      else if (ev.type === "red") redsBy.set(ev.playerId, (redsBy.get(ev.playerId) || 0) + 1);
      else if (ev.type === "injury") injuries.set(ev.playerId, round + 1 + (hashSeed(fx.id + ev.playerId) % 3));
    }

    // classificação e forma
    const hg = result.homeGoals, ag = result.awayGoals;
    const h = stats.get(fx.homeTeamId)!, a = stats.get(fx.awayTeamId)!;
    h.played++; a.played++; h.gf += hg; h.ga += ag; a.gf += ag; a.ga += hg;
    if (hg > ag) { h.won++; h.points += 3; a.lost++; formByTeam.set(fx.homeTeamId, 8); formByTeam.set(fx.awayTeamId, -6); }
    else if (hg < ag) { a.won++; a.points += 3; h.lost++; formByTeam.set(fx.homeTeamId, -6); formByTeam.set(fx.awayTeamId, 8); }
    else { h.drawn++; a.drawn++; h.points += 1; a.points += 1; formByTeam.set(fx.homeTeamId, 1); formByTeam.set(fx.awayTeamId, 1); }

    participating.add(fx.homeTeamId); participating.add(fx.awayTeamId);
    for (const sp of fx.homeTeam.squad as SquadRow[]) squadRows.push({ row: sp, teamId: fx.homeTeamId });
    for (const sp of fx.awayTeam.squad as SquadRow[]) squadRows.push({ row: sp, teamId: fx.awayTeamId });
  }

  // deltas por jogador — usa os dados já carregados (sem query extra)
  for (const { row: sp, teamId } of squadRows) {
    const startedNow = played.has(sp.id);
    const fitness = clamp(startedNow ? sp.fitness - 14 : sp.fitness + 12);
    let suspended = sp.suspendedGames > 0 ? sp.suspendedGames - 1 : 0; // cumpre um jogo se estava suspenso
    const newYellows = yellowsBy.get(sp.id) || 0;
    const newReds = redsBy.get(sp.id) || 0;
    const yellows = sp.yellows + newYellows;
    if (newYellows > 0 && Math.floor(yellows / 5) > Math.floor(sp.yellows / 5)) suspended += 1; // a cada 5 amarelos
    if (newReds > 0) suspended += newReds; // vermelho = 1 jogo
    const injuredUntil = injuries.has(sp.id) ? Math.max(sp.injuredUntil, injuries.get(sp.id)!) : sp.injuredUntil;
    const fd = formByTeam.get(teamId) || 0;
    const form = clamp(sp.form + (startedNow ? fd : Math.round(fd / 2)));
    const morale = clamp(sp.morale + Math.round(fd / 2));
    ops.push(
      prisma.squadPlayer.update({
        where: { id: sp.id },
        data: {
          fitness, form, morale,
          suspendedGames: suspended,
          yellows,
          reds: sp.reds + newReds,
          injuredUntil,
          goals: sp.goals + (goalsBy.get(sp.id) || 0),
          appearances: sp.appearances + (startedNow ? 1 : 0),
        },
      }),
    );
  }

  // classificação — só os times que jogaram nesta rodada
  for (const id of participating) {
    const s = stats.get(id)!;
    ops.push(
      prisma.team.update({
        where: { id },
        data: { played: s.played, won: s.won, drawn: s.drawn, lost: s.lost, goalsFor: s.gf, goalsAgainst: s.ga, points: s.points },
      }),
    );
  }

  const finished = round >= league.totalRounds;
  ops.push(prisma.league.update({ where: { id: league.id }, data: { currentRound: round, status: finished ? "finished" : "active" } }));

  // tudo numa única transação em lote (rápido e seguro no Postgres/Neon)
  await prisma.$transaction(ops);
  return { round, finished, matches: fixtures.length };
}
