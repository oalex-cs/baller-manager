import { runHandler } from "@/lib/api-helpers";
import { requireAdmin, listClubs } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const competitionId = new URL(req.url).searchParams.get("competitionId") || undefined;
  return runHandler(async () => {
    await requireAdmin();
    return listClubs(competitionId);
  });
}
