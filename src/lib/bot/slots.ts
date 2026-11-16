import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { formatSlotWhen, formatTimeLabel, t } from "@/lib/i18n/messages";
import type { Lead } from "@prisma/client";
import { createRazorpayOrder, hasRazorpayKeys } from "@/lib/payments/razorpay";
import { payUrl } from "@/lib/payments/tokens";
import { markEnsureOpenSlotsDone, shouldRunEnsureOpenSlots } from "@/lib/bot/slot-cache";
import { formatDateLong } from "@/lib/bot/booking-dates";
import { toDateKey, SLOT_TZ } from "@/lib/bot/calendar";

const MIN_OPEN_FUTURE_SLOTS = 6;

function isSeatOpen(s: { heldCount: number; paidCount: number; capacity: number }) {
  return Math.max(0, s.heldCount) + s.paidCount < s.capacity;
}

/**
 * Keep a healthy calendar of bookable seats.
 * Throttled: heavy maintain work at most once per minute per process.
 */
export async function ensureOpenSlots(force = false) {
  if (!shouldRunEnsureOpenSlots(force)) return;

  const now = new Date();

  // One query: future open capacity estimate without per-slot reconcile on the hot path
  const [pastResult, future] = await Promise.all([
    prisma.demoSlot.updateMany({
      where: { isActive: true, startsAt: { lte: now } },
      data: { isActive: false },
    }),
    prisma.demoSlot.findMany({
      where: { isActive: true, startsAt: { gt: now } },
      orderBy: { startsAt: "asc" },
      select: {
        id: true,
        startsAt: true,
        heldCount: true,
        paidCount: true,
        capacity: true,
      },
    }),
  ]);

  void pastResult;

  const openFuture = future.filter(isSeatOpen);
  if (openFuture.length >= MIN_OPEN_FUTURE_SLOTS) {
    markEnsureOpenSlotsDone();
    return;
  }

  const plans = [
    { hour: 11, title: "Live Demo — Personal Finance (Morning)" },
    { hour: 19, title: "Live Demo — Banking Basics (Evening)" },
  ];

  const existingTimes = future.map((s) => s.startsAt.getTime());
  let created = 0;
  const need = MIN_OPEN_FUTURE_SLOTS - openFuture.length;
  const toCreate: {
    title: string;
    startsAt: Date;
    endsAt: Date;
    capacity: number;
    heldCount: number;
    paidCount: number;
    joinUrl: string | null;
    isActive: boolean;
  }[] = [];

  for (let day = 1; day <= 21 && created < need; day += 1) {
    for (const plan of plans) {
      if (created >= need) break;

      const startsAt = new Date(now);
      startsAt.setDate(startsAt.getDate() + day);
      startsAt.setHours(plan.hour, 0, 0, 0);
      if (startsAt <= now) continue;

      const clash = existingTimes.some((t) => Math.abs(t - startsAt.getTime()) < 60 * 60 * 1000);
      if (clash) continue;

      const endsAt = new Date(startsAt);
      endsAt.setHours(endsAt.getHours() + 1);

      toCreate.push({
        title: plan.title,
        startsAt,
        endsAt,
        capacity: 1,
        heldCount: 0,
        paidCount: 0,
        joinUrl: null,
        isActive: true,
      });
      existingTimes.push(startsAt.getTime());
      created += 1;
    }
  }

  if (toCreate.length) {
    await prisma.demoSlot.createMany({ data: toCreate });
    console.log("[slots] auto-created", toCreate.length, "future demo slots for calendar");
  }

  markEnsureOpenSlotsDone();
}

export async function listOpenSlots(limit = 60) {
  await ensureOpenSlots();
  const now = new Date();
  const slots = await prisma.demoSlot.findMany({
    where: {
      isActive: true,
      startsAt: { gt: now },
    },
    orderBy: { startsAt: "asc" },
    take: Math.max(limit, 60),
  });

  const open = slots.filter(isSeatOpen).slice(0, limit);
  console.log("[slots] open=", open.length, "of", slots.length, "future active");
  return open;
}

export function formatSlotList(
  slots: { id: string; title: string; startsAt: Date; timezone: string }[],
  locale: Lead["locale"],
) {
  return slots
    .map((s, i) => `${i + 1}. ${s.title}\n   ${formatSlotWhen(s.startsAt, locale, s.timezone)}`)
    .join("\n\n");
}

