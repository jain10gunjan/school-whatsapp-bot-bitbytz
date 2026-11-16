import { config as loadEnv } from "dotenv";
import { resolve } from "path";
import { createClient } from "@supabase/supabase-js";
import { createId } from "@paralleldrive/cuid2";
import { randomReferralCode } from "../src/lib/utils";

loadEnv({ path: resolve(process.cwd(), ".env.local") });
loadEnv();

const waId = process.argv[2] || "916260524980";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const sb = createClient(url, key, { auth: { persistSession: false } });

async function main() {
  const now = new Date().toISOString();
  const { data: existing } = await sb.from("Lead").select("id").eq("waId", waId).maybeSingle();
  if (existing) {
    await sb
      .from("Lead")
      .update({
        botState: "NEW",
        botContext: {},
        name: null,
        city: null,
        updatedAt: now,
      })
      .eq("waId", waId);
    console.log("Reset lead", waId);
    return;
  }

  await sb.from("Lead").insert({
    id: createId(),
    waId,
    referralCode: randomReferralCode(),
    botState: "NEW",
    botContext: {},
    locale: "en",
    source: "organic",
    createdAt: now,
    updatedAt: now,
  });
  console.log("Created lead", waId);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
