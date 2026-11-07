import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("qwerty@123", 12);

  // Prefer username `admin`; migrate away from the old seeded email if present.
  await prisma.adminUser.deleteMany({ where: { email: "admin@bankfincorp.test" } });

  await prisma.adminUser.upsert({
    where: { email: "admin" },
    update: { passwordHash, name: "Bank Fincorp Admin" },
    create: {
      email: "admin",
      passwordHash,
      name: "Bank Fincorp Admin",
    },
  });

  const now = new Date();
  const slots = [
    { days: 2, hour: 19, title: "Live Demo — Banking Basics (Evening)" },
    { days: 4, hour: 11, title: "Live Demo — Personal Finance (Morning)" },
    { days: 6, hour: 19, title: "Live Demo — Credit & Loans (Evening)" },
  ];

  for (const s of slots) {
    const startsAt = new Date(now);
    startsAt.setDate(startsAt.getDate() + s.days);
    startsAt.setHours(s.hour, 0, 0, 0);
    const endsAt = new Date(startsAt);
    endsAt.setHours(endsAt.getHours() + 1);

    const existing = await prisma.demoSlot.findFirst({
      where: { title: s.title, startsAt },
    });
    if (!existing) {
      await prisma.demoSlot.create({
        data: {
          title: s.title,
          startsAt,
          endsAt,
          capacity: 1,
          joinUrl: process.env.DEMO_JOIN_URL || "https://meet.google.com/bank-fincorp-demo",
          isActive: true,
        },
      });
    }
  }

  await prisma.appSetting.upsert({
    where: { key: "pricing" },
    update: {},
    create: {
      key: "pricing",
      value: {
        demoAmountPaise: 9900,
        referralRewardPaise: 5000,
        seatHoldMinutes: 15,
      },
    },
  });

  console.log("Seeded admin / qwerty@123 and demo slots.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
