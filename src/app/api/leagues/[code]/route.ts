import { runHandler } from "@/lib/api-helpers";
import { getState } from "@/lib/game";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return runHandler(() => getState(code));
}
