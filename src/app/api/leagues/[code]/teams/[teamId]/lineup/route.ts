import { runHandler } from "@/lib/api-helpers";
import { saveLineup } from "@/lib/game";

export async function POST(req: Request, { params }: { params: Promise<{ code: string; teamId: string }> }) {
  const { code, teamId } = await params;
  const body = await req.json().catch(() => ({}));
  return runHandler(() =>
    saveLineup(code, teamId, body.managerToken, {
      formation: body.formation,
      starterIds: body.starterIds,
      tactics: body.tactics,
    }),
  );
}
