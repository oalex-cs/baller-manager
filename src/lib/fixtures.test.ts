import { describe, it, expect } from "vitest";
import { generateFixtures, totalRounds } from "./fixtures";

function pairKey(a: string, b: string) {
  return [a, b].sort().join("|");
}

describe("generateFixtures", () => {
  it("turno único: cada dupla joga uma vez, contagem correta", () => {
    const teams = ["A", "B", "C", "D", "E", "F"];
    const fx = generateFixtures(teams, false);
    const n = teams.length;
    expect(fx.length).toBe((n * (n - 1)) / 2);
    expect(totalRounds(n, false)).toBe(n - 1);
    const seen = new Set(fx.map((f) => pairKey(f.homeId, f.awayId)));
    expect(seen.size).toBe(fx.length); // sem repetição de confronto
    // cada time joga n-1 vezes
    const games: Record<string, number> = {};
    for (const f of fx) { games[f.homeId] = (games[f.homeId] || 0) + 1; games[f.awayId] = (games[f.awayId] || 0) + 1; }
    for (const t of teams) expect(games[t]).toBe(n - 1);
  });

  it("returno: cada dupla joga duas vezes com mando trocado", () => {
    const teams = ["A", "B", "C", "D"];
    const fx = generateFixtures(teams, true);
    expect(fx.length).toBe(teams.length * (teams.length - 1));
    // conta confrontos com mando específico
    const withVenue = new Set(fx.map((f) => `${f.homeId}>${f.awayId}`));
    expect(withVenue.size).toBe(fx.length); // todo par (casa,fora) é único
    // para cada A>B existe B>A
    for (const f of fx) expect(withVenue.has(`${f.awayId}>${f.homeId}`)).toBe(true);
  });

  it("número ímpar de times: gera bye sem confrontos inválidos", () => {
    const teams = ["A", "B", "C", "D", "E"];
    const fx = generateFixtures(teams, false);
    expect(fx.every((f) => f.homeId !== "__BYE__" && f.awayId !== "__BYE__")).toBe(true);
    expect(fx.length).toBe((teams.length * (teams.length - 1)) / 2);
    // cada rodada tem no máximo floor(n/2) jogos
    const byRound: Record<number, number> = {};
    for (const f of fx) byRound[f.round] = (byRound[f.round] || 0) + 1;
    for (const r of Object.keys(byRound)) expect(byRound[Number(r)]).toBeLessThanOrEqual(2);
  });
});
