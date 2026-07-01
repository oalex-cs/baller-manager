"use client";
import Link from "next/link";
import { useState } from "react";
import { useLeagueState } from "@/lib/hooks";

export function LeagueHeader({ code }: { code: string }) {
  const { data } = useLeagueState(code);
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = `${location.origin}/liga/${code}`;
    try {
      if (navigator.share) await navigator.share({ title: "Craque Manager", text: `Entre na minha liga! Código ${code}`, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }
    } catch {
      /* usuário cancelou */
    }
  };

  const league = data?.league;
  return (
    <header className="sticky top-0 z-10 border-b border-[color:var(--border)] bg-[color:var(--bg)]/85 px-4 py-3 backdrop-blur">
      <div className="mx-auto flex max-w-md items-center justify-between gap-3">
        <div className="min-w-0">
          <Link href="/" className="muted text-[11px]">← início</Link>
          <h1 className="truncate text-lg font-bold leading-tight">{league?.name ?? "Carregando..."}</h1>
          <p className="muted text-xs">
            {league?.competition?.name}
            {league?.status === "active" && ` · Rodada ${league.currentRound}/${league.totalRounds}`}
            {league?.status === "lobby" && " · Aguardando início"}
            {league?.status === "finished" && " · Encerrada"}
          </p>
        </div>
        <button onClick={share} className="btn btn-ghost shrink-0 px-3 py-2 text-sm">
          {copied ? "Copiado!" : `🔗 ${code}`}
        </button>
      </div>
    </header>
  );
}
