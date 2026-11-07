import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });

async function main() {
  const keyId = process.env.RAZORPAY_KEY_ID || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET || "";
  console.log("keyId", keyId ? `${keyId.slice(0, 12)}…` : "MISSING");
  console.log("keySecret", keySecret ? `len=${keySecret.length}` : "MISSING");

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const res = await fetch("https://api.razorpay.com/v1/payment_links", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: 9900,
      currency: "INR",
      accept_partial: false,
      description: "Bank Fincorp Live Demo test",
      customer: {
        name: "Gunjan",
        contact: "+916260524980",
      },
      notify: { sms: false, email: false },
      reminder_enable: false,
      reference_id: `test_${Date.now()}`.slice(0, 40),
      callback_url: "https://example.com/pay/callback",
      callback_method: "get",
    }),
  });
  const json = await res.json();
  console.log("status", res.status);
  console.log(JSON.stringify(json, null, 2));
}

main().catch(console.error);
