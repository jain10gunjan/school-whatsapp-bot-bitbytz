import { config } from "@/lib/config";
import { formatSlotWhen, formatTimeLabel, t } from "@/lib/i18n/messages";
import type { DemoSlot, Enrollment, Lead, Payment } from "@/lib/db/types";
import { mapDemoSlot, mapEnrollment, mapLead, mapPayment } from "@/lib/db/types";
import { T } from "@/lib/db/tables";
import { newId } from "@/lib/db/ids";
import { supabase } from "@/lib/supabase/server";
import { createRazorpayOrder, hasRazorpayKeys } from "@/lib/payments/razorpay";
import { payUrl } from "@/lib/payments/tokens";
import { markEnsureOpenSlotsDone, shouldRunEnsureOpenSlots } from "@/lib/bot/slot-cache";
import { formatDateLong } from "@/lib/bot/booking-dates";
import { toDateKey, SLOT_TZ } from "@/lib/bot/calendar";

const MIN_OPEN_FUTURE_SLOTS = 6;

function isSeatOpen(s: { heldCount: number; paidCount: number; capacity: number }) {
  return Math.max(0, s.heldCount) + s.paidCount < s.capacity;
}

function rpcCode(error: { message?: string } | null): string | null {
  const msg = error?.message || "";
  for (const code of ["SLOT_UNAVAILABLE", "SLOT_FULL", "SLOT_STARTED", "ALREADY_BOOKED_SLOT"]) {
    if (msg.includes(code)) return code;
  }
  return null;
}

export async function ensureOpenSlots(force = false) {
  if (!shouldRunEnsureOpenSlots(force)) return;

  const now = new Date();
  const nowIso = now.toISOString();

  await supabase
    .from(T.DemoSlot)
    .update({ isActive: false, updatedAt: nowIso })
    .eq("isActive", true)
    .lte("startsAt", nowIso);

  const { data: futureRows } = await supabase
    .from(T.DemoSlot)
    .select("id, startsAt, heldCount, paidCount, capacity")
    .eq("isActive", true)
    .gt("startsAt", nowIso)
    .order("startsAt", { ascending: true });

  const future = (futureRows || []).map((r) => mapDemoSlot(r as Record<string, unknown>));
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
  const toCreate: Record<string, unknown>[] = [];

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
        id: newId(),
        title: plan.title,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        capacity: 1,
        heldCount: 0,
        paidCount: 0,
        joinUrl: null,
        isActive: true,
        timezone: SLOT_TZ,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      existingTimes.push(startsAt.getTime());
      created += 1;
    }
  }

  if (toCreate.length) {
    const { error } = await supabase.from(T.DemoSlot).insert(toCreate);
    if (error) console.error("[slots] auto-create failed", error.message);
    else console.log("[slots] auto-created", toCreate.length, "future demo slots for calendar");
  }

  markEnsureOpenSlotsDone();
}

