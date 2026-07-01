"use client";
import { useCallback, useEffect, useState } from "react";

export type Manager = { teamId: string; managerToken: string; managerName: string };

const hostKey = (code: string) => `craque:host:${code}`;
const mgrKey = (code: string) => `craque:mgr:${code}`;

// Helpers diretos (uso fora de componentes, ex.: logo após criar a liga).
export function storeHostToken(code: string, token: string) {
  localStorage.setItem(hostKey(code), token);
}
export function storeManager(code: string, m: Manager) {
  localStorage.setItem(mgrKey(code), JSON.stringify(m));
}

// Hook com a identidade leve salva no dispositivo (sem login/senha).
export function useIdentity(code: string) {
  const [hostToken, setHostToken] = useState<string | null>(null);
  const [manager, setManager] = useState<Manager | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      setHostToken(localStorage.getItem(hostKey(code)));
      const raw = localStorage.getItem(mgrKey(code));
      setManager(raw ? (JSON.parse(raw) as Manager) : null);
    } catch {
      /* ignore */
    }
    setReady(true);
  }, [code]);

  const saveHost = useCallback((token: string) => { storeHostToken(code, token); setHostToken(token); }, [code]);
  const saveManager = useCallback((m: Manager) => { storeManager(code, m); setManager(m); }, [code]);

  return { hostToken, manager, ready, saveHost, saveManager };
}
