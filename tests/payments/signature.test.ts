import { describe, expect, it, beforeEach, afterEach } from "vitest";
import crypto from "crypto";

describe("razorpay signatures", () => {
  const prev = process.env.RAZORPAY_WEBHOOK_SECRET;
  const prevKey = process.env.RAZORPAY_KEY_SECRET;
  const prevSkip = process.env.RAZORPAY_SKIP_SIGNATURE;

  beforeEach(() => {
    process.env.RAZORPAY_WEBHOOK_SECRET = "rzp_test_secret";
    process.env.RAZORPAY_KEY_SECRET = "key_secret";
    delete process.env.RAZORPAY_SKIP_SIGNATURE;
  });

  afterEach(() => {
    process.env.RAZORPAY_WEBHOOK_SECRET = prev;
    process.env.RAZORPAY_KEY_SECRET = prevKey;
    process.env.RAZORPAY_SKIP_SIGNATURE = prevSkip;
  });

  it("accepts matching webhook hmac", async () => {
    const { verifyRazorpayWebhookSignature } = await import("@/lib/payments/razorpay");
    const body = '{"event":"payment_link.paid"}';
    const sig = crypto.createHmac("sha256", "rzp_test_secret").update(body).digest("hex");
    expect(verifyRazorpayWebhookSignature(body, sig)).toBe(true);
  });

  it("rejects mismatch webhook", async () => {
    const { verifyRazorpayWebhookSignature } = await import("@/lib/payments/razorpay");
    expect(verifyRazorpayWebhookSignature("{}", "nope")).toBe(false);
  });

  it("verifies checkout signature", async () => {
    const { verifyCheckoutSignature } = await import("@/lib/payments/razorpay");
    const orderId = "order_x";
    const paymentId = "pay_y";
    const signature = crypto
      .createHmac("sha256", "key_secret")
      .update(`${orderId}|${paymentId}`)
      .digest("hex");
    expect(verifyCheckoutSignature({ orderId, paymentId, signature })).toBe(true);
  });
});