export async function listOpenSlots(limit = 60) {
  await ensureOpenSlots();
  const nowIso = new Date().toISOString();
  const { data: rows } = await supabase
    .from(T.DemoSlot)
    .select("*")
    .eq("isActive", true)
    .gt("startsAt", nowIso)
    .order("startsAt", { ascending: true })
    .limit(Math.max(limit, 60));

  const slots = (rows || []).map((r) => mapDemoSlot(r as Record<string, unknown>));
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
  let enrollment: Enrollment & { slot: DemoSlot };

  const { data, error } = await supabase.rpc("hold_seat_and_prepare_enrollment", {
    p_lead_id: lead.id,
    p_slot_id: slotId,
    p_amount_paise: config.demoAmountPaise,
    p_hold_minutes: config.seatHoldMinutes,
  });

  if (error) {
    const code = rpcCode(error);
    if (code) throw new Error(code);
    // RPC not installed yet — sequential fallback (run supabase/rpc.sql for atomic holds)
    console.warn("[slots] hold RPC unavailable, using fallback:", error.message);
    enrollment = await holdSeatFallback(lead, slotId);
  } else {
    const payload = data as {
      enrollment: Record<string, unknown>;
      slot: Record<string, unknown>;
    };
    const enrollmentBase = mapEnrollment(payload.enrollment);
    const slot = mapDemoSlot(payload.slot);
    enrollment = { ...enrollmentBase, slot };
  }

  if (!hasRazorpayKeys()) {
    throw new Error("RAZORPAY_KEYS_MISSING");
  }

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
  const nowIso = new Date().toISOString();

  const { data: paymentRow, error: payErr } = await supabase
    .from(T.Payment)
    .insert({
      id: newId(),
      leadId: lead.id,
      enrollmentId: enrollment.id,
      amountPaise: config.demoAmountPaise,
      status: "pending",
      provider: "razorpay",
      currency: "INR",
      razorpayOrderId: order.id,
      paymentLinkUrl: checkoutUrl,
      rawPayload: { orderId: order.id },
      createdAt: nowIso,
      updatedAt: nowIso,
    })
    .select("*")
    .single();

  if (payErr || !paymentRow) throw new Error(payErr?.message || "payment_create_failed");
  const payment = mapPayment(paymentRow as Record<string, unknown>);

  await supabase
    .from(T.Enrollment)
    .update({ status: "pending_payment", updatedAt: nowIso })
    .eq("id", enrollment.id);

  await supabase
    .from(T.Lead)
    .update({ botState: "AWAITING_PAYMENT", updatedAt: nowIso })
    .eq("id", lead.id);

  enrollment.status = "pending_payment";

  const copy = t(lead.locale);
  const bookedSlot = enrollment.slot;
  const dateKey = toDateKey(bookedSlot.startsAt, bookedSlot.timezone || SLOT_TZ);
  const text = copy.seatHeld(
    formatDateLong(dateKey),
    formatTimeLabel(bookedSlot.startsAt, bookedSlot.timezone || SLOT_TZ),
    config.seatHoldMinutes,
  );

  return { enrollment, payment, text, hostedUrl: null as string | null };
}

export async function expireHolds() {
  // Prefer atomic RPC; fall back to listing for WhatsApp notify callers
  const beforeIso = new Date().toISOString();
  const { data: expiredRows } = await supabase
    .from(T.Enrollment)
    .select("*, lead:Lead(*), payments:Payment(*)")
    .in("status", ["held", "pending_payment"])
    .lt("holdExpiresAt", beforeIso);

  const expired = (expiredRows || []).map((row) => {
    const r = row as Record<string, unknown>;
    const enrollment = mapEnrollment(r);
    const lead =
      r.lead && typeof r.lead === "object"
        ? mapLead(r.lead as Record<string, unknown>)
        : null;
    const payments = Array.isArray(r.payments)
      ? (r.payments as Record<string, unknown>[]).map(mapPayment)
      : [];
    return { ...enrollment, lead, payments };
  });

  const { error } = await supabase.rpc("expire_holds");
  if (error) {
    console.error("[slots] expire_holds rpc failed", error.message);
    for (const enrollment of expired) {
      await expireOneFallback(enrollment.id, enrollment.slotId, enrollment.leadId);
    }
  }

  return expired.filter((e) => e.lead) as Array<
    Enrollment & { lead: Lead; payments: Payment[] }
  >;
}

