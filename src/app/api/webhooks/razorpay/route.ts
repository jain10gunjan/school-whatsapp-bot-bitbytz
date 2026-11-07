import { NextResponse } from "next/server";
import { verifyRazorpayWebhookSignature } from "@/lib/payments/razorpay";
import { processRazorpayWebhook } from "@/lib/payments/process-webhook";

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature");

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  try {
    const result = await processRazorpayWebhook(body as Parameters<typeof processRazorpayWebhook>[0]);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("[razorpay webhook]", err);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
