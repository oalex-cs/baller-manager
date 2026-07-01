import { runHandler } from "@/lib/api-helpers";
import { requireAdmin, transferPlayer } from "@/lib/admin";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  return runHandler(async () => {
    await requireAdmin();
    return transferPlayer(id, body.toClubId);
  });
}
