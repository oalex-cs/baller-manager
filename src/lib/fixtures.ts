// Gerador de tabela round-robin (método do círculo). Suporta returno (ida e volta).

export interface FixturePair {
  round: number;
  homeId: string;
  awayId: string;
}

export function generateFixtures(teamIds: string[], doubleRound: boolean): FixturePair[] {
  const ids = [...teamIds];
  const hasBye = ids.length % 2 === 1;
  if (hasBye) ids.push("__BYE__");

  const n = ids.length;
  const roundsPerLeg = n - 1;
  const half = n / 2;
  const arr = ids.slice();
  const fixtures: FixturePair[] = [];

  for (let r = 0; r < roundsPerLeg; r++) {
    for (let i = 0; i < half; i++) {
      const a = arr[i];
      const b = arr[n - 1 - i];
      if (a === "__BYE__" || b === "__BYE__") continue;
      // Alterna mando por rodada para equilibrar jogos em casa/fora.
      if (r % 2 === 0) fixtures.push({ round: r + 1, homeId: a, awayId: b });
      else fixtures.push({ round: r + 1, homeId: b, awayId: a });
    }
    // Rotaciona mantendo o primeiro fixo.
    arr.splice(1, 0, arr.pop() as string);
  }

  if (doubleRound) {
    const firstLeg = fixtures.slice();
    for (const f of firstLeg) {
      fixtures.push({ round: f.round + roundsPerLeg, homeId: f.awayId, awayId: f.homeId });
    }
  }

  return fixtures;
}

export function totalRounds(teamCount: number, doubleRound: boolean): number {
  const base = teamCount % 2 === 1 ? teamCount : teamCount - 1;
  return doubleRound ? base * 2 : base;
}
