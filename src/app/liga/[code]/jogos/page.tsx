"use client";
import { use, useState } from "react";
import { useLeagueState } from "@/lib/hooks";
import { useIdentity } from "@/lib/identity";
import { Spinner, ErrorBox } from "@/components/ui";
import type { MatchEventDto, StateFixture } from "@/lib/client";

const EVENT_ICON: Record<MatchEventDto["type"], string> = { goal: "⚽", yellow: "🟨", red: "🟥", injury: "🩹" };

export default function JogosPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const CODE = code.toUpperCase();
  const { data, isLoading, error } = useLeagueState(CODE);
  const { manager } = useIdentity(CODE);
  const [round, setRound] = useState<number | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  if (isLoading) return <Spinner label="Carregando jogos..." />;
  if (error) return <ErrorBox message={(error as Error).message} />;
  if (!data) return null;
  if (data.league.status === "lobby")
    return <p className="muted mt-10 text-center text-sm">A tabela de jogos é gerada quando a temporada começar.</p>;

  const total = data.league.totalRounds;
  const current = Math.max(1, Math.min(total, data.league.currentRound || 1));
  const selected = round ?? current;
  const myTeamId = manager?.teamId;
  const roundFixtures = data.fixtures.filter((f) => f.round === selected);

  return (
    <div className="grid gap-4">
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {Array.from({ length: total }, (_, i) => i + 1).map((r) => (
          <button
            key={r}
            onClick={() => { setRound(r); setOpenId(null); }}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold ${
              r === selected ? "bg-emerald-500 text-emerald-950" : "bg-[color:var(--card)] text-[color:var(--muted)]"
            }`}
          >
            R{r}
          </button>
        ))}
      </div>

      <div className="grid gap-2">
        {roundFixtures.map((f) => (
          <FixtureCard key={f.id} f={f} myTeamId={myTeamId} open={openId === f.id} onToggle={() => setOpenId(openId === f.id ? null : f.id)} />
        ))}
      </div>
    </div>
  );
}

function FixtureCard({ f, myTeamId, open, onToggle }: { f: StateFixture; myTeamId?: string; open: boolean; onToggle: () => void }) {
  const mine = f.homeTeamId === myTeamId || f.awayTeamId === myTeamId;
  const canOpen = f.played && f.events.length > 0;
  return (
    <div className={`card overflow-hidden ${mine ? "border-emerald-500/40" : ""}`}>
      <button onClick={canOpen ? onToggle : undefined} className="flex w-full items-center justify-between px-4 py-3 text-left">
        <span className="w-2/5 truncate text-right text-sm font-medium">{f.homeName}</span>
        <span className="mx-3 shrink-0 rounded-md bg-[color:var(--bg-soft)] px-2.5 py-1 font-bold tabular-nums">
          {f.played ? `${f.homeGoals} - ${f.awayGoals}` : "–"}
        </span>
        <span className="w-2/5 truncate text-sm font-medium">{f.awayName}</span>
      </button>
      {open && (
        <div className="border-t border-[color:var(--border)] px-4 py-2">
          {f.events.map((e, i) => (
            <div key={i} className="flex items-center gap-2 py-1 text-sm">
              <span className="w-9 text-right text-xs text-[color:var(--muted)] tabular-nums">{e.minute}'</span>
              <span>{EVENT_ICON[e.type]}</span>
              <span className={e.teamId === f.homeTeamId ? "" : "ml-auto text-right"}>{e.playerName}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
