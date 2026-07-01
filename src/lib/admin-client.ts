// Cliente do painel admin (navegador).

export type AdminOverview = {
  competitions: { id: string; name: string; country: string; shortName: string; clubs: number }[];
  totals: { players: number; leagues: number };
};
export type AdminClubRow = {
  id: string; name: string; shortName: string; country: string; overall: number;
  competition: string; competitionId: string; players: number;
};
export type AdminPlayer = {
  id: string; name: string; nationality: string; position: "GK" | "DEF" | "MID" | "FWD";
  age: number; overall: number; potential: number;
  pace: number; shooting: number; passing: number; dribbling: number; defending: number; physical: number;
  value: number; clubId: string;
};
export type AdminClubDetail = {
  club: { id: string; name: string; shortName: string; country: string; overall: number; competition: string };
  players: AdminPlayer[];
  transferTargets: { id: string; name: string; competition: string }[];
};
export type AdminLeague = {
  code: string; name: string; competition: string; status: string;
  currentRound: number; totalRounds: number; teams: number; humans: number; createdAt: string;
};

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { ...init, headers: { "content-type": "application/json", ...(init?.headers || {}) } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((data as { error?: string }).error || `Erro ${r.status}`);
  return data as T;
}

export const admin = {
  me: () => req<{ ok: boolean }>("/api/admin/me"),
  login: (key: string) => req<{ ok: boolean }>("/api/admin/login", { method: "POST", body: JSON.stringify({ key }) }),
  logout: () => req<{ ok: boolean }>("/api/admin/logout", { method: "POST" }),

  overview: () => req<AdminOverview>("/api/admin/overview"),
  clubs: (competitionId?: string) => req<AdminClubRow[]>(`/api/admin/clubs${competitionId ? `?competitionId=${competitionId}` : ""}`),
  club: (id: string) => req<AdminClubDetail>(`/api/admin/clubs/${id}`),
  updateClub: (id: string, body: Partial<AdminClubRow>) => req<{ ok: boolean }>(`/api/admin/clubs/${id}`, { method: "PATCH", body: JSON.stringify(body) }),

  updatePlayer: (id: string, body: Partial<AdminPlayer>) => req<{ ok: boolean }>(`/api/admin/players/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deletePlayer: (id: string) => req<{ ok: boolean }>(`/api/admin/players/${id}`, { method: "DELETE" }),
  transferPlayer: (id: string, toClubId: string) => req<{ ok: boolean }>(`/api/admin/players/${id}/transfer`, { method: "POST", body: JSON.stringify({ toClubId }) }),
  addPlayer: (clubId: string, body: Partial<AdminPlayer>) => req<{ id: string }>(`/api/admin/clubs/${clubId}/players`, { method: "POST", body: JSON.stringify(body) }),

  leagues: () => req<AdminLeague[]>("/api/admin/leagues"),
  deleteLeague: (code: string) => req<{ ok: boolean }>(`/api/admin/leagues/${code}`, { method: "DELETE" }),
};
