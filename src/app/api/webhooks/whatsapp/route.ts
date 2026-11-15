import { NextResponse, after } from "next/server";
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

  console.warn("[whatsapp] verify rejected", {
    mode,
    tokenOk: isVerifyTokenValid(token),
    hasChallenge: Boolean(challenge),
  });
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
    console.error(
      "[whatsapp] invalid signature — check WHATSAPP_APP_SECRET matches Meta App settings → Basic → App secret",
    );
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: WhatsAppWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as WhatsAppWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  console.log(
    "[whatsapp] inbound",
    JSON.stringify({
      object: payload.object,
      messages: payload.entry?.[0]?.changes?.[0]?.value?.messages?.map((m) => ({
        from: m.from,
        type: m.type,
        text: m.text?.body,
      })),
    }),
  );

  // Ack Meta immediately; finish bot reply in the background so Graph latency
  // is not stacked behind Meta's webhook wait. `after()` keeps the work alive
  // on Node (Coolify / next start) and in modern Next.js.
  after(async () => {
    try {
      const result = await processWhatsAppWebhook(payload);
      console.log("[whatsapp] processed", result);
    } catch (err) {
      console.error("[whatsapp webhook]", err);
    }
  });

  return NextResponse.json({ ok: true, queued: true });
}
