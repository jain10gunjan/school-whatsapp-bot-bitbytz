import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv();

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const now = new Date();
  const all = await prisma.demoSlot.findMany({ orderBy: { startsAt: "asc" } });
  console.log("now", now.toISOString());
  console.log(
    all.map((s) => ({
      id: s.id,
      title: s.title,
      startsAt: s.startsAt.toISOString(),
      future: s.startsAt > now,
      isActive: s.isActive,
      held: s.heldCount,
      paid: s.paidCount,
      capacity: s.capacity,
      open: s.isActive && s.startsAt > now && s.heldCount + s.paidCount < s.capacity,
    })),
  );
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
