import { config as loadEnv } from "dotenv";
import { resolve } from "path";
import { createClient } from "@supabase/supabase-js";
import { createId } from "@paralleldrive/cuid2";

loadEnv({ path: resolve(process.cwd(), ".env.local") });
loadEnv();

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

async function main() {
  const { data: slots } = await sb.from("DemoSlot").select("*");
  for (const slot of slots || []) {
    const id = slot.id as string;
    const [{ count: held }, { count: paid }] = await Promise.all([
      sb
        .from("Enrollment")
        .select("id", { count: "exact", head: true })
        .eq("slotId", id)
        .in("status", ["held", "pending_payment"]),
      sb
        .from("Enrollment")
        .select("id", { count: "exact", head: true })
        .eq("slotId", id)
        .in("status", ["paid", "attended"]),
    ]);
    await sb
      .from("DemoSlot")
      .update({
        heldCount: held || 0,
        paidCount: paid || 0,
        updatedAt: new Date().toISOString(),
      })
      .eq("id", id);
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const { count: future } = await sb
    .from("DemoSlot")
    .select("id", { count: "exact", head: true })
    .eq("isActive", true)
    .gt("startsAt", nowIso);

  console.log("future open slots before ensure:", future || 0);
  if ((future || 0) < 6) {
    for (let day = 1; day <= 7; day++) {
      for (const hour of [11, 19]) {
        const startsAt = new Date(now);
        startsAt.setDate(startsAt.getDate() + day);
        startsAt.setHours(hour, 0, 0, 0);
        const endsAt = new Date(startsAt);
        endsAt.setHours(endsAt.getHours() + 1);
        await sb.from("DemoSlot").insert({
          id: createId(),
          title: hour === 11 ? "Live Demo — Morning" : "Live Demo — Evening",
          startsAt: startsAt.toISOString(),
          endsAt: endsAt.toISOString(),
          capacity: 1,
          heldCount: 0,
          paidCount: 0,
          isActive: true,
          timezone: "Asia/Kolkata",
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }
    }
  }

  const { count: after } = await sb
    .from("DemoSlot")
    .select("id", { count: "exact", head: true })
    .eq("isActive", true)
    .gt("startsAt", nowIso);
  console.log("future open slots:", after || 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
