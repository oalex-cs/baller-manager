"use client";
import { use, useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type Position, type SquadPlayerDto, type TeamDetail } from "@/lib/client";
import { useTeamDetail } from "@/lib/hooks";
import { useIdentity } from "@/lib/identity";
import { FORMATIONS } from "@/lib/lineup";
import { Ovr, PosTag, MiniBar, Spinner, ErrorBox } from "@/components/ui";

const FORMATION_KEYS = Object.keys(FORMATIONS);
const POS_ORDER: Position[] = ["GK", "DEF", "MID", "FWD"];
const POS_TITLE: Record<Position, string> = { GK: "Goleiros", DEF: "Defensores", MID: "Meio-campo", FWD: "Atacantes" };

function mentalityLabel(v: number) {
  return ["Muito defensivo", "Defensivo", "Equilibrado", "Ofensivo", "Muito ofensivo"][v + 2] ?? "Equilibrado";
}
function tempoLabel(v: number) {
  return ["Cadenciado", "Normal", "Acelerado"][v + 1] ?? "Normal";
}

export default function TimePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const CODE = code.toUpperCase();
  const { manager, ready } = useIdentity(CODE);
  const { data, isLoading, error } = useTeamDetail(CODE, manager?.teamId);

  if (!ready) return <Spinner />;
  if (!manager)
    return (
      <div className="card p-5 text-center text-sm">
        <p className="mb-3">Você ainda não assumiu um clube nesta liga.</p>
        <Link href={`/liga/${CODE}`} className="btn btn-primary">Escolher um clube</Link>
      </div>
    );
  if (isLoading) return <Spinner label="Carregando elenco..." />;
  if (error) return <ErrorBox message={(error as Error).message} />;
  if (!data) return null;

  return <Editor key={manager.teamId} code={CODE} teamId={manager.teamId} managerToken={manager.managerToken} detail={data} />;
}

function Editor({ code, teamId, managerToken, detail }: { code: string; teamId: string; managerToken: string; detail: TeamDetail }) {
  const qc = useQueryClient();
  const [formation, setFormation] = useState(detail.formation);
  const [mentality, setMentality] = useState(detail.tactics.mentality);
  const [tempo, setTempo] = useState(detail.tactics.tempo);
  const [starters, setStarters] = useState<Set<string>>(new Set(detail.starterIds));

  const save = useMutation({
    mutationFn: () =>
      api.saveLineup(code, teamId, managerToken, { formation, starterIds: [...starters], tactics: { mentality, tempo } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["team", code, teamId] }),
  });

  const toggle = (p: SquadPlayerDto) => {
    if (p.injured || p.suspended) return;
    setStarters((prev) => {
      const next = new Set(prev);
      if (next.has(p.id)) next.delete(p.id);
      else if (next.size < 11) next.add(p.id);
      return next;
    });
    save.reset();
  };

  const autoPick = () => { setStarters(new Set()); save.reset(); };

  const grouped = POS_ORDER.map((pos) => ({ pos, players: detail.squad.filter((p) => p.position === pos) }));
  const count = starters.size;

  return (
    <div className="grid gap-5">
      <div className="flex items-center gap-3">
        <div>
          <p className="text-lg font-bold leading-tight">{detail.team.club}</p>
          <p className="muted text-xs">Técnico: {detail.team.manager}</p>
        </div>
      </div>

      {/* Tática */}
      <div className="card p-4">
        <p className="mb-2 text-sm font-bold uppercase tracking-wide text-[color:var(--muted)]">Formação</p>
        <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto">
          {FORMATION_KEYS.map((f) => (
            <button key={f} onClick={() => setFormation(f)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold ${
                f === formation ? "bg-emerald-500 text-emerald-950" : "bg-[color:var(--bg-soft)] text-[color:var(--muted)]"
              }`}>
              {f}
            </button>
          ))}
        </div>

        <div className="mb-3">
          <div className="mb-1 flex justify-between text-sm"><span className="muted">Mentalidade</span><span className="font-semibold">{mentalityLabel(mentality)}</span></div>
          <input type="range" min={-2} max={2} step={1} value={mentality} onChange={(e) => setMentality(Number(e.target.value))} className="w-full accent-emerald-500" />
        </div>
        <div>
          <div className="mb-1 flex justify-between text-sm"><span className="muted">Ritmo</span><span className="font-semibold">{tempoLabel(tempo)}</span></div>
          <input type="range" min={-1} max={1} step={1} value={tempo} onChange={(e) => setTempo(Number(e.target.value))} className="w-full accent-emerald-500" />
        </div>
      </div>

      {/* Escalação */}
      <div>
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-sm font-bold uppercase tracking-wide text-[color:var(--muted)]">
            Escalação <span className={count === 11 ? "text-emerald-400" : "text-amber-400"}>{count}/11</span>
          </h2>
          <button onClick={autoPick} className="text-xs font-semibold text-emerald-400">Escalação automática</button>
        </div>
        {count === 0 && <p className="muted mb-2 px-1 text-xs">Nenhum titular marcado → o time joga com escalação automática (melhor XI disponível).</p>}

        <div className="grid gap-3">
          {grouped.map((g) => (
            <div key={g.pos}>
              <p className="mb-1 px-1 text-xs font-semibold text-[color:var(--muted)]">{POS_TITLE[g.pos]}</p>
              <div className="card divide-y divide-[color:var(--border)]">
                {g.players.map((p) => {
                  const on = starters.has(p.id);
                  const unavailable = p.injured || p.suspended;
                  return (
                    <button key={p.id} onClick={() => toggle(p)} disabled={unavailable}
                      className={`flex w-full items-center gap-3 px-3 py-2.5 text-left ${on ? "bg-emerald-500/10" : ""} ${unavailable ? "opacity-45" : "active:scale-[0.99]"}`}>
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${on ? "border-emerald-400 bg-emerald-400 text-emerald-950" : "border-[color:var(--border)]"}`}>
                        {on ? "✓" : ""}
                      </span>
                      <PosTag pos={p.position} />
                      <Ovr n={p.overall} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium">{p.name}</span>
                          {p.injured && <span className="rounded bg-rose-500/20 px-1 text-[10px] text-rose-300">lesão</span>}
                          {p.suspended && <span className="rounded bg-amber-500/20 px-1 text-[10px] text-amber-300">susp.</span>}
                          {p.goals > 0 && <span className="text-[10px] text-emerald-400">⚽{p.goals}</span>}
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="w-8 text-[10px] text-[color:var(--muted)]">FÍS</span>
                          <MiniBar value={p.fitness} tone={p.fitness < 55 ? "amber" : "emerald"} />
                        </div>
                      </div>
                      <span className="muted text-[11px]">{p.age}a</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Barra de salvar fixa */}
      <div className="fixed inset-x-0 bottom-16 z-10 mx-auto max-w-md px-4">
        <button onClick={() => save.mutate()} disabled={save.isPending}
          className="btn btn-primary w-full shadow-lg shadow-black/40">
          {save.isPending ? "Salvando..." : save.isSuccess ? "✓ Escalação salva" : "Salvar escalação e tática"}
        </button>
      </div>
      <div className="h-6" />
    </div>
  );
}
