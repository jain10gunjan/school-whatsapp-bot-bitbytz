import { parseWaId } from "@/lib/utils";
import { findOrCreateLead } from "@/lib/bot/leads";
import { handleInboundText } from "@/lib/bot/conversation";
import { MEDIA_TYPES } from "@/lib/bot/school/data";
import { extractInboundAction, type InboundMessage } from "@/lib/whatsapp/inbound";
import { T } from "@/lib/db/tables";
import { newId } from "@/lib/db/ids";
import { supabase } from "@/lib/supabase/server";

type WaChange = {
  field?: string;
  value?: {
    contacts?: { wa_id?: string; profile?: { name?: string } }[];
    messages?: InboundMessage[];
  };
};

export type WhatsAppWebhookPayload = {
  object?: string;
  entry?: { changes?: WaChange[] }[];
};

export async function processWhatsAppWebhook(payload: WhatsAppWebhookPayload) {
  if (payload.object !== "whatsapp_business_account") {
    return { processed: 0 };
  }

  let processed = 0;

  for (const entry of payload.entry || []) {
    for (const change of entry.changes || []) {
      if (change.field !== "messages") continue;
      const value = change.value;
      if (!value?.messages?.length) continue;

      for (const message of value.messages) {
        if (!message.from || !message.id) continue;

        const waId = parseWaId(message.from);
        const contact = value.contacts?.find((c) => parseWaId(c.wa_id || "") === waId);
        const referralCode = message.referral?.source_url?.match(/[?&]ref=([A-Z0-9]+)/i)?.[1];

        const lead = await findOrCreateLead({
          waId,
          profileName: contact?.profile?.name,
          ctwaClid: message.referral?.ctwa_clid || null,
          referralCode: referralCode || null,
          source: message.referral?.ctwa_clid ? "ctwa" : "organic",
        });

        const isMedia = MEDIA_TYPES.has(message.type || "");
        const body = isMedia ? "" : extractInboundAction(message) || (message.referral ? "hi" : "");

        // Claim message id first (unique) — skips duplicates
        const { error: claimErr } = await supabase.from(T.MessageLog).insert({
          id: newId(),
          leadId: lead.id,
          waId,
          direction: "inbound",
          waMessageId: message.id,
          type: message.type || "text",
          body,
          payload: message as unknown as object,
          createdAt: new Date().toISOString(),
        });
        if (claimErr) {
          // Already processed (unique waMessageId) or transient write error
          continue;
        }

        if (body || isMedia || message.referral) {
          try {
            const sendResult = await handleInboundText(lead, body || (message.referral ? "hi" : ""), {
              messageType: isMedia ? message.type : undefined,
              source: message.referral?.ctwa_clid ? "ctwa" : undefined,
            });
            console.log("[whatsapp] reply result", sendResult);
          } catch (err) {
            console.error("[whatsapp] handler error", err);
          }
          processed += 1;
        }
      }
    }
  }

  return { processed };
}
