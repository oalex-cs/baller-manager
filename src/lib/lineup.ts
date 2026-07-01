// Formações e seleção automática de escalação (usada pela IA e como fallback).
import type { Position } from "./engine/simulate";

export const FORMATIONS: Record<string, { DEF: number; MID: number; FWD: number }> = {
  "4-4-2": { DEF: 4, MID: 4, FWD: 2 },
  "4-3-3": { DEF: 4, MID: 3, FWD: 3 },
  "4-5-1": { DEF: 4, MID: 5, FWD: 1 },
  "3-5-2": { DEF: 3, MID: 5, FWD: 2 },
  "5-3-2": { DEF: 5, MID: 3, FWD: 2 },
  "3-4-3": { DEF: 3, MID: 4, FWD: 3 },
};

export const DEFAULT_FORMATION = "4-4-2";

export interface SelectablePlayer {
  id: string;
  position: Position;
  overall: number;
  fitness: number;
}

function rating(p: SelectablePlayer): number {
  return p.overall * (0.7 + 0.3 * (p.fitness / 100));
}

/**
 * Seleciona 11 titulares a partir dos jogadores disponíveis, respeitando a formação.
 * Escolhe o melhor GK, depois preenche DEF/MID/FWD por rating, cobrindo faltas com sobras.
 * Retorna os ids na ordem [GK, DEF..., MID..., FWD...].
 */
export function selectStarters(available: SelectablePlayer[], formation: string): string[] {
  const shape = FORMATIONS[formation] ?? FORMATIONS[DEFAULT_FORMATION];
  const pool = [...available].sort((a, b) => rating(b) - rating(a));
  const used = new Set<string>();
  const picked: string[] = [];

  const takeBest = (filter: (p: SelectablePlayer) => boolean): SelectablePlayer | undefined => {
    for (const p of pool) {
      if (!used.has(p.id) && filter(p)) {
        used.add(p.id);
        return p;
      }
    }
    return undefined;
  };

  // Goleiro (se não houver GK disponível, usa o pior rateado como improviso).
  const gk = takeBest((p) => p.position === "GK") ?? takeBest(() => true);
  if (gk) picked.push(gk.id);

  const fillRole = (pos: Position, count: number) => {
    for (let i = 0; i < count; i++) {
      const p = takeBest((x) => x.position === pos);
      if (p) picked.push(p.id);
    }
  };
  fillRole("DEF", shape.DEF);
  fillRole("MID", shape.MID);
  fillRole("FWD", shape.FWD);

  // Completa até 11 com quem sobrou (qualquer posição de linha), do melhor para o pior.
  while (picked.length < 11) {
    const p = takeBest((x) => x.position !== "GK");
    if (!p) break;
    picked.push(p.id);
  }
  return picked.slice(0, 11);
}
