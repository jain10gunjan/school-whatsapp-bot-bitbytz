import { markEnrollmentPaid } from "@/lib/payments/mark-paid";
import { T } from "@/lib/db/tables";
import { mapPayment } from "@/lib/db/types";
import { supabase } from "@/lib/supabase/server";

type RazorpayWebhookBody = {
  event?: string;
  payload?: {
    payment_link?: {
      entity?: {
        id?: string;
        reference_id?: string;
        status?: string;
      };
    };
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        status?: string;
      };
    };
    order?: {
      entity?: {
        id?: string;
        receipt?: string;
        status?: string;
      };
    };
  };
};

async function findPaymentByField(column: string, value: string) {
  const { data } = await supabase
    .from(T.Payment)
    .select("*")
    .eq(column, value)
    .order("createdAt", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ? mapPayment(data as Record<string, unknown>) : null;
}

export async function processRazorpayWebhook(body: RazorpayWebhookBody) {
  const event = body.event || "";
  const link = body.payload?.payment_link?.entity;
  const paymentEntity = body.payload?.payment?.entity;
  const orderEntity = body.payload?.order?.entity;

  const isPaidEvent =
    event.includes("paid") ||
    event === "payment.captured" ||
    event === "order.paid" ||
    link?.status === "paid" ||
    paymentEntity?.status === "captured" ||
    orderEntity?.status === "paid";

  if (!isPaidEvent) {
    return { handled: false, reason: "not_a_paid_event" };
  }

  const candidates: Array<Promise<ReturnType<typeof mapPayment> | null>> = [];
  if (link?.id) candidates.push(findPaymentByField("razorpayLinkId", link.id));
  if (link?.reference_id) candidates.push(findPaymentByField("enrollmentId", link.reference_id));
  if (paymentEntity?.id) candidates.push(findPaymentByField("razorpayPaymentId", paymentEntity.id));
  if (paymentEntity?.order_id) candidates.push(findPaymentByField("razorpayOrderId", paymentEntity.order_id));
  if (orderEntity?.id) candidates.push(findPaymentByField("razorpayOrderId", orderEntity.id));
  if (orderEntity?.receipt) candidates.push(findPaymentByField("enrollmentId", orderEntity.receipt));

  const results = await Promise.all(candidates);
  const payment = results.find(Boolean) || null;

  if (!payment) {
    return { handled: false, reason: "payment_not_found" };
  }

  return markEnrollmentPaid({
    enrollmentId: payment.enrollmentId,
    razorpayPaymentId: paymentEntity?.id,
    razorpayOrderId: paymentEntity?.order_id || orderEntity?.id,
    rawPayload: body as object,
  });
}
