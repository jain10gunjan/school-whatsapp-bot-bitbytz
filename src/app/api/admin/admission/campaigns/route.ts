import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { createCampaign, listCampaigns, processCampaignChunk } from "@/lib/db/queries/campaigns";
import { listEligibleCampaignLeads } from "@/lib/db/queries/leads";

export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const [campaigns, eligible] = await Promise.all([
    listCampaigns().catch(() => []),
    listEligibleCampaignLeads(5000).catch(() => []),
  ]);
  return NextResponse.json({
    campaigns,
    eligibleCount: eligible.length,
    leads: eligible.map((l) => ({
      id: l.id,
      name: l.name || l.profileName,
      waId: l.waId,
      classKey: l.classKey,
      childName: l.childName,
      sourceTag: l.sourceTag,
      crmStatus: l.crmStatus,
    })),
  });
}

const schema = z.object({
  name: z.string().min(2).max(120),
  templateId: z.string().min(2),
  batchSize: z.number().int().min(1).max(1000).default(100),
  processNow: z.boolean().optional(),
  classKey: z.string().nullable().optional(),
  unassignedOnly: z.boolean().optional(),
  leadIds: z.array(z.string().min(1)).max(1000).optional(),
});

export async function POST(req: Request) {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  let leadIds = parsed.data.leadIds;
  if (!leadIds?.length) {
    const pool = await listEligibleCampaignLeads(parsed.data.batchSize, {
      classKey: parsed.data.classKey,
      unassignedOnly: parsed.data.unassignedOnly,
    });
    leadIds = pool.map((l) => l.id);
  }

  const campaign = await createCampaign({
    name: parsed.data.name,
    templateId: parsed.data.templateId,
    batchSize: parsed.data.batchSize,
    createdBy: admin.id,
    leadIds,
  });

  if (parsed.data.processNow !== false) {
    await processCampaignChunk(campaign.id, Math.min(25, parsed.data.batchSize));
  }

  return NextResponse.json({ ok: true, campaign });
}
