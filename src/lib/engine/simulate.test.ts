import { describe, it, expect } from "vitest";
import { makeRng, poisson } from "./rng";
import { simulateMatch, teamStrength, type EnginePlayer, type EngineTeam, type Position } from "./simulate";

function player(id: string, position: Position, base: number): EnginePlayer {
  return {
    id, name: id, position,
    shooting: base, dribbling: base, pace: base, passing: base,
    defending: base, physical: base, overall: base,
    fitness: 100, form: 50, morale: 75,
  };
}

function makeTeam(id: string, base: number): EngineTeam {
  const starters: EnginePlayer[] = [
    player(`${id}-gk`, "GK", base),
    ...Array.from({ length: 4 }, (_, i) => player(`${id}-d${i}`, "DEF", base)),
    ...Array.from({ length: 4 }, (_, i) => player(`${id}-m${i}`, "MID", base)),
    ...Array.from({ length: 2 }, (_, i) => player(`${id}-f${i}`, "FWD", base)),
  ];
  return { id, name: id, starters, mentality: 0, tempo: 0 };
}

describe("simulateMatch", () => {
  it("é determinístico: mesma seed => mesmo resultado", () => {
    const home = makeTeam("home", 78);
    const away = makeTeam("away", 74);
    const a = simulateMatch(home, away, makeRng("liga:1:fx"));
    const b = simulateMatch(home, away, makeRng("liga:1:fx"));
    expect(a).toEqual(b);
  });

  it("número de eventos de gol bate com o placar", () => {
    const home = makeTeam("home", 80);
    const away = makeTeam("away", 70);
    const res = simulateMatch(home, away, makeRng("x:1:y"));
    const homeGoalEvents = res.events.filter((e) => e.type === "goal" && e.teamId === "home").length;
    const awayGoalEvents = res.events.filter((e) => e.type === "goal" && e.teamId === "away").length;
    expect(homeGoalEvents).toBe(res.homeGoals);
    expect(awayGoalEvents).toBe(res.awayGoals);
  });

  it("time mais forte vence a maioria dos jogos em N simulações", () => {
    const strong = makeTeam("strong", 85);
    const weak = makeTeam("weak", 65);
    let strongWins = 0, weakWins = 0;
    const N = 200;
    for (let i = 0; i < N; i++) {
      const r = simulateMatch(strong, weak, makeRng(`sim:${i}`));
      if (r.homeGoals > r.awayGoals) strongWins++;
      else if (r.awayGoals > r.homeGoals) weakWins++;
    }
    expect(strongWins).toBeGreaterThan(weakWins * 2);
  });

  it("vantagem de casa: mesmo time em casa marca mais na média", () => {
    const t = makeTeam("t", 75);
    let homeGoals = 0, awayGoals = 0;
    const N = 300;
    for (let i = 0; i < N; i++) {
      const r = simulateMatch(makeTeam("h", 75), makeTeam("a", 75), makeRng(`hs:${i}`));
      homeGoals += r.homeGoals; awayGoals += r.awayGoals;
    }
    expect(homeGoals).toBeGreaterThan(awayGoals);
  });

  it("mentalidade ofensiva aumenta o ataque e reduz a defesa", () => {
    const balanced = makeTeam("b", 75);
    const attacking = { ...makeTeam("b", 75), mentality: 2 };
    const sb = teamStrength(balanced);
    const sa = teamStrength(attacking);
    expect(sa.attack).toBeGreaterThan(sb.attack);
    expect(sa.defense).toBeLessThan(sb.defense);
  });
});

describe("poisson", () => {
  it("média amostral aproxima lambda", () => {
    const rng = makeRng("poisson-test");
    const lambda = 1.4;
    const N = 20000;
    let sum = 0;
    for (let i = 0; i < N; i++) sum += poisson(rng, lambda);
    const mean = sum / N;
    expect(Math.abs(mean - lambda)).toBeLessThan(0.1);
  });
});
