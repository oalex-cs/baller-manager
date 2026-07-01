import { runHandler } from "@/lib/api-helpers";
import { getTeamDetail } from "@/lib/game";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ code: string; teamId: string }> }) {
  const { code, teamId } = await params;
  return runHandler(() => getTeamDetail(code, teamId));
}
