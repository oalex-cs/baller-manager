import { runHandler } from "@/lib/api-helpers";
import { requireAdmin, addPlayer } from "@/lib/admin";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  return runHandler(async () => {
    await requireAdmin();
    return addPlayer(id, body);
  });
}
