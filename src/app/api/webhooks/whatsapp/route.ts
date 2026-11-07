import { NextResponse } from "next/server";
import { isVerifyTokenValid, verifyWhatsAppSignature } from "@/lib/whatsapp/verify";
import {
  processWhatsAppWebhook,
  type WhatsAppWebhookPayload,
} from "@/lib/whatsapp/process-webhook";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  // Opening this URL in a browser with no query params always 403 — that is normal.
  if (mode === "subscribe" && isVerifyTokenValid(token) && challenge) {
    console.log("[whatsapp] webhook verified");
    return new NextResponse(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  console.warn("[whatsapp] verify rejected", { mode, tokenOk: isVerifyTokenValid(token), hasChallenge: Boolean(challenge) });
  return NextResponse.json(
    {
      error: "Forbidden",
      hint: "This endpoint is for Meta webhook verification. Do not open it in a browser. In Meta use Callback URL + Verify token, then subscribe to messages.",
    },
    { status: 403 },
  );
}

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256");

  if (!verifyWhatsAppSignature(rawBody, signature)) {
    console.error("[whatsapp] invalid signature — check WHATSAPP_APP_SECRET matches Meta App settings → Basic → App secret");
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: WhatsAppWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as WhatsAppWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  console.log("[whatsapp] inbound", JSON.stringify({
    object: payload.object,
    messages: payload.entry?.[0]?.changes?.[0]?.value?.messages?.map((m) => ({
      from: m.from,
      type: m.type,
      text: m.text?.body,
    })),
  }));

  // Process inline so replies always complete under next/ngrok (after() was dropping work in dev).
  // Still return 200 quickly enough for Meta when Graph send finishes.
  try {
    const result = await processWhatsAppWebhook(payload);
    console.log("[whatsapp] processed", result);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("[whatsapp webhook]", err);
    // Always 200 to Meta so it does not disable the webhook callback.
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
