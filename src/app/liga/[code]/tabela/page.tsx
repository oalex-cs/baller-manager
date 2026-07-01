"use client";
import { use } from "react";
import { useLeagueState } from "@/lib/hooks";
import { useIdentity } from "@/lib/identity";
import { Spinner, ErrorBox } from "@/components/ui";

export default function TabelaPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const CODE = code.toUpperCase();
  const { data, isLoading, error } = useLeagueState(CODE);
  const { manager } = useIdentity(CODE);

  if (isLoading) return <Spinner label="Carregando tabela..." />;
  if (error) return <ErrorBox message={(error as Error).message} />;
  if (!data) return null;

  if (data.league.status === "lobby")
    return <p className="muted mt-10 text-center text-sm">A tabela aparece quando a temporada começar.</p>;

  const myTeamId = manager?.teamId;

  return (
    <div className="grid gap-6">
      <div>
        <h2 className="mb-2 px-1 text-sm font-bold uppercase tracking-wide text-[color:var(--muted)]">Classificação</h2>
        <div className="card overflow-hidden">
          <div className="grid grid-cols-[24px_1fr_repeat(4,22px)_34px] items-center gap-1 border-b border-[color:var(--border)] px-3 py-2 text-[11px] font-semibold text-[color:var(--muted)]">
            <span>#</span>
            <span>Clube</span>
            <span className="text-center">J</span>
            <span className="text-center">V</span>
            <span className="text-center">E</span>
            <span className="text-center">D</span>
            <span className="text-center">Pts</span>
          </div>
          {data.teams.map((t) => {
            const mine = t.id === myTeamId;
            const zone =
              t.pos <= 4 ? "border-l-2 border-l-emerald-400" : t.pos >= data.teams.length - 2 ? "border-l-2 border-l-rose-500/70" : "border-l-2 border-l-transparent";
            return (
              <div
                key={t.id}
                className={`grid grid-cols-[24px_1fr_repeat(4,22px)_34px] items-center gap-1 px-3 py-2 text-sm ${zone} ${
                  mine ? "bg-emerald-500/10" : ""
                }`}
              >
                <span className="tabular-nums text-[color:var(--muted)]">{t.pos}</span>
                <span className="flex items-center gap-2 truncate">
                  <b className="text-xs text-[color:var(--muted)]">{t.short}</b>
                  <span className="truncate">{t.club}</span>
                </span>
                <span className="text-center tabular-nums text-[color:var(--muted)]">{t.played}</span>
                <span className="text-center tabular-nums">{t.won}</span>
                <span className="text-center tabular-nums">{t.drawn}</span>
                <span className="text-center tabular-nums">{t.lost}</span>
                <span className="text-center font-bold tabular-nums">{t.points}</span>
              </div>
            );
          })}
        </div>
        <div className="muted mt-2 flex gap-4 px-1 text-[11px]">
          <span><b className="text-emerald-400">▎</b> zona de cima</span>
          <span><b className="text-rose-500">▎</b> rebaixamento</span>
        </div>
      </div>

      {data.topScorers.length > 0 && (
        <div>
          <h2 className="mb-2 px-1 text-sm font-bold uppercase tracking-wide text-[color:var(--muted)]">Artilheiros</h2>
          <div className="card divide-y divide-[color:var(--border)]">
            {data.topScorers.map((s, i) => (
              <div key={i} className="flex items-center justify-between px-4 py-2.5 text-sm">
                <span className="flex items-center gap-3">
                  <span className="w-4 text-center text-[color:var(--muted)]">{i + 1}</span>
                  <span className="font-medium">{s.name}</span>
                  <span className="muted text-xs">{s.club}</span>
                </span>
                <span className="font-bold text-emerald-400">{s.goals}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
