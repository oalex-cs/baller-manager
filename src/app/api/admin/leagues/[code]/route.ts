import { runHandler } from "@/lib/api-helpers";
import { requireAdmin, deleteLeague } from "@/lib/admin";

export async function DELETE(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return runHandler(async () => {
    await requireAdmin();
    return deleteLeague(code);
  });
}
