import type { Lead, LeadSource, Locale } from "@/lib/db/types";
import { mapLead } from "@/lib/db/types";
import { T } from "@/lib/db/tables";
import { newId } from "@/lib/db/ids";
import { supabase } from "@/lib/supabase/server";
import { randomReferralCode } from "@/lib/utils";

export async function findOrCreateLead(input: {
  waId: string;
  profileName?: string | null;
  source?: LeadSource;
  ctwaClid?: string | null;
  referralCode?: string | null;
}): Promise<Lead> {
  const { data: existingRow } = await supabase
    .from(T.Lead)
    .select("*")
    .eq("waId", input.waId)
    .maybeSingle();

  if (existingRow) {
    const existing = mapLead(existingRow as Record<string, unknown>);
    const patch = {
      profileName: input.profileName || existing.profileName,
      lastInboundAt: new Date().toISOString(),
      ctwaClid: input.ctwaClid || existing.ctwaClid,
      source: input.ctwaClid && existing.source === "organic" ? "ctwa" : existing.source,
      updatedAt: new Date().toISOString(),
    };
    const { data, error } = await supabase
      .from(T.Lead)
      .update(patch)
      .eq("id", existing.id)
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message || "lead_update_failed");
    return mapLead(data as Record<string, unknown>);
  }

  let referredById: string | undefined;
  if (input.referralCode) {
    const { data: referrer } = await supabase
      .from(T.Lead)
      .select("id, waId")
      .eq("referralCode", input.referralCode)
      .maybeSingle();
    if (referrer && referrer.waId !== input.waId) {
      referredById = referrer.id as string;
    }
  }

  let code = randomReferralCode();
  for (let i = 0; i < 5; i++) {
    const { data: clash } = await supabase
      .from(T.Lead)
      .select("id")
      .eq("referralCode", code)
      .maybeSingle();
    if (!clash) break;
    code = randomReferralCode();
  }

  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from(T.Lead)
    .insert({
      id: newId(),
      waId: input.waId,
      profileName: input.profileName || null,
      source: input.ctwaClid ? "ctwa" : input.referralCode ? "referral" : input.source || "organic",
      ctwaClid: input.ctwaClid || null,
      referralCode: code,
      referredById: referredById || null,
      botState: "NEW",
      botContext: {},
      locale: "en",
      lastInboundAt: now,
      createdAt: now,
      updatedAt: now,
    })
    .select("*")
    .single();

  if (error || !data) throw new Error(error?.message || "lead_create_failed");
  return mapLead(data as Record<string, unknown>);
}

export async function setLeadState(
  leadId: string,
  botState: Lead["botState"],
  patch: { locale?: Locale; name?: string; city?: string; botContext?: object } = {},
) {
  const data: Record<string, unknown> = {
    botState,
    updatedAt: new Date().toISOString(),
  };
  if (patch.locale !== undefined) data.locale = patch.locale;
  if (patch.name !== undefined) data.name = patch.name;
  if (patch.city !== undefined) data.city = patch.city;
  if (patch.botContext !== undefined) data.botContext = patch.botContext;

  const { data: row, error } = await supabase
    .from(T.Lead)
    .update(data)
    .eq("id", leadId)
    .select("*")
    .single();
  if (error || !row) throw new Error(error?.message || "lead_state_failed");
  return mapLead(row as Record<string, unknown>);
}