export async function holdSeatAndCreatePayment(lead: Lead, slotId: string) {
  const slot = await prisma.demoSlot.findUnique({ where: { id: slotId } });
  if (!slot || !slot.isActive) {
    throw new Error("SLOT_UNAVAILABLE");
  }
  if (Math.max(0, slot.heldCount) + slot.paidCount >= slot.capacity) {
    throw new Error("SLOT_FULL");
  }
  if (slot.startsAt <= new Date()) {
    throw new Error("SLOT_STARTED");
  }

  // Allow multiple paid bookings. Only one open hold/pending payment at a time.
  const pending = await prisma.enrollment.findFirst({
    where: {
      leadId: lead.id,
      status: { in: ["held", "pending_payment"] },
    },
  });

  const alreadyBookedSameSlot = await prisma.enrollment.findFirst({
    where: {
      leadId: lead.id,
      slotId,
      status: { in: ["paid", "attended"] },
    },
  });
  if (alreadyBookedSameSlot) {
    throw new Error("ALREADY_BOOKED_SLOT");
  }

  const holdExpiresAt = new Date(Date.now() + config.seatHoldMinutes * 60 * 1000);

  const enrollment = await prisma.$transaction(async (tx) => {
    if (pending) {
      await tx.enrollment.update({
        where: { id: pending.id },
        data: { status: "cancelled", cancelledAt: new Date() },
      });
      const prev = await tx.demoSlot.findUnique({ where: { id: pending.slotId } });
      if (prev && prev.heldCount > 0) {
        await tx.demoSlot.update({
          where: { id: pending.slotId },
          data: { heldCount: { decrement: 1 } },
        });
      }
    }

    const fresh = await tx.demoSlot.findUnique({ where: { id: slotId } });
    if (!fresh || !fresh.isActive || fresh.startsAt <= new Date()) {
      throw new Error("SLOT_UNAVAILABLE");
    }
    if (Math.max(0, fresh.heldCount) + fresh.paidCount >= fresh.capacity) {
      throw new Error("SLOT_FULL");
    }

    const created = await tx.enrollment.create({
      data: {
        leadId: lead.id,
        slotId,
        status: "held",
        holdExpiresAt,
        amountPaise: config.demoAmountPaise,
      },
      include: { slot: true },
    });

    await tx.demoSlot.update({
      where: { id: slotId },
      data: { heldCount: { increment: 1 } },
    });

    await tx.lead.update({
      where: { id: lead.id },
      data: { botState: "SEAT_HELD" },
    });

    return created;
  });

  if (!hasRazorpayKeys()) {
    throw new Error("RAZORPAY_KEYS_MISSING");
  }

  // Checkout order only (skip hosted payment-link API — was adding ~1–2s per book)
  const order = await createRazorpayOrder({
    amountPaise: config.demoAmountPaise,
    receipt: enrollment.id,
    notes: {
      enrollmentId: enrollment.id,
      leadId: lead.id,
      slotId: enrollment.slotId,
    },
  });

  const checkoutUrl = payUrl(enrollment.id, config.seatHoldMinutes);
  const paymentLinkUrl = checkoutUrl;

  const payment = await prisma.payment.create({
    data: {
      leadId: lead.id,
      enrollmentId: enrollment.id,
      amountPaise: config.demoAmountPaise,
      status: "pending",
      razorpayOrderId: order.id,
      paymentLinkUrl,
      rawPayload: { orderId: order.id },
    },
  });

  await prisma.enrollment.update({
    where: { id: enrollment.id },
    data: { status: "pending_payment" },
  });

  await prisma.lead.update({
    where: { id: lead.id },
    data: { botState: "AWAITING_PAYMENT" },
  });

  const copy = t(lead.locale);
  const dateKey = toDateKey(enrollment.slot.startsAt, enrollment.slot.timezone || SLOT_TZ);
  const text = copy.seatHeld(
    formatDateLong(dateKey),
    formatTimeLabel(enrollment.slot.startsAt, enrollment.slot.timezone || SLOT_TZ),
    config.seatHoldMinutes,
  );

  return { enrollment, payment, text, hostedUrl: null as string | null };
}

export async function expireHolds() {
  const now = new Date();
  const expired = await prisma.enrollment.findMany({
    where: {
      status: { in: ["held", "pending_payment"] },
      holdExpiresAt: { lt: now },
    },
    include: { lead: true, payments: true },
  });

  for (const enrollment of expired) {
    await prisma.$transaction(async (tx) => {
      await tx.enrollment.update({
        where: { id: enrollment.id },
        data: { status: "expired", cancelledAt: now },
      });
      const slot = await tx.demoSlot.findUnique({ where: { id: enrollment.slotId } });
      if (slot && slot.heldCount > 0) {
        await tx.demoSlot.update({
          where: { id: enrollment.slotId },
          data: { heldCount: { decrement: 1 } },
        });
      }
      await tx.payment.updateMany({
        where: { enrollmentId: enrollment.id, status: { in: ["created", "pending"] } },
        data: { status: "expired" },
      });
      await tx.lead.update({
        where: { id: enrollment.leadId },
        data: { botState: "SHOWING_SLOTS" },
      });
    });
  }

  return expired;
}
