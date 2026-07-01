import type { Position } from "@/lib/client";

export function ovrClasses(n: number): string {
  if (n >= 82) return "bg-emerald-500 text-emerald-950";
  if (n >= 76) return "bg-lime-400 text-lime-950";
  if (n >= 70) return "bg-amber-400 text-amber-950";
  if (n >= 64) return "bg-orange-400 text-orange-950";
  return "bg-zinc-500 text-zinc-950";
}

export function Ovr({ n }: { n: number }) {
  return (
    <span className={`inline-flex h-7 w-7 items-center justify-center rounded-md text-sm font-extrabold ${ovrClasses(n)}`}>
      {n}
    </span>
  );
}

const POS_STYLE: Record<Position, string> = {
  GK: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  DEF: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  MID: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  FWD: "bg-rose-500/15 text-rose-300 border-rose-500/30",
};
const POS_LABEL: Record<Position, string> = { GK: "GOL", DEF: "DEF", MID: "MEI", FWD: "ATA" };

export function PosTag({ pos }: { pos: Position }) {
  return (
    <span className={`inline-flex w-9 justify-center rounded-md border px-1 py-0.5 text-[11px] font-bold ${POS_STYLE[pos]}`}>
      {POS_LABEL[pos]}
    </span>
  );
}

export function MiniBar({ value, tone = "emerald" }: { value: number; tone?: "emerald" | "sky" | "amber" }) {
  const color = tone === "sky" ? "bg-sky-400" : tone === "amber" ? "bg-amber-400" : "bg-emerald-400";
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-[color:var(--muted)]">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/15 border-t-emerald-400" />
      {label && <p className="text-sm">{label}</p>}
    </div>
  );
}

export function ErrorBox({ message }: { message: string }) {
  return <div className="card p-4 text-sm text-rose-300">{message}</div>;
}
