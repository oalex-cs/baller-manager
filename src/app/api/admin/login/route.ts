import { NextResponse } from "next/server";
import { ADMIN_COOKIE, adminConfigured, verifyKey, issueSession } from "@/lib/admin";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (!adminConfigured()) return NextResponse.json({ error: "Painel admin não configurado (defina ADMIN_KEY no ambiente)" }, { status: 503 });
  if (!verifyKey(body.key || "")) return NextResponse.json({ error: "Chave incorreta" }, { status: 401 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, issueSession(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
