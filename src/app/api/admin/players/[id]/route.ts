import { runHandler } from "@/lib/api-helpers";
import { requireAdmin, updatePlayer, deletePlayer } from "@/lib/admin";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  return runHandler(async () => {
    await requireAdmin();
    return updatePlayer(id, body);
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return runHandler(async () => {
    await requireAdmin();
    return deletePlayer(id);
  });
}
