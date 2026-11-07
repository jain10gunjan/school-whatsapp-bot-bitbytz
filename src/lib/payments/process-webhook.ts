import { prisma } from "@/lib/prisma";
import { markEnrollmentPaid } from "@/lib/payments/mark-paid";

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

  const payment = await prisma.payment.findFirst({
    where: {
      OR: [
        link?.id ? { razorpayLinkId: link.id } : undefined,
        link?.reference_id ? { enrollmentId: link.reference_id } : undefined,
        paymentEntity?.id ? { razorpayPaymentId: paymentEntity.id } : undefined,
        paymentEntity?.order_id ? { razorpayOrderId: paymentEntity.order_id } : undefined,
        orderEntity?.id ? { razorpayOrderId: orderEntity.id } : undefined,
        orderEntity?.receipt ? { enrollmentId: orderEntity.receipt } : undefined,
      ].filter(Boolean) as object[],
    },
    orderBy: { createdAt: "desc" },
  });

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
