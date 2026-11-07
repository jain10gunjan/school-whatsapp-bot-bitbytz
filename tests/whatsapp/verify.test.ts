import { describe, expect, it, beforeEach, afterEach } from "vitest";
import crypto from "crypto";

describe("verifyWhatsAppSignature", () => {
  const prevSecret = process.env.WHATSAPP_APP_SECRET;

  beforeEach(() => {
    process.env.WHATSAPP_APP_SECRET = "test-secret";
  });

  afterEach(() => {
    process.env.WHATSAPP_APP_SECRET = prevSecret;
  });

  it("accepts a valid sha256 signature", async () => {
    const { verifyWhatsAppSignature } = await import("@/lib/whatsapp/verify");
    const body = '{"object":"whatsapp_business_account"}';
    const sig = crypto.createHmac("sha256", "test-secret").update(body, "utf8").digest("hex");
    expect(verifyWhatsAppSignature(body, `sha256=${sig}`)).toBe(true);
  });

  it("rejects a bad signature", async () => {
    const { verifyWhatsAppSignature } = await import("@/lib/whatsapp/verify");
    expect(verifyWhatsAppSignature("{}", "sha256=deadbeef")).toBe(false);
  });
});
