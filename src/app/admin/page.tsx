"use client";
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { admin } from "@/lib/admin-client";
import { Spinner } from "@/components/ui";

export default function AdminHome() {
  const { data: ov, isLoading } = useQuery({ queryKey: ["admin", "overview"], queryFn: admin.overview });
  const [compId, setCompId] = useState<string | null>(null);

  if (isLoading || !ov) return <Spinner label="Carregando painel…" />;

  return (
    <div className="grid gap-6">
      <div className="grid grid-cols-2 gap-3">
        <div className="card p-4">
          <p className="muted text-xs uppercase">Jogadores no catálogo</p>
          <p className="text-2xl font-black">{ov.totals.players}</p>
        </div>
        <div className="card p-4">
          <p className="muted text-xs uppercase">Ligas (saves)</p>
          <p className="text-2xl font-black">{ov.totals.leagues}</p>
        </div>
      </div>

      <section>
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-[color:var(--muted)]">Competições</h2>
        <div className="mb-4 flex flex-wrap gap-2">
          {ov.competitions.map((c) => (
            <button
              key={c.id}
              onClick={() => setCompId(compId === c.id ? null : c.id)}
              className={`rounded-lg border px-3 py-2 text-left text-sm ${
                compId === c.id ? "border-emerald-500 bg-emerald-500/10" : "border-[color:var(--border)] bg-[color:var(--card)]"
              }`}
            >
              <div className="font-semibold">{c.name}</div>
              <div className="muted text-xs">{c.country} · {c.clubs} clubes</div>
            </button>
          ))}
        </div>
        {compId && <ClubsTable competitionId={compId} />}
        {!compId && <p className="muted text-sm">Selecione uma competição para ver e editar os clubes.</p>}
      </section>

      <LeaguesSection />
    </div>
  );
}

function ClubsTable({ competitionId }: { competitionId: string }) {
  const { data: clubs, isLoading } = useQuery({ queryKey: ["admin", "clubs", competitionId], queryFn: () => admin.clubs(competitionId) });
  if (isLoading || !clubs) return <Spinner />;
  return (
    <div className="card overflow-hidden">
      {clubs.map((c) => (
        <Link key={c.id} href={`/admin/clubs/${c.id}`} className="flex items-center justify-between border-b border-[color:var(--border)] px-4 py-3 last:border-0 hover:bg-white/5">
          <div className="flex items-center gap-3">
            <span className="w-9 text-xs font-bold text-[color:var(--muted)]">{c.shortName}</span>
            <span className="font-medium">{c.name}</span>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="muted">{c.players} jog.</span>
            <span className="font-bold">OVR {c.overall}</span>
            <span className="text-emerald-400">Editar →</span>
          </div>
        </Link>
      ))}
    </div>
  );
}

function LeaguesSection() {
  const qc = useQueryClient();
  const { data: leagues } = useQuery({ queryKey: ["admin", "leagues"], queryFn: admin.leagues });
  const del = useMutation({
    mutationFn: (code: string) => admin.deleteLeague(code),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin", "leagues"] }); qc.invalidateQueries({ queryKey: ["admin", "overview"] }); },
  });

  return (
    <section>
      <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-[color:var(--muted)]">Ligas ativas (saves)</h2>
      {!leagues?.length ? (
        <p className="muted text-sm">Nenhuma liga criada ainda.</p>
      ) : (
        <div className="card overflow-hidden">
          {leagues.map((l) => (
            <div key={l.code} className="flex items-center justify-between border-b border-[color:var(--border)] px-4 py-3 last:border-0">
              <div>
                <div className="font-medium">{l.name} <span className="muted text-xs">· {l.code}</span></div>
                <div className="muted text-xs">{l.competition} · {l.status} · rodada {l.currentRound}/{l.totalRounds} · {l.humans}/{l.teams} humanos</div>
              </div>
              <button
                onClick={() => { if (confirm(`Apagar a liga "${l.name}" (${l.code})? Isso remove o save por completo.`)) del.mutate(l.code); }}
                className="btn btn-ghost px-3 py-1.5 text-sm text-rose-300"
              >
                Apagar
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
