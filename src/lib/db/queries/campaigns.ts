import type { Campaign, CampaignSend } from "@/lib/db/types";
import { mapCampaign, mapCampaignSend } from "@/lib/db/types";
import { T } from "@/lib/db/tables";
import { newId } from "@/lib/db/ids";
import { supabase } from "@/lib/supabase/server";
import { listEligibleCampaignLeads, updateLeadFields } from "@/lib/db/queries/leads";
import { sendTemplate } from "@/lib/whatsapp/client";
import { config } from "@/lib/config";

export async function listCampaigns(limit = 40): Promise<Campaign[]> {
  const { data, error } = await supabase
    .from(T.Campaign)
    .select("*")
    .order("createdAt", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return ((data || []) as Record<string, unknown>[]).map(mapCampaign);
}

export async function createCampaign(input: {
  name: string;
  templateId: string;
  batchSize: number;
  createdBy?: string | null;
  leadIds?: string[];
}): Promise<Campaign> {
  const now = new Date().toISOString();
  const audience = input.leadIds?.length
    ? input.leadIds
    : (await listEligibleCampaignLeads(input.batchSize)).map((l) => l.id).slice(0, input.batchSize);

  const campaignId = newId();
  const { data, error } = await supabase
    .from(T.Campaign)
    .insert({
      id: campaignId,
      name: input.name,
      templateId: input.templateId,
      status: "queued",
      total: audience.length,
      sent: 0,
      delivered: 0,
      readCount: 0,
      replied: 0,
      stops: 0,
      batchSize: input.batchSize,
      createdBy: input.createdBy || null,
      createdAt: now,
      updatedAt: now,
    })
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message || "campaign_create_failed");

  if (audience.length) {
    const { data: leads } = await supabase.from(T.Lead).select("id, waId").in("id", audience);
    const rows = (leads || []).map((l) => ({
      id: newId(),
      campaignId,
      leadId: String((l as { id: string }).id),
      waId: String((l as { waId: string }).waId),
      status: "queued",
      createdAt: now,
    }));
    if (rows.length) {
      const { error: sendErr } = await supabase.from(T.CampaignSend).insert(rows);
      if (sendErr) throw new Error(sendErr.message);
    }
  }

  return mapCampaign(data as Record<string, unknown>);
}

export async function listQueuedSends(campaignId: string, limit = 25): Promise<CampaignSend[]> {
  const { data, error } = await supabase
    .from(T.CampaignSend)
    .select("*")
    .eq("campaignId", campaignId)
    .eq("status", "queued")
    .limit(limit);
  if (error) throw new Error(error.message);
  return ((data || []) as Record<string, unknown>[]).map(mapCampaignSend);
}

export async function processCampaignChunk(campaignId: string, chunkSize = 20) {
  const { data: campRow, error: campErr } = await supabase
    .from(T.Campaign)
    .select("*")
    .eq("id", campaignId)
    .single();
  if (campErr || !campRow) throw new Error(campErr?.message || "campaign_missing");
  const campaign = mapCampaign(campRow as Record<string, unknown>);

  const now = new Date().toISOString();
  if (campaign.status === "queued") {
    await supabase
      .from(T.Campaign)
      .update({ status: "sending", startedAt: now, updatedAt: now })
      .eq("id", campaignId);
  }

  const queued = await listQueuedSends(campaignId, chunkSize);
  let sent = 0;
  for (const item of queued) {
    const { data: lead } = await supabase.from(T.Lead).select("*").eq("id", item.leadId).maybeSingle();
    const parentName =
      (lead as { name?: string; profileName?: string } | null)?.name ||
      (lead as { profileName?: string } | null)?.profileName ||
      "Sir/Madam";

    const result = await sendTemplate(
      item.waId,
      campaign.templateId,
      config.school.hinglishTemplateLanguage,
      [
        {
          type: "body",
          parameters: [{ type: "text", text: String(parentName).split(/\s+/)[0] || "Parent" }],
        },
      ],
      item.leadId,
    );

    const sendNow = new Date().toISOString();
    if (result.ok) {
      sent += 1;
      await supabase
        .from(T.CampaignSend)
        .update({
          status: "sent",
          waMessageId: result.messageId || null,
          sentAt: sendNow,
        })
        .eq("id", item.id);
      await updateLeadFields(item.leadId, { crmStatus: "Contacted" }).catch(() => null);
    } else {
      await supabase
        .from(T.CampaignSend)
        .update({ status: "failed", error: result.error || "send_failed" })
        .eq("id", item.id);
    }
  }

  const { count: remaining } = await supabase
    .from(T.CampaignSend)
    .select("id", { count: "exact", head: true })
    .eq("campaignId", campaignId)
    .eq("status", "queued");

  const newSent = campaign.sent + sent;
  const done = (remaining || 0) === 0;
  await supabase
    .from(T.Campaign)
    .update({
      sent: newSent,
      status: done ? "done" : "sending",
      finishedAt: done ? now : null,
      updatedAt: now,
    })
    .eq("id", campaignId);

  return { sent, remaining: remaining || 0, done };
}

export async function processAllActiveCampaigns() {
  const { data, error } = await supabase
    .from(T.Campaign)
    .select("id")
    .in("status", ["queued", "sending"])
    .limit(5);
  if (error) throw new Error(error.message);
  let total = 0;
  for (const row of data || []) {
    const result = await processCampaignChunk(String((row as { id: string }).id));
    total += result.sent;
  }
  return { sent: total };
}
