import { config } from "@/lib/config";
import { expireHolds } from "@/lib/bot/slots";
import { replyToLead, sendTemplate } from "@/lib/whatsapp/client";
import { sendPaymentButtons } from "@/lib/whatsapp/interactive";
import { formatSlotWhen, t } from "@/lib/i18n/messages";
import { T } from "@/lib/db/tables";
import { mapDemoSlot, mapEnrollment, mapLead, mapPayment } from "@/lib/db/types";
import { supabase } from "@/lib/supabase/server";

export async function runExpireHoldsJob() {
  const expired = await expireHolds();
  for (const enrollment of expired) {
    const copy = t(enrollment.lead.locale);
    await replyToLead(enrollment.lead, copy.holdExpired);
  }
  return { expired: expired.length };
}

export async function runPaymentRemindersJob() {
  const cutoff = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  const nowIso = new Date().toISOString();

  const { data: rows } = await supabase
    .from(T.Enrollment)
    .select("*, lead:Lead(*), payments:Payment(*), slot:DemoSlot(*)")
    .eq("status", "pending_payment")
    .lt("paymentReminders", 2)
    .lt("createdAt", cutoff)
    .gt("holdExpiresAt", nowIso)
    .limit(50);

  let sent = 0;
  for (const row of rows || []) {
    const r = row as Record<string, unknown>;
    const enrollment = mapEnrollment(r);
    const lead = mapLead(r.lead as Record<string, unknown>);
    const payments = Array.isArray(r.payments)
      ? (r.payments as Record<string, unknown>[])
          .map(mapPayment)
          .filter((p) => p.status === "pending")
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      : [];
    const link = payments[0]?.paymentLinkUrl;
    if (!link) continue;

    const copy = t(lead.locale);
    const text = copy.paymentPending();

    const cta = await sendPaymentButtons(lead, text, link);
    if (!cta.ok) {
      await sendTemplate(
        lead.waId,
        config.templates.paymentReminder,
        config.templates.language,
        [
          {
            type: "body",
            parameters: [
              { type: "text", text: lead.name || "Guest" },
              { type: "text", text: link },
            ],
          },
        ],
        lead.id,
      ).catch(async () => {
        await replyToLead(lead, `${text}\n\n${link}`);
      });
    }

    await supabase
      .from(T.Enrollment)
      .update({
        paymentReminders: enrollment.paymentReminders + 1,
        updatedAt: new Date().toISOString(),
      })
      .eq("id", enrollment.id);
    sent += 1;
  }

  return { sent };
}

export async function runClassRemindersJob() {
  const now = new Date();
  const windowStart = new Date(now.getTime() + 8 * 60 * 1000).toISOString();
  const windowEnd = new Date(now.getTime() + 12 * 60 * 1000).toISOString();

  const { data: rows } = await supabase
    .from(T.Enrollment)
    .select("*, lead:Lead(*), slot:DemoSlot(*)")
    .eq("status", "paid")
    .lt("classReminders", 1)
    .limit(100);

  let sent = 0;
  for (const row of rows || []) {
    const r = row as Record<string, unknown>;
    const enrollment = mapEnrollment(r);
    const lead = mapLead(r.lead as Record<string, unknown>);
    const slot = mapDemoSlot(r.slot as Record<string, unknown>);
    const starts = slot.startsAt.toISOString();
    if (starts <= windowStart || starts > windowEnd) continue;

    const when = formatSlotWhen(slot.startsAt, lead.locale, slot.timezone);
    const joinUrl = slot.joinUrl?.trim() || null;
    const copy = t(lead.locale);
    const text = copy.reminder10min(slot.title, when, joinUrl);

    await replyToLead(lead, text).catch(async () => {
      if (!joinUrl) return;
      await sendTemplate(
        lead.waId,
        config.templates.classReminder,
        config.templates.language,
        [
          {
            type: "body",
            parameters: [
              { type: "text", text: lead.name || "Guest" },
              { type: "text", text: slot.title },
              { type: "text", text: when },
              { type: "text", text: joinUrl },
            ],
          },
        ],
        lead.id,
      );
    });

    const nowIso = new Date().toISOString();
    await supabase
      .from(T.Enrollment)
      .update({ classReminders: enrollment.classReminders + 1, updatedAt: nowIso })
      .eq("id", enrollment.id);
    await supabase
      .from(T.Lead)
      .update({ botState: "REMINDER_SENT", updatedAt: nowIso })
      .eq("id", enrollment.leadId);
    sent += 1;
  }

  return { sent };
}
