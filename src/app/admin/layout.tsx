"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { admin } from "@/lib/admin-client";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<"loading" | "login" | "ready">("loading");

  const check = () => admin.me().then(() => setState("ready")).catch(() => setState("login"));
  useEffect(() => { check(); }, []);

  if (state === "loading") {
    return <div className="grid min-h-dvh place-items-center text-[color:var(--muted)]">Carregando…</div>;
  }
  if (state === "login") {
    return <LoginForm onOk={() => setState("ready")} />;
  }

  return (
    <div className="mx-auto min-h-dvh max-w-4xl px-4 pb-16">
      <header className="sticky top-0 z-10 -mx-4 mb-5 flex items-center justify-between border-b border-[color:var(--border)] bg-[color:var(--bg)]/85 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-2">
          <Link href="/admin" className="text-lg font-black">⚙️ Painel Admin</Link>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/" className="btn btn-ghost px-3 py-1.5 text-sm">Ver jogo</Link>
          <button onClick={() => admin.logout().then(() => setState("login"))} className="btn btn-ghost px-3 py-1.5 text-sm">Sair</button>
        </div>
      </header>
      {children}
    </div>
  );
}

function LoginForm({ onOk }: { onOk: () => void }) {
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true); setError(null);
    try { await admin.login(key); onOk(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <main className="mx-auto grid min-h-dvh max-w-sm place-items-center px-5">
      <div className="w-full">
        <h1 className="mb-1 text-center text-2xl font-black">⚙️ Painel Admin</h1>
        <p className="muted mb-6 text-center text-sm">Acesso restrito. Informe a chave de administrador.</p>
        <div className="card p-4">
          <label className="muted mb-2 block text-xs font-semibold uppercase">Chave admin</label>
          <input
            type="password"
            className="input mb-3"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && key && submit()}
            placeholder="••••••••"
            autoFocus
          />
          {error && <p className="mb-3 text-sm text-rose-300">{error}</p>}
          <button className="btn btn-primary w-full" disabled={!key || busy} onClick={submit}>
            {busy ? "Entrando…" : "Entrar"}
          </button>
        </div>
        <p className="muted mt-4 text-center text-xs">Defina <code>ADMIN_KEY</code> no ambiente para habilitar.</p>
      </div>
    </main>
  );
}
