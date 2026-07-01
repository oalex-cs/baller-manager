import { runHandler } from "@/lib/api-helpers";
import { requireAdmin, getClub, updateClub } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return runHandler(async () => {
    await requireAdmin();
    return getClub(id);
  });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  return runHandler(async () => {
    await requireAdmin();
    return updateClub(id, body);
  });
}
