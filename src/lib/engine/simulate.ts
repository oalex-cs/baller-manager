// Motor de partida — função pura e determinística.
// Recebe dois times (XI titular + tática) e um RNG semeado; devolve placar + eventos.
import type { Rng } from "./rng";
import { poisson, randInt, weightedPick } from "./rng";

export type Position = "GK" | "DEF" | "MID" | "FWD";

export interface EnginePlayer {
  id: string;
  name: string;
  position: Position;
  shooting: number;
  dribbling: number;
  pace: number;
  passing: number;
  defending: number;
  physical: number;
  overall: number;
  fitness: number; // 0-100
  form: number; // 0-100
  morale: number; // 0-100
}

export interface EngineTeam {
  id: string;
  name: string;
  starters: EnginePlayer[]; // idealmente 11
  mentality: number; // -2 (defensivo) .. +2 (ofensivo)
  tempo: number; // -1 .. +1 (0 = normal)
}

export type MatchEventType = "goal" | "yellow" | "red" | "injury";

export interface MatchEvent {
  minute: number;
  type: MatchEventType;
  teamId: string;
  playerId: string;
  playerName: string;
}

export interface MatchResult {
  homeGoals: number;
  awayGoals: number;
  events: MatchEvent[];
}

// Peso de cada posição para ataque e defesa do time.
const ATTACK_W: Record<Position, number> = { GK: 0, DEF: 0.15, MID: 0.5, FWD: 1 };
const DEFENSE_W: Record<Position, number> = { GK: 1.1, DEF: 1, MID: 0.5, FWD: 0.15 };

// Modificador de condição do jogador (fitness/forma/moral).
function condition(p: EnginePlayer): number {
  const fit = 0.75 + 0.25 * (p.fitness / 100);
  const frm = 0.92 + 0.16 * (p.form / 100);
  const mor = 0.96 + 0.08 * (p.morale / 100);
  return fit * frm * mor;
}

function offScore(p: EnginePlayer): number {
  if (p.position === "GK") return 20;
  return 0.34 * p.shooting + 0.24 * p.dribbling + 0.18 * p.pace + 0.24 * p.passing;
}

function defScore(p: EnginePlayer): number {
  if (p.position === "GK") return p.overall; // qualidade do goleiro ancora a defesa
  return 0.58 * p.defending + 0.42 * p.physical;
}

export function teamStrength(team: EngineTeam): { attack: number; defense: number } {
  let aNum = 0, aDen = 0, dNum = 0, dDen = 0;
  for (const p of team.starters) {
    const c = condition(p);
    const aw = ATTACK_W[p.position];
    const dw = DEFENSE_W[p.position];
    aNum += offScore(p) * aw * c;
    aDen += aw;
    dNum += defScore(p) * dw * c;
    dDen += dw;
  }
  const attack = aDen > 0 ? aNum / aDen : 40;
  const defense = dDen > 0 ? dNum / dDen : 40;
  const attMult = 1 + 0.06 * team.mentality + 0.04 * team.tempo;
  const defMult = 1 - 0.05 * team.mentality;
  return { attack: attack * attMult, defense: defense * defMult };
}

const BASE_XG = 1.32;
const HOME_FACTOR = 1.15;
const AWAY_FACTOR = 0.92;
const EXP = 1.5;

function expectedGoals(attack: number, oppDefense: number, homeFactor: number): number {
  const ratio = attack / Math.max(1, oppDefense);
  const xg = BASE_XG * Math.pow(ratio, EXP) * homeFactor;
  return Math.min(5, Math.max(0.18, xg));
}

export function simulateMatch(home: EngineTeam, away: EngineTeam, rng: Rng): MatchResult {
  const hs = teamStrength(home);
  const as = teamStrength(away);
  const xgH = expectedGoals(hs.attack, as.defense, HOME_FACTOR);
  const xgA = expectedGoals(as.attack, hs.defense, AWAY_FACTOR);

  const homeGoals = poisson(rng, xgH);
  const awayGoals = poisson(rng, xgA);

  const events: MatchEvent[] = [];

  const addGoals = (team: EngineTeam, n: number) => {
    if (team.starters.length === 0) return;
    for (let i = 0; i < n; i++) {
      const scorer = weightedPick(rng, team.starters, (p) => offScore(p) * (ATTACK_W[p.position] + 0.1));
      events.push({ minute: randInt(rng, 1, 90), type: "goal", teamId: team.id, playerId: scorer.id, playerName: scorer.name });
    }
  };
  addGoals(home, homeGoals);
  addGoals(away, awayGoals);

  const addCards = (team: EngineTeam, aggression: number) => {
    if (team.starters.length === 0) return;
    const yc = poisson(rng, 1.4 + 0.2 * aggression);
    for (let i = 0; i < yc; i++) {
      const pl = weightedPick(rng, team.starters, (p) => DEFENSE_W[p.position] + 0.2);
      const red = rng() < 0.05;
      events.push({ minute: randInt(rng, 1, 90), type: red ? "red" : "yellow", teamId: team.id, playerId: pl.id, playerName: pl.name });
    }
  };
  addCards(home, -home.mentality);
  addCards(away, -away.mentality);

  const addInjury = (team: EngineTeam) => {
    if (team.starters.length === 0) return;
    if (rng() < 0.07) {
      const pl = team.starters[randInt(rng, 0, team.starters.length - 1)];
      events.push({ minute: randInt(rng, 1, 90), type: "injury", teamId: team.id, playerId: pl.id, playerName: pl.name });
    }
  };
  addInjury(home);
  addInjury(away);

  events.sort((a, b) => a.minute - b.minute);
  return { homeGoals, awayGoals, events };
}
