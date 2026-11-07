import { NextResponse } from "next/server";
import { z } from "zod";
import { findOrCreateLead } from "@/lib/bot/leads";
import { handleInboundText } from "@/lib/bot/conversation";
import { parseWaId } from "@/lib/utils";

/**
 * Local conversation tester (no Meta required).
 * POST { "from": "9198XXXXXXXX", "text": "hi" }
 * Only enabled when NODE_ENV !== production.
 */
const schema = z.object({
  from: z.string().min(8),
  text: z.string().min(1),
  name: z.string().optional(),
});

export async function POST(req: Request) {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_WA_SIM !== "1") {
    return NextResponse.json({ error: "Disabled in production" }, { status: 403 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Body: { from, text }" }, { status: 400 });
  }

  const waId = parseWaId(parsed.data.from);
  const lead = await findOrCreateLead({
    waId,
    profileName: parsed.data.name || "Sim User",
    source: "organic",
  });

  const result = await handleInboundText(lead, parsed.data.text);
  return NextResponse.json({
    ok: true,
    leadId: lead.id,
    botState: (await findOrCreateLead({ waId })).botState,
    send: result,
  });
}
