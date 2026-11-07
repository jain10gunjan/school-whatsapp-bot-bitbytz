import crypto from "crypto";

function secret() {
  return (
    process.env.PAYMENT_LINK_SECRET ||
    process.env.ADMIN_JWT_SECRET ||
    process.env.RAZORPAY_KEY_SECRET ||
    "dev-pay-secret"
  );
}

/** Signed token bound to enrollment — required to open /pay and complete test pay. */
export function signPayToken(enrollmentId: string, expiresAtMs: number): string {
  const payload = `${enrollmentId}.${expiresAtMs}`;
  const sig = crypto.createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyPayToken(token: string | null | undefined, enrollmentId: string): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [id, expStr, sig] = parts;
  if (id !== enrollmentId) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const expected = crypto.createHmac("sha256", secret()).update(`${id}.${expStr}`).digest("base64url");
  try {
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  } catch {
    return false;
  }
}

export function payUrl(enrollmentId: string, holdMinutes = 15): string {
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const expiresAtMs = Date.now() + holdMinutes * 60 * 1000;
  const t = signPayToken(enrollmentId, expiresAtMs);
  return `${appUrl}/pay/${enrollmentId}?t=${encodeURIComponent(t)}`;
}
