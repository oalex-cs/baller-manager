import { runHandler } from "@/lib/api-helpers";
import { requireAdmin, adminConfigured } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function GET() {
  return runHandler(async () => {
    await requireAdmin();
    return { ok: true, configured: adminConfigured() };
  });
}
