"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { seg: "", label: "Início", icon: "🏠" },
  { seg: "tabela", label: "Tabela", icon: "📊" },
  { seg: "jogos", label: "Jogos", icon: "⚽" },
  { seg: "time", label: "Meu Time", icon: "👕" },
];

export function BottomNav({ code }: { code: string }) {
  const pathname = usePathname();
  const base = `/liga/${code}`;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-[color:var(--border)] bg-[color:var(--bg-soft)]/95 backdrop-blur">
      <div className="mx-auto grid max-w-md grid-cols-4">
        {items.map((it) => {
          const href = it.seg ? `${base}/${it.seg}` : base;
          const active = it.seg ? pathname === href : pathname === base;
          return (
            <Link
              key={it.seg || "home"}
              href={href}
              className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold transition-colors ${
                active ? "text-emerald-400" : "text-[color:var(--muted)]"
              }`}
            >
              <span className="text-lg leading-none">{it.icon}</span>
              {it.label}
            </Link>
          );
        })}
      </div>
      <div className="h-[env(safe-area-inset-bottom)]" />
    </nav>
  );
}