async function holdSeatFallback(lead: Lead, slotId: string) {
  const { data: slotRow } = await supabase.from(T.DemoSlot).select("*").eq("id", slotId).maybeSingle();
  if (!slotRow) throw new Error("SLOT_UNAVAILABLE");
  const slot = mapDemoSlot(slotRow as Record<string, unknown>);
  if (!slot.isActive) throw new Error("SLOT_UNAVAILABLE");
  if (slot.startsAt <= new Date()) throw new Error("SLOT_STARTED");
  if (Math.max(0, slot.heldCount) + slot.paidCount >= slot.capacity) throw new Error("SLOT_FULL");

  const { data: already } = await supabase
    .from(T.Enrollment)
    .select("id")
    .eq("leadId", lead.id)
    .eq("slotId", slotId)
    .in("status", ["paid", "attended"])
    .limit(1)
    .maybeSingle();
  if (already) throw new Error("ALREADY_BOOKED_SLOT");

  const { data: pendingRows } = await supabase
    .from(T.Enrollment)
    .select("*")
    .eq("leadId", lead.id)
    .in("status", ["held", "pending_payment"])
    .order("createdAt", { ascending: false })
    .limit(1);
  const pending = pendingRows?.[0] ? mapEnrollment(pendingRows[0] as Record<string, unknown>) : null;

  const nowIso = new Date().toISOString();
  if (pending) {
    await supabase
      .from(T.Enrollment)
      .update({ status: "cancelled", cancelledAt: nowIso, updatedAt: nowIso })
      .eq("id", pending.id);
    const { data: prev } = await supabase
      .from(T.DemoSlot)
      .select("heldCount")
      .eq("id", pending.slotId)
      .maybeSingle();
    if (prev && Number(prev.heldCount) > 0) {
      await supabase
        .from(T.DemoSlot)
        .update({ heldCount: Number(prev.heldCount) - 1, updatedAt: nowIso })
        .eq("id", pending.slotId);
    }
  }

  const { data: freshRow } = await supabase.from(T.DemoSlot).select("*").eq("id", slotId).maybeSingle();
  if (!freshRow) throw new Error("SLOT_UNAVAILABLE");
  const fresh = mapDemoSlot(freshRow as Record<string, unknown>);
  if (!fresh.isActive || fresh.startsAt <= new Date()) throw new Error("SLOT_UNAVAILABLE");
  if (Math.max(0, fresh.heldCount) + fresh.paidCount >= fresh.capacity) throw new Error("SLOT_FULL");

  const holdExpiresAt = new Date(Date.now() + config.seatHoldMinutes * 60 * 1000).toISOString();
  const enrollmentId = newId();
  const { data: created, error } = await supabase
    .from(T.Enrollment)
    .insert({
      id: enrollmentId,
      leadId: lead.id,
      slotId,
      status: "held",
      holdExpiresAt,
      amountPaise: config.demoAmountPaise,
      paymentReminders: 0,
      classReminders: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    })
    .select("*")
    .single();
  if (error || !created) throw new Error(error?.message || "enrollment_create_failed");

  await supabase
    .from(T.DemoSlot)
    .update({ heldCount: fresh.heldCount + 1, updatedAt: nowIso })
    .eq("id", slotId);
  await supabase.from(T.Lead).update({ botState: "SEAT_HELD", updatedAt: nowIso }).eq("id", lead.id);

  return { ...mapEnrollment(created as Record<string, unknown>), slot: fresh };
}

async function expireOneFallback(enrollmentId: string, slotId: string, leadId: string) {
  const nowIso = new Date().toISOString();
  await supabase
    .from(T.Enrollment)
    .update({ status: "expired", cancelledAt: nowIso, updatedAt: nowIso })
    .eq("id", enrollmentId);

  const { data: slot } = await supabase.from(T.DemoSlot).select("heldCount").eq("id", slotId).maybeSingle();
  if (slot && Number(slot.heldCount) > 0) {
    await supabase
      .from(T.DemoSlot)
      .update({ heldCount: Number(slot.heldCount) - 1, updatedAt: nowIso })
      .eq("id", slotId);
  }

  await supabase
    .from(T.Payment)
    .update({ status: "expired", updatedAt: nowIso })
    .eq("enrollmentId", enrollmentId)
    .in("status", ["created", "pending"]);

  await supabase
    .from(T.Lead)
    .update({ botState: "SHOWING_SLOTS", updatedAt: nowIso })
    .eq("id", leadId);
}
