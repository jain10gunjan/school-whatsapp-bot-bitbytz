import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv();

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const slots = await prisma.demoSlot.findMany();
  for (const slot of slots) {
    const held = await prisma.enrollment.count({
      where: { slotId: slot.id, status: { in: ["held", "pending_payment"] } },
    });
    const paid = await prisma.enrollment.count({
      where: { slotId: slot.id, status: { in: ["paid", "attended"] } },
    });
    await prisma.demoSlot.update({
      where: { id: slot.id },
      data: { heldCount: held, paidCount: paid, isActive: true },
    });
    console.log(slot.title, { held, paid, startsAt: slot.startsAt.toISOString() });
  }

  // Force a few upcoming slots if somehow none are future
  const now = new Date();
  const future = await prisma.demoSlot.count({ where: { isActive: true, startsAt: { gt: now } } });
  if (future === 0) {
    console.log("Creating fresh future slots...");
    for (const days of [2, 4, 6]) {
      const startsAt = new Date(now);
      startsAt.setDate(startsAt.getDate() + days);
      startsAt.setHours(19, 0, 0, 0);
      const endsAt = new Date(startsAt);
      endsAt.setHours(20, 0, 0, 0);
      await prisma.demoSlot.create({
        data: {
          title: `Live Demo — Bank Fincorp (Day +${days})`,
          startsAt,
          endsAt,
          capacity: 1,
          joinUrl: process.env.DEMO_JOIN_URL || "https://meet.google.com/bank-fincorp-demo",
          isActive: true,
        },
      });
    }
  }
  console.log("future open slots:", await prisma.demoSlot.count({ where: { isActive: true, startsAt: { gt: now } } }));
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
