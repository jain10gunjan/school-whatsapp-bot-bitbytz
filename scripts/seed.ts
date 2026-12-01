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

const SEATS = [
  {
    classKey: "nursery_kg",
    labelHinglish: "Nursery / KG",
    labelEn: "Nursery / KG",
    totalSeats: 40,
    filledSeats: 28,
    waitlistOpen: true,
  },
  {
    classKey: "class_1_5",
    labelHinglish: "Class 1 se 5",
    labelEn: "Class 1 to 5",
    totalSeats: 30,
    filledSeats: 22,
    waitlistOpen: true,
  },
  {
    classKey: "class_6_8",
    labelHinglish: "Class 6 se 8",
    labelEn: "Class 6 to 8",
    totalSeats: 20,
    filledSeats: 15,
    waitlistOpen: true,
  },
];

const ROUTES = [
  { areaKey: "vijay_nagar", areaLabel: "Vijay Nagar", routeName: "Route 4" },
  { areaKey: "scheme_78", areaLabel: "Scheme 78", routeName: "Route 4" },
  { areaKey: "bhawarkuan", areaLabel: "Bhawarkuan", routeName: "Route 2" },
  { areaKey: "palasia", areaLabel: "Palasia", routeName: "Route 2" },
  { areaKey: "rau", areaLabel: "Rau", routeName: "Route 7" },
  { areaKey: "bypass_road", areaLabel: "Bypass Road", routeName: "Route 7" },
  { areaKey: "annapurna", areaLabel: "Annapurna", routeName: "Route 5" },
];

async function main() {
  const passwordHash = await bcrypt.hash("qwerty@123", 12);
  const now = new Date().toISOString();

  // Vidya Niketan only — never touch Bank Fincorp AdminUser
  const { data: existingAdmin } = await sb.from("VnAdminUser").select("id").eq("email", "admin").maybeSingle();
  if (existingAdmin) {
    await sb
      .from("VnAdminUser")
      .update({ passwordHash, name: "Vidya Niketan Admin", updatedAt: now })
      .eq("email", "admin");
  } else {
    await sb.from("VnAdminUser").insert({
      id: createId(),
      email: "admin",
      passwordHash,
      name: "Vidya Niketan Admin",
      createdAt: now,
      updatedAt: now,
    });
  }

  for (const seat of SEATS) {
    const { data: existing } = await sb
      .from("SchoolSeat")
      .select("id")
      .eq("classKey", seat.classKey)
      .maybeSingle();
    if (existing) {
      await sb
        .from("SchoolSeat")
        .update({ ...seat, updatedAt: now })
        .eq("id", existing.id);
    } else {
      await sb.from("SchoolSeat").insert({ id: createId(), ...seat, createdAt: now, updatedAt: now });
    }
  }

  for (const route of ROUTES) {
    const { data: existing } = await sb
      .from("BusRoute")
      .select("id")
      .eq("areaKey", route.areaKey)
      .maybeSingle();
    if (existing) {
      await sb
        .from("BusRoute")
        .update({ ...route, updatedAt: now })
        .eq("id", existing.id);
    } else {
      await sb.from("BusRoute").insert({ id: createId(), ...route, createdAt: now, updatedAt: now });
    }
  }

  const { count } = await sb.from("VisitSlot").select("id", { count: "exact", head: true });
  if (!count) {
    const slots = [
      { days: 1, hour: 11, label: "Kal 11 AM" },
      { days: 2, hour: 16, label: "Parso 4 PM" },
      { days: 5, hour: 10, minute: 30, label: "Weekend 10:30 AM" },
    ];
    for (const s of slots) {
      const startsAt = new Date();
      startsAt.setDate(startsAt.getDate() + s.days);
      startsAt.setHours(s.hour, s.minute || 0, 0, 0);
      await sb.from("VisitSlot").insert({
        id: createId(),
        label: s.label,
        startsAt: startsAt.toISOString(),
        capacity: 6,
        booked: 0,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  console.log("Seeded admin / qwerty@123, SchoolSeat, BusRoute, VisitSlot.");
  console.log("Run supabase/migrations/001_admission_desk.sql and 002_storage_school_media.sql once per project.");
  console.log("See supabase/SETUP.md for a new Supabase instance.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
