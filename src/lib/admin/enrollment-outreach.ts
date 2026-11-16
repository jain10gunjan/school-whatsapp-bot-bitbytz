import { formatSlotWhen, t } from "@/lib/i18n/messages";
import { replyToLead, type SendTextResult } from "@/lib/whatsapp/client";
import { T } from "@/lib/db/tables";
import { mapDemoSlot, mapEnrollment, mapLead } from "@/lib/db/types";
import { supabase } from "@/lib/supabase/server";

export async function loadEnrollmentForOutreach(enrollmentId: string) {
  const { data } = await supabase
    .from(T.Enrollment)
    .select("*, lead:Lead(*), slot:DemoSlot(*)")
    .eq("id", enrollmentId)
    .maybeSingle();
  if (!data) return null;
  const r = data as Record<string, unknown>;
  return {
    ...mapEnrollment(r),
    lead: mapLead(r.lead as Record<string, unknown>),
    slot: mapDemoSlot(r.slot as Record<string, unknown>),
  };
}

function resolveJoinUrl(slotJoinUrl: string | null, override?: string | null) {
  const url = (override || slotJoinUrl || "").trim();
  return url || null;
}

export async function sendAdminReply(enrollmentId: string, body: string): Promise<SendTextResult> {
  const enrollment = await loadEnrollmentForOutreach(enrollmentId);
  if (!enrollment) throw new Error("NOT_FOUND");
  const text = body.trim().slice(0, 3500);
  if (text.length < 1) throw new Error("EMPTY_BODY");
  return replyToLead(enrollment.lead, text);
}

export async function sendMeetLink(
  enrollmentId: string,
  joinUrlOverride?: string | null,
): Promise<SendTextResult & { joinUrl: string }> {
  const enrollment = await loadEnrollmentForOutreach(enrollmentId);
  if (!enrollment) throw new Error("NOT_FOUND");

  const joinUrl = resolveJoinUrl(enrollment.slot.joinUrl, joinUrlOverride);
  if (!joinUrl) throw new Error("NO_JOIN_URL");

  if (joinUrlOverride?.trim() && joinUrlOverride.trim() !== enrollment.slot.joinUrl) {
    await supabase
      .from(T.DemoSlot)
      .update({ joinUrl: joinUrlOverride.trim(), updatedAt: new Date().toISOString() })
      .eq("id", enrollment.slotId);
  }

  const when = formatSlotWhen(enrollment.slot.startsAt, enrollment.lead.locale, enrollment.slot.timezone);
  const text = t(enrollment.lead.locale).meetLink(enrollment.slot.title, when, joinUrl);
  const result = await replyToLead(enrollment.lead, text);
  return { ...result, joinUrl };
}

export async function sendTenMinuteReminder(
  enrollmentId: string,
  joinUrlOverride?: string | null,
): Promise<SendTextResult & { joinUrl: string }> {
  const enrollment = await loadEnrollmentForOutreach(enrollmentId);
  if (!enrollment) throw new Error("NOT_FOUND");

  const joinUrl = resolveJoinUrl(enrollment.slot.joinUrl, joinUrlOverride);
  if (!joinUrl) throw new Error("NO_JOIN_URL");

  if (joinUrlOverride?.trim() && joinUrlOverride.trim() !== enrollment.slot.joinUrl) {
    await supabase
      .from(T.DemoSlot)
      .update({ joinUrl: joinUrlOverride.trim(), updatedAt: new Date().toISOString() })
      .eq("id", enrollment.slotId);
  }

  const when = formatSlotWhen(enrollment.slot.startsAt, enrollment.lead.locale, enrollment.slot.timezone);
  const text = t(enrollment.lead.locale).reminder10min(enrollment.slot.title, when, joinUrl);
  const result = await replyToLead(enrollment.lead, text);

  const nowIso = new Date().toISOString();
  await supabase
    .from(T.Enrollment)
    .update({ classReminders: enrollment.classReminders + 1, updatedAt: nowIso })
    .eq("id", enrollment.id);
  await supabase
    .from(T.Lead)
    .update({ botState: "REMINDER_SENT", updatedAt: nowIso })
    .eq("id", enrollment.leadId);

  return { ...result, joinUrl };
}
