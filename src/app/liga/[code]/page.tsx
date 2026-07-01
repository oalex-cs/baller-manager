"use client";
import { use, useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type LeagueState, type StateTeam } from "@/lib/client";
import { useLeagueState } from "@/lib/hooks";
import { useIdentity } from "@/lib/identity";
import { Ovr, Spinner, ErrorBox } from "@/components/ui";

export default function LigaHome({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const CODE = code.toUpperCase();
  const { data, isLoading, error } = useLeagueState(CODE);
  const identity = useIdentity(CODE);

  if (isLoading || !identity.ready) return <Spinner label="Carregando liga..." />;
  if (error) return (
    <div className="grid gap-3">
      <ErrorBox message={(error as Error).message} />
      <Link href="/" className="btn btn-ghost">Voltar ao início</Link>
    </div>
  );
  if (!data) return null;

  if (data.league.status === "lobby") return <Lobby code={CODE} data={data} identity={identity} />;
  return <Dashboard code={CODE} data={data} identity={identity} />;
}

type Identity = ReturnType<typeof useIdentity>;

function Lobby({ code, data, identity }: { code: string; data: LeagueState; identity: Identity }) {
  const qc = useQueryClient();
  const [claiming, setClaiming] = useState<StateTeam | null>(null);
  const [nick, setNick] = useState(identity.manager?.managerName ?? "");
  const invalidate = () => qc.invalidateQueries({ queryKey: ["state", code] });

  const claim = useMutation({
    mutationFn: (v: { teamId: string; name: string }) => api.claim(code, v.teamId, v.name),
    onSuccess: (res, v) => {
      identity.saveManager({ teamId: res.teamId, managerToken: res.managerToken, managerName: v.name });
      setClaiming(null);
      invalidate();
    },
  });

  const start = useMutation({
    mutationFn: () => api.start(code, identity.hostToken as string),
    onSuccess: invalidate,
  });

  const humans = data.teams.filter((t) => !t.isAI).length;
  const myTeamId = identity.manager?.teamId;

  return (
    <div className="grid gap-5">
      <div className="card border-emerald-500/30 bg-emerald-500/5 p-4 text-center">
        <p className="muted text-xs uppercase tracking-wide">Código da liga</p>
        <p className="my-1 text-3xl font-black tracking-[0.3em] text-emerald-300">{code}</p>
        <p className="muted text-xs">Compartilhe com os amigos para eles entrarem</p>
      </div>

      {identity.hostToken && (
        <div className="card p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="font-semibold">Você é o host</p>
              <p className="muted text-xs">{humans} clube(s) com técnico · o resto joga como IA</p>
            </div>
          </div>
          {start.isError && <p className="mb-2 text-sm text-rose-300">{(start.error as Error).message}</p>}
          <button className="btn btn-primary w-full" disabled={start.isPending} onClick={() => start.mutate()}>
            {start.isPending ? "Gerando temporada..." : "Iniciar temporada ⚽"}
          </button>
        </div>
      )}

      <div>
        <h2 className="mb-2 px-1 text-sm font-bold uppercase tracking-wide text-[color:var(--muted)]">
          {myTeamId ? "Seu clube e os demais" : "Escolha seu clube"}
        </h2>
        <div className="grid gap-2">
          {data.teams.map((t) => {
            const mine = t.id === myTeamId;
            const free = t.isAI;
            return (
              <button
                key={t.id}
                disabled={!free}
                onClick={() => { setClaiming(t); setNick(identity.manager?.managerName ?? ""); }}
                className={`flex items-center justify-between rounded-xl border p-3 text-left transition-colors ${
                  mine ? "border-emerald-500 bg-emerald-500/10" : "border-[color:var(--border)] bg-[color:var(--card)]"
                } ${free ? "active:scale-[0.99]" : "opacity-90"}`}
              >
                <div className="flex items-center gap-3">
                  <Ovr n={t.overall} />
                  <div>
                    <div className="font-semibold leading-tight">{t.club}</div>
                    <div className="text-xs">
                      {mine ? (
                        <span className="text-emerald-400">Seu clube</span>
                      ) : t.isAI ? (
                        <span className="muted">Livre</span>
                      ) : (
                        <span className="text-sky-300">🧑 {t.manager}</span>
                      )}
                    </div>
                  </div>
                </div>
                {free && !mine && <span className="text-xs font-semibold text-emerald-400">Escolher →</span>}
              </button>
            );
          })}
        </div>
      </div>

      {claiming && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/60 p-4" onClick={() => setClaiming(null)}>
          <div className="card w-full max-w-md p-4" onClick={(e) => e.stopPropagation()}>
            <p className="muted text-xs">Assumir</p>
            <p className="mb-3 text-lg font-bold">{claiming.club}</p>
            <label className="muted mb-1 block text-xs font-semibold uppercase">Seu apelido</label>
            <input className="input mb-3" placeholder="Ex.: Alex" value={nick} maxLength={20} autoFocus
              onChange={(e) => setNick(e.target.value)} />
            {claim.isError && <p className="mb-2 text-sm text-rose-300">{(claim.error as Error).message}</p>}
            <div className="grid grid-cols-2 gap-2">
              <button className="btn btn-ghost" onClick={() => setClaiming(null)}>Cancelar</button>
              <button className="btn btn-primary" disabled={nick.trim().length < 2 || claim.isPending}
                onClick={() => claim.mutate({ teamId: claiming.id, name: nick.trim() })}>
                {claim.isPending ? "..." : "Assumir clube"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Dashboard({ code, data, identity }: { code: string; data: LeagueState; identity: Identity }) {
  const qc = useQueryClient();
  const { league, teams, fixtures } = data;
  const finished = league.status === "finished";
  const myTeamId = identity.manager?.teamId;
  const myTeam = teams.find((t) => t.id === myTeamId);

  const advance = useMutation({
    mutationFn: () => api.advance(code, identity.hostToken as string),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["state", code] });
      qc.invalidateQueries({ queryKey: ["team", code] });
    },
  });

  const lastResults = fixtures.filter((f) => f.round === league.currentRound && f.played);
  const nextFixture = myTeamId
    ? fixtures.find((f) => f.round === league.currentRound + 1 && (f.homeTeamId === myTeamId || f.awayTeamId === myTeamId))
    : undefined;

  return (
    <div className="grid gap-5">
      {finished && (
        <div className="card border-[color:var(--gold)]/40 bg-[color:var(--gold)]/10 p-5 text-center">
          <p className="text-4xl">🏆</p>
          <p className="muted mt-1 text-xs uppercase tracking-wide">Campeão</p>
          <p className="text-2xl font-black text-[color:var(--gold)]">{teams[0]?.club}</p>
          <p className="muted text-sm">{teams[0]?.points} pontos</p>
        </div>
      )}

      {myTeam ? (
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Ovr n={myTeam.overall} />
              <div>
                <p className="font-bold leading-tight">{myTeam.club}</p>
                <p className="muted text-xs">Técnico: {identity.manager?.managerName}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-2xl font-black">{myTeam.pos}º</p>
              <p className="muted text-xs">{myTeam.points} pts</p>
            </div>
          </div>
          {nextFixture && (
            <div className="mt-3 flex items-center justify-between rounded-xl bg-[color:var(--bg-soft)] px-3 py-2 text-sm">
              <span className="muted">Próximo jogo</span>
              <span className="font-semibold">
                {nextFixture.homeTeamId === myTeamId ? `vs ${nextFixture.away}` : `@ ${nextFixture.home}`}
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="card p-4 text-sm">
          Você ainda não tem um clube nesta liga.{" "}
          <Link href={`/liga/${code}`} className="text-emerald-400">Assuma um clube no lobby</Link> — os livres estão como IA.
        </div>
      )}

      {identity.hostToken && !finished && (
        <div className="card p-4">
          <p className="mb-1 font-semibold">Controle do host</p>
          <p className="muted mb-3 text-xs">Todos definiram a escalação? Avance a rodada para simular os jogos.</p>
          {advance.isError && <p className="mb-2 text-sm text-rose-300">{(advance.error as Error).message}</p>}
          <button className="btn btn-primary w-full text-base" disabled={advance.isPending} onClick={() => advance.mutate()}>
            {advance.isPending ? "Simulando rodada..." : `▶ Simular rodada ${league.currentRound + 1}`}
          </button>
        </div>
      )}

      {!identity.hostToken && !finished && (
        <p className="muted text-center text-sm">Aguardando o host avançar a rodada…</p>
      )}

      {lastResults.length > 0 && (
        <div>
          <h2 className="mb-2 px-1 text-sm font-bold uppercase tracking-wide text-[color:var(--muted)]">
            Resultados · rodada {league.currentRound}
          </h2>
          <div className="card divide-y divide-[color:var(--border)]">
            {lastResults.map((f) => {
              const mine = f.homeTeamId === myTeamId || f.awayTeamId === myTeamId;
              return (
                <div key={f.id} className={`flex items-center justify-between px-4 py-2.5 text-sm ${mine ? "bg-emerald-500/5" : ""}`}>
                  <span className="w-2/5 truncate text-right">{f.home}</span>
                  <span className="mx-3 rounded-md bg-[color:var(--bg-soft)] px-2 py-0.5 font-bold tabular-nums">
                    {f.homeGoals} - {f.awayGoals}
                  </span>
                  <span className="w-2/5 truncate">{f.away}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
