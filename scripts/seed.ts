import { config as loadEnv } from "dotenv";
import { resolve } from "path";
import bcrypt from "bcryptjs";
import { createClient } from "@supabase/supabase-js";
import { createId } from "@paralleldrive/cuid2";

loadEnv({ path: resolve(process.cwd(), ".env.local") });
loadEnv();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Need NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const sb = createClient(url, key, { auth: { persistSession: false } });

async function main() {
  const passwordHash = await bcrypt.hash("qwerty@123", 12);
  const now = new Date().toISOString();

  await sb.from("AdminUser").delete().eq("email", "admin@bankfincorp.test");

  const { data: existingAdmin } = await sb.from("AdminUser").select("id").eq("email", "admin").maybeSingle();
  if (existingAdmin) {
    await sb
      .from("AdminUser")
      .update({ passwordHash, name: "Bank Fincorp Admin", updatedAt: now })
      .eq("email", "admin");
  } else {
    await sb.from("AdminUser").insert({
      id: createId(),
      email: "admin",
      passwordHash,
      name: "Bank Fincorp Admin",
      createdAt: now,
      updatedAt: now,
    });
  }

  const slots = [
    { days: 2, hour: 19, title: "Live Demo — Banking Basics (Evening)" },
    { days: 4, hour: 11, title: "Live Demo — Personal Finance (Morning)" },
    { days: 6, hour: 19, title: "Live Demo — Credit & Loans (Evening)" },
  ];

  for (const s of slots) {
    const startsAt = new Date();
    startsAt.setDate(startsAt.getDate() + s.days);
    startsAt.setHours(s.hour, 0, 0, 0);
    const endsAt = new Date(startsAt);
    endsAt.setHours(endsAt.getHours() + 1);

    const { data: existing } = await sb
      .from("DemoSlot")
      .select("id")
      .eq("title", s.title)
      .eq("startsAt", startsAt.toISOString())
      .maybeSingle();

    if (!existing) {
      await sb.from("DemoSlot").insert({
        id: createId(),
        title: s.title,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        capacity: 1,
        heldCount: 0,
        paidCount: 0,
        joinUrl: process.env.DEMO_JOIN_URL || "https://meet.google.com/bank-fincorp-demo",
        isActive: true,
        timezone: "Asia/Kolkata",
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  const { data: pricing } = await sb.from("AppSetting").select("key").eq("key", "pricing").maybeSingle();
  if (!pricing) {
    await sb.from("AppSetting").insert({
      key: "pricing",
      value: {
        demoAmountPaise: 9900,
        referralRewardPaise: 5000,
        seatHoldMinutes: 15,
      },
      updatedAt: now,
    });
  }

  console.log("Seeded admin / qwerty@123 and demo slots.");
  console.log("Remember to run supabase/rpc.sql in the Supabase SQL editor once.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
