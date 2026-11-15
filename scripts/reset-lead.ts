import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv(); // also .env for DATABASE_URL if needed

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const waId = process.argv[2] || "916260524980";

async function main() {
  if (!process.env.WHATSAPP_ACCESS_TOKEN || !process.env.WHATSAPP_PHONE_NUMBER_ID) {
    throw new Error("Missing WhatsApp env in .env.local");
  }

  const lead = await prisma.lead.upsert({
    where: { waId },
    update: {
      botState: "AWAITING_LANGUAGE",
      name: null,
      city: null,
      botContext: {},
      locale: "en",
    },
    create: {
      waId,
      profileName: "Gunjan",
      referralCode: `G${Date.now().toString(36).toUpperCase()}`,
      botState: "AWAITING_LANGUAGE",
      source: "organic",
    },
  });

  const body =
    "Welcome to *Bank Fincorp*!\n\nJoin our ₹99 Live Demo Class.\n\nReply with:\n1️⃣ English\n2️⃣ हिंदी";

  const url = `https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION || "v21.0"}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: waId,
      type: "text",
      text: { body },
    }),
  });
  const json = await res.json();
  console.log({ leadId: lead.id, state: "AWAITING_LANGUAGE", http: res.status, json });
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
