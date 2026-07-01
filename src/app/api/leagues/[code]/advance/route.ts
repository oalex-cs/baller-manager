import { runHandler } from "@/lib/api-helpers";
import { advanceRound } from "@/lib/game";

export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const body = await req.json().catch(() => ({}));
  return runHandler(() => advanceRound(code, body.hostToken));
}
