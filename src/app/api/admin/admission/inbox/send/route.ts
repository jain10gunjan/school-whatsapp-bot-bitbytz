import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { getLeadById, updateLeadFields } from "@/lib/db/queries/leads";
import { logOutboundManual } from "@/lib/db/queries/messages";
import { replyToLead } from "@/lib/whatsapp/client";

const schema = z.object({
  leadId: z.string().min(1),
  text: z.string().min(1).max(4000),
  pauseBot: z.boolean().optional(),
});

export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  const lead = await getLeadById(parsed.data.leadId);
  if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });

  if (parsed.data.pauseBot !== false) {
    await updateLeadFields(lead.id, { botPaused: true, crmStatus: "Handover", counselor: "Neha" });
  }

  const sent = await replyToLead(lead, parsed.data.text);
  await logOutboundManual({
    leadId: lead.id,
    waId: lead.waId,
    type: "text",
    body: parsed.data.text,
    waMessageId: sent.messageId || null,
  });

  return NextResponse.json({ ok: sent.ok, error: sent.error });
}
