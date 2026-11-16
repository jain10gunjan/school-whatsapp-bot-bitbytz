import { config } from "@/lib/config";
import { replyToLead } from "@/lib/whatsapp/client";
import { formatTimeLabel, t } from "@/lib/i18n/messages";
import { formatDateLong } from "@/lib/bot/booking-dates";
import { toDateKey, SLOT_TZ } from "@/lib/bot/calendar";
import { supabase } from "@/lib/supabase/server";
import { mapDemoSlot, mapLead, mapPayment, type Payment } from "@/lib/db/types";
import { T } from "@/lib/db/tables";

export async function markEnrollmentPaid(input: {
  enrollmentId: string;
  razorpayPaymentId?: string;
  razorpayOrderId?: string;
  rawPayload?: object;
}) {
  const { data, error } = await supabase.rpc("mark_enrollment_paid", {
    p_enrollment_id: input.enrollmentId,
    p_razorpay_payment_id: input.razorpayPaymentId || null,
    p_razorpay_order_id: input.razorpayOrderId || null,
    p_raw_payload: input.rawPayload || {},
    p_referral_reward_paise: config.referralRewardPaise,
  });

  if (error) {
    // Fallback without RPC: sequential updates (less safe under concurrency)
    console.error("[mark-paid] rpc failed, fallback", error.message);
    return markEnrollmentPaidFallback(input);
  }

  const result = data as {
    ok: boolean;
    reason: string;
    payment?: Record<string, unknown>;
    lead?: Record<string, unknown>;
    slot?: Record<string, unknown>;
  };

  if (!result.ok) {
    return { ok: false as const, reason: result.reason || "payment_not_found" };
  }

  if (!result.payment || !result.lead || !result.slot) {
    return { ok: false as const, reason: "payment_not_found" };
  }

  const payment = mapPayment(result.payment);
  const lead = mapLead(result.lead);
  const slot = mapDemoSlot(result.slot);

  if (result.reason === "marked_paid") {
    const copy = t(lead.locale);
    const dateKey = toDateKey(slot.startsAt, slot.timezone || SLOT_TZ);
    await replyToLead(
      lead,
      copy.paymentSuccess(
        lead.name || "",
        lead.city || "",
        formatDateLong(dateKey),
        formatTimeLabel(slot.startsAt, slot.timezone || SLOT_TZ),
      ),
    );
  }

  return { ok: true as const, reason: result.reason, payment };
}

async function markEnrollmentPaidFallback(input: {
  enrollmentId: string;
  razorpayPaymentId?: string;
  razorpayOrderId?: string;
  rawPayload?: object;
}) {
  const { data: paymentRow } = await supabase
    .from(T.Payment)
    .select("*, lead:Lead(*), enrollment:Enrollment(*, slot:DemoSlot(*))")
    .eq("enrollmentId", input.enrollmentId)
    .order("createdAt", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!paymentRow) return { ok: false as const, reason: "payment_not_found" };

  const row = paymentRow as Record<string, unknown>;
  const payment = mapPayment(row);
  if (payment.status === "paid") {
    return { ok: true as const, reason: "already_paid", payment };
  }

  const lead = mapLead(row.lead as Record<string, unknown>);
  const enrollment = row.enrollment as Record<string, unknown>;
  const slot = mapDemoSlot(enrollment.slot as Record<string, unknown>);
  const nowIso = new Date().toISOString();

  await supabase
    .from(T.Payment)
    .update({
      status: "paid",
      razorpayPaymentId: input.razorpayPaymentId || payment.razorpayPaymentId,
      razorpayOrderId: input.razorpayOrderId || payment.razorpayOrderId,
      paidAt: nowIso,
      rawPayload: input.rawPayload || {},
      updatedAt: nowIso,
    })
    .eq("id", payment.id);

  await supabase
    .from(T.Enrollment)
    .update({ status: "paid", paidAt: nowIso, holdExpiresAt: null, updatedAt: nowIso })
    .eq("id", payment.enrollmentId);

  await supabase
    .from(T.DemoSlot)
    .update({ paidCount: slot.paidCount + 1, updatedAt: nowIso })
    .eq("id", slot.id);

  await supabase.from(T.Lead).update({ botState: "PAID", updatedAt: nowIso }).eq("id", lead.id);

  const { data: att } = await supabase
    .from(T.Attendance)
    .select("id")
    .eq("enrollmentId", payment.enrollmentId)
    .maybeSingle();
  if (!att) {
    const { newId } = await import("@/lib/db/ids");
    await supabase.from(T.Attendance).insert({
      id: newId(),
      leadId: lead.id,
      enrollmentId: payment.enrollmentId,
      status: "unknown",
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  if (lead.referredById) {
    const { data: reward } = await supabase
      .from(T.ReferralReward)
      .select("id")
      .eq("earnerLeadId", lead.referredById)
      .eq("sourceLeadId", lead.id)
      .maybeSingle();
    if (!reward) {
      const { newId } = await import("@/lib/db/ids");
      await supabase.from(T.ReferralReward).insert({
        id: newId(),
        earnerLeadId: lead.referredById,
        sourceLeadId: lead.id,
        amountPaise: config.referralRewardPaise,
        status: "pending",
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }

  const copy = t(lead.locale);
  const dateKey = toDateKey(slot.startsAt, slot.timezone || SLOT_TZ);
  await replyToLead(
    lead,
    copy.paymentSuccess(
      lead.name || "",
      lead.city || "",
      formatDateLong(dateKey),
      formatTimeLabel(slot.startsAt, slot.timezone || SLOT_TZ),
    ),
  );

  const refreshed: Payment = { ...payment, status: "paid", paidAt: new Date() };
  return { ok: true as const, reason: "marked_paid", payment: refreshed };
}
