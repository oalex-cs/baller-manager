import { runHandler } from "@/lib/api-helpers";
import { claimClub } from "@/lib/game";

export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const body = await req.json().catch(() => ({}));
  return runHandler(() => claimClub(code, body.teamId, body.managerName));
}
