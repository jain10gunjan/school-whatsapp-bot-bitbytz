import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { getLeadById } from "@/lib/db/queries/leads";
import { listMessagesForLead } from "@/lib/db/queries/messages";

export async function GET(_req: Request, ctx: { params: Promise<{ leadId: string }> }) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { leadId } = await ctx.params;
  const lead = await getLeadById(leadId);
  if (!lead) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const messages = await listMessagesForLead(leadId, 200);
  return NextResponse.json({ lead, messages });
}
