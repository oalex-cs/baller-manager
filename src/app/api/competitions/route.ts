import { runHandler } from "@/lib/api-helpers";
import { listCompetitions } from "@/lib/game";

export const dynamic = "force-dynamic";

export async function GET() {
  return runHandler(() => listCompetitions());
}
