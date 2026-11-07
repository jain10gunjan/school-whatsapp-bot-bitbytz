import crypto from "crypto";

export type RazorpayOrder = {
  id: string;
  amount: number;
  currency: string;
  status: string;
};

export type RazorpayPaymentLink = {
  id: string;
  short_url: string;
  status: string;
};

function env() {
  return {
    keyId: (process.env.RAZORPAY_KEY_ID || "").trim(),
    keySecret: (process.env.RAZORPAY_KEY_SECRET || "").trim(),
    webhookSecret: (process.env.RAZORPAY_WEBHOOK_SECRET || "").trim(),
    appUrl: (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").trim().replace(/\/$/, ""),
  };
}

export function getRazorpayPublicKey(): string {
  return env().keyId;
}

export function hasRazorpayKeys(): boolean {
  const { keyId, keySecret } = env();
  return Boolean(keyId && keySecret);
}

function authHeader() {
  const { keyId, keySecret } = env();
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;
}

function normalizeContact(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length >= 11) return `+${digits}`;
  return digits;
}

/** Create Razorpay Order — used with Checkout.js payment window. */
export async function createRazorpayOrder(input: {
  amountPaise: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<RazorpayOrder> {
  if (!hasRazorpayKeys()) {
    throw new Error("RAZORPAY_KEYS_MISSING");
  }

  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: authHeader(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: input.amountPaise,
      currency: "INR",
      receipt: input.receipt.slice(0, 40),
      notes: input.notes || {},
      payment_capture: 1,
    }),
  });

  const json = await res.json();
  if (!res.ok) {
    console.error("[razorpay] order error", res.status, json);
    throw new Error(`RAZORPAY_ORDER_FAILED:${json?.error?.description || res.status}`);
  }
  return json as RazorpayOrder;
}

/** Hosted payment link (opens Razorpay page directly). */
export async function createPaymentLink(input: {
  amountPaise: number;
  customerName: string;
  customerContact: string;
  description: string;
  referenceId: string;
  callbackUrl?: string;
}): Promise<RazorpayPaymentLink> {
  if (!hasRazorpayKeys()) {
    throw new Error("RAZORPAY_KEYS_MISSING");
  }

  const { appUrl } = env();
  const contact = normalizeContact(input.customerContact);
  const callback =
    input.callbackUrl ||
    (appUrl.includes("localhost") ? undefined : `${appUrl}/pay/dev`);

  const body: Record<string, unknown> = {
    amount: input.amountPaise,
    currency: "INR",
    accept_partial: false,
    description: input.description.slice(0, 255),
    customer: {
      name: (input.customerName || "Guest").slice(0, 50),
      contact,
    },
    notify: { sms: false, email: false },
    reminder_enable: false,
    reference_id: input.referenceId.slice(0, 40),
  };
  if (callback) {
    body.callback_url = callback;
    body.callback_method = "get";
  }

  const res = await fetch("https://api.razorpay.com/v1/payment_links", {
    method: "POST",
    headers: {
      Authorization: authHeader(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const json = await res.json();
  if (!res.ok) {
    console.error("[razorpay] payment link error", res.status, json);
    throw new Error(`RAZORPAY_LINK_FAILED:${json?.error?.description || res.status}`);
  }
  return json as RazorpayPaymentLink;
}

/** Verify Checkout success signature: HMAC_SHA256(order_id|payment_id, key_secret). */
export function verifyCheckoutSignature(input: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const { keySecret } = env();
  if (!keySecret) return false;
  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${input.orderId}|${input.paymentId}`)
    .digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(input.signature));
  } catch {
    return false;
  }
}

export function verifyRazorpayWebhookSignature(rawBody: string, signature: string | null): boolean {
  const { webhookSecret } = env();
  if (!webhookSecret) return process.env.NODE_ENV !== "production";
  if (process.env.RAZORPAY_SKIP_SIGNATURE === "1") return true;
  if (!signature) return false;
  const expected = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}
