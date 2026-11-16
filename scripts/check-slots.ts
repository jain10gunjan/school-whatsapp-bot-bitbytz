import { config as loadEnv } from "dotenv";
import { resolve } from "path";
import { createClient } from "@supabase/supabase-js";

loadEnv({ path: resolve(process.cwd(), ".env.local") });
loadEnv();

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});

async function main() {
  const { data: all } = await sb.from("DemoSlot").select("*").order("startsAt", { ascending: true });
  console.log(
    (all || []).map((s) => ({
      id: s.id,
      title: s.title,
      startsAt: s.startsAt,
      held: s.heldCount,
      paid: s.paidCount,
      active: s.isActive,
    })),
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
