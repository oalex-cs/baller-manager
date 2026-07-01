import { runHandler } from "@/lib/api-helpers";
import { createLeague } from "@/lib/game";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return runHandler(() => createLeague(body.name, body.competitionId));
}
