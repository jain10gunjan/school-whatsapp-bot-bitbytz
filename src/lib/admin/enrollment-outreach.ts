import { prisma } from "@/lib/prisma";
import { formatSlotWhen, t } from "@/lib/i18n/messages";
import { replyToLead, type SendTextResult } from "@/lib/whatsapp/client";

export async function loadEnrollmentForOutreach(enrollmentId: string) {
  return prisma.enrollment.findUnique({
    where: { id: enrollmentId },
    include: { lead: true, slot: true },
  });
}

/** Only admin-provided links — never fall back to a default demo URL. */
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
    await prisma.demoSlot.update({
      where: { id: enrollment.slotId },
      data: { joinUrl: joinUrlOverride.trim() },
    });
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
    await prisma.demoSlot.update({
      where: { id: enrollment.slotId },
      data: { joinUrl: joinUrlOverride.trim() },
    });
  }

  const when = formatSlotWhen(enrollment.slot.startsAt, enrollment.lead.locale, enrollment.slot.timezone);
  const text = t(enrollment.lead.locale).reminder10min(enrollment.slot.title, when, joinUrl);
  const result = await replyToLead(enrollment.lead, text);

  await prisma.enrollment.update({
    where: { id: enrollment.id },
    data: { classReminders: { increment: 1 } },
  });
  await prisma.lead.update({
    where: { id: enrollment.leadId },
    data: { botState: "REMINDER_SENT" },
  });

  return { ...result, joinUrl };
}
