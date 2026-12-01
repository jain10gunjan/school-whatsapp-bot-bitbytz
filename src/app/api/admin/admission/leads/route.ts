import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { getLeadById, listLeads, updateLeadFields } from "@/lib/db/queries/leads";
import { sendTemplate } from "@/lib/whatsapp/client";
import { config } from "@/lib/config";

export async function GET(req: Request) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const leads = await listLeads({
    q: url.searchParams.get("q") || undefined,
    sourceTag: url.searchParams.get("sourceTag") || undefined,
    crmStatus: url.searchParams.get("crmStatus") || undefined,
    classKey: url.searchParams.get("classKey") || undefined,
    limit: 300,
  });
  return NextResponse.json({ leads });
}

const patchSchema = z.object({
  id: z.string().min(1),
  crmStatus: z.string().optional(),
  optOut: z.boolean().optional(),
  botPaused: z.boolean().optional(),
  counselor: z.string().nullable().optional(),
  sendTemplateId: z.string().optional(),
});

export async function PATCH(req: Request) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  const lead = await getLeadById(parsed.data.id);
  if (!lead) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const updated = await updateLeadFields(lead.id, {
    crmStatus: parsed.data.crmStatus,
    optOut: parsed.data.optOut,
    botPaused: parsed.data.botPaused,
    counselor: parsed.data.counselor,
  });

  if (parsed.data.sendTemplateId) {
    const first = (lead.name || lead.profileName || "Parent").split(/\s+/)[0];
    await sendTemplate(
      lead.waId,
      parsed.data.sendTemplateId,
      config.school.hinglishTemplateLanguage,
      [{ type: "body", parameters: [{ type: "text", text: first }] }],
      lead.id,
    );
    if (updated.crmStatus === "New") {
      await updateLeadFields(lead.id, { crmStatus: "Contacted" });
    }
  }

  return NextResponse.json({ ok: true, lead: await getLeadById(lead.id) });
}
