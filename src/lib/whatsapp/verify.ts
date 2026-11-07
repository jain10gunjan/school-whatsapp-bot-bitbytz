import crypto from "crypto";

/** Read env at call time so .env.local reloads work without stale module cache. */
function appSecret() {
  return process.env.WHATSAPP_APP_SECRET || "";
}

function verifyToken() {
  return process.env.WHATSAPP_VERIFY_TOKEN || "";
}

export function verifyWhatsAppSignature(rawBody: string, signatureHeader: string | null): boolean {
  const secret = appSecret();
  if (!secret) {
    console.warn("[whatsapp] WHATSAPP_APP_SECRET empty — skipping signature check (dev only)");
    return process.env.NODE_ENV !== "production";
  }
  if (process.env.WHATSAPP_SKIP_SIGNATURE === "1") {
    console.warn("[whatsapp] WHATSAPP_SKIP_SIGNATURE=1 — accepting unsigned webhook");
    return true;
  }
  if (!signatureHeader?.startsWith("sha256=")) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  const provided = signatureHeader.slice("sha256=".length);
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(provided));
  } catch {
    return false;
  }
}

export function isVerifyTokenValid(token: string | null): boolean {
  return Boolean(token && token === verifyToken());
}
