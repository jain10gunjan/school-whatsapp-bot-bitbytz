import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyCheckoutSignature } from "@/lib/payments/razorpay";
import { verifyPayToken } from "@/lib/payments/tokens";
import { markEnrollmentPaid } from "@/lib/payments/mark-paid";
import { T } from "@/lib/db/tables";
import { mapPayment } from "@/lib/db/types";
import { supabase } from "@/lib/supabase/server";

const schema = z.object({
  enrollmentId: z.string().min(1),
  token: z.string().min(1),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const {
    enrollmentId,
    token,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  } = parsed.data;

  if (!verifyPayToken(token, enrollmentId)) {
    return NextResponse.json({ error: "Invalid or expired pay token" }, { status: 403 });
  }

  const { data: paymentRow } = await supabase
    .from(T.Payment)
    .select("*")
    .eq("enrollmentId", enrollmentId)
    .order("createdAt", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!paymentRow) {
    return NextResponse.json({ error: "Payment not found" }, { status: 404 });
  }
  const payment = mapPayment(paymentRow as Record<string, unknown>);
  if (payment.razorpayOrderId && payment.razorpayOrderId !== razorpay_order_id) {
    return NextResponse.json({ error: "Order mismatch" }, { status: 400 });
  }

  const ok = verifyCheckoutSignature({
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
    signature: razorpay_signature,
  });
  if (!ok) {
    return NextResponse.json({ error: "Invalid payment signature" }, { status: 401 });
  }

  const result = await markEnrollmentPaid({
    enrollmentId,
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
    rawPayload: {
      source: "checkout_verify",
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    },
  });

  return NextResponse.json(result);
}
