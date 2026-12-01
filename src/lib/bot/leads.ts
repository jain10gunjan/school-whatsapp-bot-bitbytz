import type { Lead, LeadSource, Locale } from "@/lib/db/types";
import { mapLead } from "@/lib/db/types";
import { T } from "@/lib/db/tables";
import { newId } from "@/lib/db/ids";
import { supabase } from "@/lib/supabase/server";
import { randomReferralCode } from "@/lib/utils";
import type { SchoolState } from "@/lib/bot/school/flow";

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
    const patch: Record<string, unknown> = {
      profileName: input.profileName || existing.profileName,
      lastInboundAt: new Date().toISOString(),
      ctwaClid: input.ctwaClid || existing.ctwaClid,
      source: input.ctwaClid && existing.source === "organic" ? "ctwa" : existing.source,
      updatedAt: new Date().toISOString(),
    };
    if (input.ctwaClid && existing.sourceTag === "ORGANIC") {
      patch.sourceTag = "META_CTWA";
    }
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
  const sourceTag = input.ctwaClid ? "META_CTWA" : input.referralCode ? "REFERRAL" : "ORGANIC";
  const { data, error } = await supabase
    .from(T.Lead)
    .insert({
      id: newId(),
      waId: input.waId,
      profileName: input.profileName || null,
      source: input.ctwaClid ? "ctwa" : input.referralCode ? "referral" : input.source || "organic",
      sourceTag,
      crmStatus: "New",
      optIn: true,
      optOut: false,
      botPaused: false,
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

export type LeadStatePatch = {
  locale?: Locale;
  name?: string;
  city?: string;
  botContext?: object;
  crmStatus?: string;
  optOut?: boolean;
  childName?: string | null;
  classKey?: string | null;
  areaKey?: string | null;
  areaText?: string | null;
  busRoute?: string | null;
  visitSlotId?: string | null;
  visitAt?: string | null;
  sourceTag?: string;
  counselor?: string | null;
  botPaused?: boolean;
  followupCount?: number;
};

export function schoolStateToLeadPatch(state: SchoolState): LeadStatePatch {
  return {
    botContext: state,
    crmStatus: state.crm_status || "New",
    optOut: state.opt_out,
    childName: state.child_name || null,
    classKey: state.class_key || null,
    areaKey: state.area_key || null,
    areaText: state.area_text || null,
    busRoute: state.bus_route || null,
    visitSlotId: state.visit_slot_id || null,
    visitAt: state.visit_at || null,
    sourceTag: state.source_tag || "ORGANIC",
    botPaused: state.paused,
    counselor: state.paused ? "Neha" : undefined,
  };
}

export async function setLeadState(
  leadId: string,
  botState: Lead["botState"],
  patch: LeadStatePatch = {},
) {
  const data: Record<string, unknown> = {
    botState,
    updatedAt: new Date().toISOString(),
  };
  if (patch.locale !== undefined) data.locale = patch.locale;
  if (patch.name !== undefined) data.name = patch.name;
  if (patch.city !== undefined) data.city = patch.city;
  if (patch.botContext !== undefined) data.botContext = patch.botContext;
  if (patch.crmStatus !== undefined) data.crmStatus = patch.crmStatus;
  if (patch.optOut !== undefined) data.optOut = patch.optOut;
  if (patch.childName !== undefined) data.childName = patch.childName;
  if (patch.classKey !== undefined) data.classKey = patch.classKey;
  if (patch.areaKey !== undefined) data.areaKey = patch.areaKey;
  if (patch.areaText !== undefined) data.areaText = patch.areaText;
  if (patch.busRoute !== undefined) data.busRoute = patch.busRoute;
  if (patch.visitSlotId !== undefined) data.visitSlotId = patch.visitSlotId;
  if (patch.visitAt !== undefined) data.visitAt = patch.visitAt;
  if (patch.sourceTag !== undefined) data.sourceTag = patch.sourceTag;
  if (patch.counselor !== undefined) data.counselor = patch.counselor;
  if (patch.botPaused !== undefined) data.botPaused = patch.botPaused;
  if (patch.followupCount !== undefined) data.followupCount = patch.followupCount;

  const { data: row, error } = await supabase
    .from(T.Lead)
    .update(data)
    .eq("id", leadId)
    .select("*")
    .single();
  if (error || !row) throw new Error(error?.message || "lead_state_failed");
  return mapLead(row as Record<string, unknown>);
}
