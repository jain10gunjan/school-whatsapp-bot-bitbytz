import type { Lead, LeadSource } from "@/lib/db/types";
import { mapLead } from "@/lib/db/types";
import { T } from "@/lib/db/tables";
import { newId } from "@/lib/db/ids";
import { supabase } from "@/lib/supabase/server";
import { randomReferralCode } from "@/lib/utils";

export type LeadFilters = {
  q?: string;
  sourceTag?: string;
  crmStatus?: string;
  classKey?: string;
  optOut?: boolean;
  limit?: number;
};

export async function listLeads(filters: LeadFilters = {}): Promise<Lead[]> {
  let query = supabase.from(T.Lead).select("*").order("updatedAt", { ascending: false });
  if (filters.sourceTag) query = query.eq("sourceTag", filters.sourceTag);
  if (filters.crmStatus) query = query.eq("crmStatus", filters.crmStatus);
  if (filters.classKey) query = query.eq("classKey", filters.classKey);
  if (filters.optOut !== undefined) query = query.eq("optOut", filters.optOut);
  query = query.limit(filters.limit ?? 200);

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  let leads = ((data || []) as Record<string, unknown>[]).map(mapLead);

  if (filters.q?.trim()) {
    const q = filters.q.trim().toLowerCase();
    leads = leads.filter(
      (l) =>
        (l.name || "").toLowerCase().includes(q) ||
        (l.profileName || "").toLowerCase().includes(q) ||
        (l.childName || "").toLowerCase().includes(q) ||
        l.waId.includes(q.replace(/\D/g, "")),
    );
  }
  return leads;
}

export async function getLeadById(id: string): Promise<Lead | null> {
  const { data, error } = await supabase.from(T.Lead).select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return mapLead(data as Record<string, unknown>);
}

export async function updateLeadFields(
  id: string,
  patch: Partial<{
    crmStatus: string;
    optOut: boolean;
    optIn: boolean;
    childName: string | null;
    classKey: string | null;
    areaKey: string | null;
    areaText: string | null;
    busRoute: string | null;
    visitSlotId: string | null;
    visitAt: string | null;
    sourceTag: string;
    counselor: string | null;
    botPaused: boolean;
    followupCount: number;
    name: string | null;
    city: string | null;
    botState: string;
    botContext: object;
    locale: string;
  }>,
): Promise<Lead> {
  const data: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) data[key] = value;
  }
  const { data: row, error } = await supabase.from(T.Lead).update(data).eq("id", id).select("*").single();
  if (error || !row) throw new Error(error?.message || "lead_update_failed");
  return mapLead(row as Record<string, unknown>);
}

export async function countLeadsByCrmStatus(): Promise<Record<string, number>> {
  const { data, error } = await supabase.from(T.Lead).select("crmStatus");
  if (error) throw new Error(error.message);
  const counts: Record<string, number> = {};
  for (const row of data || []) {
    const status = String((row as { crmStatus?: string }).crmStatus || "New");
    counts[status] = (counts[status] || 0) + 1;
  }
  return counts;
}

export async function countLeadsBySourceTag(): Promise<Record<string, number>> {
  const { data, error } = await supabase.from(T.Lead).select("sourceTag");
  if (error) throw new Error(error.message);
  const counts: Record<string, number> = {};
  for (const row of data || []) {
    const tag = String((row as { sourceTag?: string }).sourceTag || "ORGANIC");
    counts[tag] = (counts[tag] || 0) + 1;
  }
  return counts;
}

export async function countHandoverOpen(): Promise<number> {
  const { count, error } = await supabase
    .from(T.Lead)
    .select("id", { count: "exact", head: true })
    .eq("botPaused", true)
    .eq("optOut", false);
  if (error) throw new Error(error.message);
  return count || 0;
}

/** Statuses safe to template-message again (first touch + follow-ups). */
export const OUTREACH_CRM_STATUSES = [
  "New",
  "Contacted",
  "Form sent",
  "Later",
  "Reschedule requested",
] as const;

export async function listEligibleCampaignLeads(
  limit = 1000,
  options?: {
    classKey?: string | null;
    unassignedOnly?: boolean;
    /** Default: New + Contacted + other outreach statuses (follow-ups allowed). */
    crmStatuses?: string[];
  },
): Promise<Lead[]> {
  const statuses = options?.crmStatuses?.length
    ? options.crmStatuses
    : [...OUTREACH_CRM_STATUSES];

  let query = supabase
    .from(T.Lead)
    .select("*")
    .eq("optOut", false)
    .eq("optIn", true)
    .in("crmStatus", statuses)
    .order("updatedAt", { ascending: false })
    .limit(limit);

  if (options?.unassignedOnly) {
    query = query.is("classKey", null);
  } else if (options?.classKey) {
    query = query.eq("classKey", options.classKey);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return ((data || []) as Record<string, unknown>[]).map(mapLead);
}

function normalizePhone(raw: string) {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  return digits;
}

export async function importSheetLeads(
  rows: { parentName: string; phone: string; classKey?: string }[],
): Promise<{ imported: number; updated: number; skipped: number; leads: Lead[] }> {
  let imported = 0;
  let updated = 0;
  let skipped = 0;
  const leads: Lead[] = [];
  const now = new Date().toISOString();

  for (const row of rows) {
    const waId = normalizePhone(row.phone);
    if (waId.length < 12) {
      skipped += 1;
      continue;
    }
    const { data: existing } = await supabase.from(T.Lead).select("*").eq("waId", waId).maybeSingle();
    if (existing) {
      // Same number = one lead. Refresh name/class/consent; do not create a duplicate row.
      const prev = mapLead(existing as Record<string, unknown>);
      const patch: Record<string, unknown> = {
        updatedAt: now,
        optIn: true,
        optOut: false,
      };
      if (row.parentName) {
        patch.name = row.parentName;
        patch.profileName = row.parentName;
      }
      if (row.classKey) patch.classKey = row.classKey;
      // Keep crmStatus so Contacted leads stay available for follow-up (not reset to New).
      const { data, error } = await supabase
        .from(T.Lead)
        .update(patch)
        .eq("id", prev.id)
        .select("*")
        .single();
      if (error || !data) {
        skipped += 1;
        continue;
      }
      updated += 1;
      leads.push(mapLead(data as Record<string, unknown>));
      continue;
    }

    let code = randomReferralCode();
    for (let i = 0; i < 5; i++) {
      const { data: clash } = await supabase.from(T.Lead).select("id").eq("referralCode", code).maybeSingle();
      if (!clash) break;
      code = randomReferralCode();
    }

    const source: LeadSource = "admin";
    const { data, error } = await supabase
      .from(T.Lead)
      .insert({
        id: newId(),
        waId,
        profileName: row.parentName || null,
        name: row.parentName || null,
        source,
        sourceTag: "SHEET_OUTBOUND",
        crmStatus: "New",
        optIn: true,
        optOut: false,
        classKey: row.classKey || null,
        referralCode: code,
        botState: "NEW",
        botContext: { flow: "school", node: "", language: "hinglish", parent_name: row.parentName || "Sir/Madam" },
        locale: "hi",
        createdAt: now,
        updatedAt: now,
      })
      .select("*")
      .single();

    if (error || !data) {
      skipped += 1;
      continue;
    }
    imported += 1;
    leads.push(mapLead(data as Record<string, unknown>));
  }

  return { imported, updated, skipped, leads };
}
