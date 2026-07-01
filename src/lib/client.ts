// Cliente de API (lado do navegador) + tipos das respostas.

export type Competition = { id: string; name: string; country: string; shortName: string; clubs: number };

export type MatchEventDto = {
  minute: number;
  type: "goal" | "yellow" | "red" | "injury";
  teamId: string;
  playerId: string;
  playerName: string;
};

export type StateTeam = {
  id: string;
  pos: number;
  club: string;
  short: string;
  overall: number;
  manager: string | null;
  isAI: boolean;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  gd: number;
  points: number;
};

export type StateFixture = {
  id: string;
  round: number;
  homeTeamId: string;
  awayTeamId: string;
  home: string;
  away: string;
  homeName: string;
  awayName: string;
  played: boolean;
  homeGoals: number | null;
  awayGoals: number | null;
  events: MatchEventDto[];
};

export type LeagueState = {
  league: {
    code: string;
    name: string;
    status: "lobby" | "active" | "finished";
    currentRound: number;
    totalRounds: number;
    competition: { name: string; country: string } | null;
  };
  teams: StateTeam[];
  fixtures: StateFixture[];
  topScorers: { name: string; club: string; goals: number }[];
};

export type Position = "GK" | "DEF" | "MID" | "FWD";

export type SquadPlayerDto = {
  id: string;
  name: string;
  position: Position;
  nationality: string;
  age: number;
  overall: number;
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  physical: number;
  fitness: number;
  form: number;
  morale: number;
  goals: number;
  injured: boolean;
  suspended: boolean;
};

export type TeamDetail = {
  team: { id: string; club: string; short: string; manager: string | null; isAI: boolean };
  formation: string;
  tactics: { mentality: number; tempo: number };
  starterIds: string[];
  squad: SquadPlayerDto[];
  leagueStatus: "lobby" | "active" | "finished";
};

async function parse<T>(r: Response): Promise<T> {
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((data as { error?: string }).error || `Erro ${r.status}`);
  return data as T;
}

export const api = {
  competitions: () => fetch("/api/competitions").then((r) => parse<Competition[]>(r)),

  createLeague: (name: string, competitionId: string) =>
    fetch("/api/leagues", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, competitionId }),
    }).then((r) => parse<{ id: string; code: string; name: string; hostToken: string }>(r)),

  state: (code: string) => fetch(`/api/leagues/${code}`).then((r) => parse<LeagueState>(r)),

  claim: (code: string, teamId: string, managerName: string) =>
    fetch(`/api/leagues/${code}/claim`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ teamId, managerName }),
    }).then((r) => parse<{ teamId: string; managerToken: string }>(r)),

  start: (code: string, hostToken: string) =>
    fetch(`/api/leagues/${code}/start`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ hostToken }),
    }).then((r) => parse<{ status: string; totalRounds: number }>(r)),

  advance: (code: string, hostToken: string) =>
    fetch(`/api/leagues/${code}/advance`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ hostToken }),
    }).then((r) => parse<{ round: number; finished: boolean; matches: number }>(r)),

  teamDetail: (code: string, teamId: string) =>
    fetch(`/api/leagues/${code}/teams/${teamId}`).then((r) => parse<TeamDetail>(r)),

  saveLineup: (
    code: string,
    teamId: string,
    managerToken: string,
    payload: { formation: string; starterIds: string[]; tactics: { mentality: number; tempo: number } },
  ) =>
    fetch(`/api/leagues/${code}/teams/${teamId}/lineup`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ managerToken, ...payload }),
    }).then((r) => parse<{ ok: boolean }>(r)),
};
