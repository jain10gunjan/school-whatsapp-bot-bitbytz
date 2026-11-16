import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { replyToLead } from "@/lib/whatsapp/client";
import { formatTimeLabel, t } from "@/lib/i18n/messages";
import { formatDateLong } from "@/lib/bot/booking-dates";
import { toDateKey, SLOT_TZ } from "@/lib/bot/calendar";

export async function markEnrollmentPaid(input: {
  enrollmentId: string;
  razorpayPaymentId?: string;
  razorpayOrderId?: string;
  rawPayload?: object;
}) {
  const payment = await prisma.payment.findFirst({
    where: { enrollmentId: input.enrollmentId },
    include: {
      lead: true,
      enrollment: { include: { slot: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!payment) {
    return { ok: false as const, reason: "payment_not_found" };
  }
  if (payment.status === "paid") {
    return { ok: true as const, reason: "already_paid", payment };
  }

  await prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: "paid",
        razorpayPaymentId: input.razorpayPaymentId || payment.razorpayPaymentId,
        razorpayOrderId: input.razorpayOrderId || payment.razorpayOrderId,
        paidAt: new Date(),
        rawPayload: (input.rawPayload || {}) as object,
      },
    });

    await tx.enrollment.update({
      where: { id: payment.enrollmentId },
      data: {
        status: "paid",
        paidAt: new Date(),
        holdExpiresAt: null,
      },
    });

    await tx.demoSlot.update({
      where: { id: payment.enrollment.slotId },
      data: { paidCount: { increment: 1 } },
    });

    await tx.lead.update({
      where: { id: payment.leadId },
      data: { botState: "PAID" },
    });

    await tx.attendance.upsert({
      where: { enrollmentId: payment.enrollmentId },
      update: {},
      create: {
        leadId: payment.leadId,
        enrollmentId: payment.enrollmentId,
        status: "unknown",
      },
    });

    if (payment.lead.referredById) {
      await tx.referralReward.upsert({
        where: {
          earnerLeadId_sourceLeadId: {
            earnerLeadId: payment.lead.referredById,
            sourceLeadId: payment.leadId,
          },
        },
        update: {},
        create: {
          earnerLeadId: payment.lead.referredById,
          sourceLeadId: payment.leadId,
          amountPaise: config.referralRewardPaise,
          status: "pending",
        },
      });
    }
  });

  const slot = payment.enrollment.slot;
  const copy = t(payment.lead.locale);
  const dateKey = toDateKey(slot.startsAt, slot.timezone || SLOT_TZ);
  await replyToLead(
    payment.lead,
    copy.paymentSuccess(
      payment.lead.name || "",
      payment.lead.city || "",
      formatDateLong(dateKey),
      formatTimeLabel(slot.startsAt, slot.timezone || SLOT_TZ),
    ),
  );

  return { ok: true as const, reason: "marked_paid", payment };
}
