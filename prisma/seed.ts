import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import path from "node:path";

const prisma = new PrismaClient();

type PlayerJson = {
  name: string; nationality: string; position: string; age: number;
  overall: number; potential: number; pace: number; shooting: number;
  passing: number; dribbling: number; defending: number; physical: number; value: number;
};
type ClubJson = {
  name: string; shortName: string; country: string; competitionKey: string;
  overall: number; players: PlayerJson[];
};
type DataJson = {
  competitions: { key: string; name: string; country: string; shortName: string }[];
  clubs: ClubJson[];
};

async function main() {
  const dataPath = path.join(process.cwd(), "data", "players.json");
  const data: DataJson = JSON.parse(fs.readFileSync(dataPath, "utf8"));

  console.log("Limpando catálogo...");
  // remove os saves primeiro (cascata: Team/SquadPlayer/Fixture) para liberar as FKs do catálogo.
  // OBS: o seed é um reset — recria o catálogo do zero e apaga ligas existentes.
  await prisma.league.deleteMany();
  await prisma.playerCatalog.deleteMany();
  await prisma.clubCatalog.deleteMany();
  await prisma.competition.deleteMany();

  console.log(`Semeando ${data.competitions.length} competições...`);
  const compIdByKey = new Map<string, string>();
  for (const c of data.competitions) {
    const comp = await prisma.competition.create({
      data: { name: c.name, country: c.country, shortName: c.shortName },
    });
    compIdByKey.set(c.key, comp.id);
  }

  console.log(`Semeando ${data.clubs.length} clubes e jogadores...`);
  for (const club of data.clubs) {
    const competitionId = compIdByKey.get(club.competitionKey);
    if (!competitionId) continue;
    const created = await prisma.clubCatalog.create({
      data: {
        name: club.name,
        shortName: club.shortName,
        country: club.country,
        overall: club.overall,
        competitionId,
      },
    });
    await prisma.playerCatalog.createMany({
      data: club.players.map((p) => ({
        name: p.name,
        nationality: p.nationality,
        position: p.position,
        age: p.age,
        overall: p.overall,
        potential: p.potential,
        pace: p.pace,
        shooting: p.shooting,
        passing: p.passing,
        dribbling: p.dribbling,
        defending: p.defending,
        physical: p.physical,
        value: p.value,
        clubId: created.id,
      })),
    });
  }

  const nClubs = await prisma.clubCatalog.count();
  const nPlayers = await prisma.playerCatalog.count();
  console.log(`OK — ${nClubs} clubes, ${nPlayers} jogadores semeados.`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
