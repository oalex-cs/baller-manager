import { NextResponse } from "next/server";
import { GameError } from "./game";

// Executa a lógica e converte erros de jogo em respostas HTTP apropriadas.
export async function runHandler(fn: () => Promise<unknown>) {
  try {
    const data = await fn();
    return NextResponse.json(data ?? { ok: true });
  } catch (e) {
    if (e instanceof GameError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    console.error("[api] erro inesperado:", e);
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 });
  }
}
