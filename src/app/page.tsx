"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/client";
import { storeHostToken } from "@/lib/identity";
import { Spinner } from "@/components/ui";

export default function Home() {
  const router = useRouter();
  const [tab, setTab] = useState<"create" | "join">("create");

  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 pb-16 pt-14">
      <header className="mb-8 text-center">
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-800 text-3xl shadow-lg shadow-emerald-900/40">
          ⚽
        </div>
        <h1 className="text-3xl font-black tracking-tight">Craque Manager</h1>
        <p className="muted mt-1 text-sm">Monte seu time, defina a tática e dispute a liga com os amigos.</p>
      </header>

      <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-[color:var(--bg-soft)] p-1">
        <button
          onClick={() => setTab("create")}
          className={`btn ${tab === "create" ? "btn-primary" : "text-[color:var(--muted)]"}`}
        >
          Criar liga
        </button>
        <button
          onClick={() => setTab("join")}
          className={`btn ${tab === "join" ? "btn-primary" : "text-[color:var(--muted)]"}`}
        >
          Entrar com código
        </button>
      </div>

      {tab === "create" ? <CreateLeague onCreated={(code) => router.push(`/liga/${code}`)} /> : <JoinLeague />}

      <p className="muted mt-10 text-center text-xs">Sem cadastro. Sua identidade fica salva neste aparelho.</p>
    </main>
  );
}

function CreateLeague({ onCreated }: { onCreated: (code: string) => void }) {
  const { data: comps, isLoading } = useQuery({ queryKey: ["competitions"], queryFn: api.competitions, refetchInterval: false });
  const [competitionId, setCompetitionId] = useState<string>("");
  const [name, setName] = useState("");

  const create = useMutation({
    mutationFn: () => api.createLeague(name, competitionId),
    onSuccess: (res) => {
      storeHostToken(res.code, res.hostToken);
      onCreated(res.code);
    },
  });

  if (isLoading) return <Spinner label="Carregando competições..." />;

  return (
    <div className="card p-4">
      <label className="muted mb-2 block text-xs font-semibold uppercase tracking-wide">Competição</label>
      <div className="mb-4 grid gap-2">
        {comps?.map((c) => (
          <button
            key={c.id}
            onClick={() => setCompetitionId(c.id)}
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left transition-colors ${
              competitionId === c.id
                ? "border-emerald-500 bg-emerald-500/10"
                : "border-[color:var(--border)] bg-[color:var(--bg-soft)]"
            }`}
          >
            <div>
              <div className="font-semibold">{c.name}</div>
              <div className="muted text-xs">{c.country}</div>
            </div>
            <span className="muted text-xs">{c.clubs} clubes</span>
          </button>
        ))}
      </div>

      <label className="muted mb-2 block text-xs font-semibold uppercase tracking-wide">Nome da liga (opcional)</label>
      <input className="input mb-4" placeholder="Liga dos Amigos" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />

      {create.isError && <p className="mb-3 text-sm text-rose-300">{(create.error as Error).message}</p>}

      <button className="btn btn-primary w-full" disabled={!competitionId || create.isPending} onClick={() => create.mutate()}>
        {create.isPending ? "Criando..." : "Criar liga"}
      </button>
    </div>
  );
}

function JoinLeague() {
  const router = useRouter();
  const [code, setCode] = useState("");
  return (
    <div className="card p-4">
      <label className="muted mb-2 block text-xs font-semibold uppercase tracking-wide">Código da liga</label>
      <input
        className="input mb-4 text-center text-2xl font-bold uppercase tracking-[0.3em]"
        placeholder="XXXXXX"
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8))}
        inputMode="text"
        autoCapitalize="characters"
      />
      <button className="btn btn-primary w-full" disabled={code.length < 4} onClick={() => router.push(`/liga/${code}`)}>
        Entrar
      </button>
    </div>
  );
}
