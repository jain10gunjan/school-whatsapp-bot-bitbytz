import type { MessageLog } from "@/lib/db/types";
import { mapMessageLog } from "@/lib/db/types";
import { T } from "@/lib/db/tables";
import { newId } from "@/lib/db/ids";
import { supabase } from "@/lib/supabase/server";

export async function listMessagesForLead(leadId: string, limit = 100): Promise<MessageLog[]> {
  const { data, error } = await supabase
    .from(T.MessageLog)
    .select("*")
    .eq("leadId", leadId)
    .order("createdAt", { ascending: true })
    .limit(limit);
  if (error) throw new Error(error.message);
  return ((data || []) as Record<string, unknown>[]).map(mapMessageLog);
}

export async function listInboxThreads(limit = 80) {
  const { data, error } = await supabase
    .from(T.Lead)
    .select("*")
    .order("lastInboundAt", { ascending: false, nullsFirst: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return data || [];
}

export async function logOutboundManual(input: {
  leadId: string;
  waId: string;
  type: string;
  body: string;
  waMessageId?: string | null;
}) {
  const now = new Date().toISOString();
  await supabase.from(T.MessageLog).insert({
    id: newId(),
    leadId: input.leadId,
    waId: input.waId,
    direction: "outbound",
    waMessageId: input.waMessageId || null,
    type: input.type,
    body: input.body,
    payload: { source: "counselor" },
    createdAt: now,
  });
  await supabase
    .from(T.Lead)
    .update({ lastOutboundAt: now, updatedAt: now })
    .eq("id", input.leadId);
}
