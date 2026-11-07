import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { expireHolds } from "@/lib/bot/slots";
import { replyToLead, sendTemplate } from "@/lib/whatsapp/client";
import { sendPaymentButtons } from "@/lib/whatsapp/interactive";
import { formatSlotWhen, t } from "@/lib/i18n/messages";

export async function runExpireHoldsJob() {
  const expired = await expireHolds();
  for (const enrollment of expired) {
    const copy = t(enrollment.lead.locale);
    await replyToLead(enrollment.lead, copy.holdExpired);
  }
  return { expired: expired.length };
}

export async function runPaymentRemindersJob() {
  const cutoff = new Date(Date.now() - 5 * 60 * 1000);
  const enrollments = await prisma.enrollment.findMany({
    where: {
      status: "pending_payment",
      paymentReminders: { lt: 2 },
      createdAt: { lt: cutoff },
      holdExpiresAt: { gt: new Date() },
    },
    include: {
      lead: true,
      payments: { where: { status: "pending" }, orderBy: { createdAt: "desc" }, take: 1 },
      slot: true,
    },
    take: 50,
  });

  let sent = 0;
  for (const enrollment of enrollments) {
    const link = enrollment.payments[0]?.paymentLinkUrl;
    if (!link) continue;
    const copy = t(enrollment.lead.locale);
    const text = copy.paymentPending();

    // Prefer clickable Pay now (no raw URL). Template/text only if CTA fails.
    const cta = await sendPaymentButtons(enrollment.lead, text, link);
    if (!cta.ok) {
      await sendTemplate(
        enrollment.lead.waId,
        config.templates.paymentReminder,
        enrollment.lead.locale === "hi" ? "hi" : config.templates.language,
        [
          {
            type: "body",
            parameters: [
              { type: "text", text: enrollment.lead.name || "Guest" },
              { type: "text", text: link },
            ],
          },
        ],
        enrollment.lead.id,
      ).catch(async () => {
        await replyToLead(enrollment.lead, `${text}\n\n${link}`);
      });
    }

    await prisma.enrollment.update({
      where: { id: enrollment.id },
      data: { paymentReminders: { increment: 1 } },
    });
    sent += 1;
  }

  return { sent };
}

export async function runClassRemindersJob() {
  // Auto-send ~10 minutes before class (8–12 min window for cron tick tolerance).
  const now = new Date();
  const windowStart = new Date(now.getTime() + 8 * 60 * 1000);
  const windowEnd = new Date(now.getTime() + 12 * 60 * 1000);

  const enrollments = await prisma.enrollment.findMany({
    where: {
      status: "paid",
      classReminders: { lt: 1 },
      slot: {
        startsAt: { gt: windowStart, lte: windowEnd },
      },
    },
    include: { lead: true, slot: true },
    take: 100,
  });

  let sent = 0;
  for (const enrollment of enrollments) {
    const when = formatSlotWhen(enrollment.slot.startsAt, enrollment.lead.locale, enrollment.slot.timezone);
    // Never auto-send the default demo URL — only an admin-set slot joinUrl.
    const joinUrl = enrollment.slot.joinUrl?.trim() || null;
    const copy = t(enrollment.lead.locale);
    const text = copy.reminder10min(enrollment.slot.title, when, joinUrl);

    // Prefer session text so we don't force a placeholder link into templates.
    await replyToLead(enrollment.lead, text).catch(async () => {
      if (!joinUrl) return;
      await sendTemplate(
        enrollment.lead.waId,
        config.templates.classReminder,
        enrollment.lead.locale === "hi" ? "hi" : config.templates.language,
        [
          {
            type: "body",
            parameters: [
              { type: "text", text: enrollment.lead.name || "Guest" },
              { type: "text", text: enrollment.slot.title },
              { type: "text", text: when },
              { type: "text", text: joinUrl },
            ],
          },
        ],
        enrollment.lead.id,
      );
    });

    await prisma.enrollment.update({
      where: { id: enrollment.id },
      data: { classReminders: { increment: 1 } },
    });
    await prisma.lead.update({
      where: { id: enrollment.leadId },
      data: { botState: "REMINDER_SENT" },
    });
    sent += 1;
  }

  return { sent };
}
