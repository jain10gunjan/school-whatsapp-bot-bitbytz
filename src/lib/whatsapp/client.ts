import type { Lead, Json } from "@/lib/db/types";
import { T } from "@/lib/db/tables";
import { newId } from "@/lib/db/ids";
import { supabase } from "@/lib/supabase/server";

export type SendTextResult = { ok: boolean; messageId?: string; error?: string };

function waCreds() {
  return {
    token: process.env.WHATSAPP_ACCESS_TOKEN || "",
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || "",
    apiVersion: process.env.WHATSAPP_API_VERSION || "v21.0",
  };
}

async function sleep(ms: number) {
  await new Promise((r) => setTimeout(r, ms));
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

type LogMeta = {
  leadId?: string | null;
  type?: string;
  body?: string;
};

async function logMessage(input: {
  leadId?: string | null;
  waId: string;
  direction: "inbound" | "outbound";
  waMessageId?: string | null;
  type: string;
  body?: string;
  payload?: Json;
}) {
  const now = new Date().toISOString();
  await supabase.from(T.MessageLog).insert({
    id: newId(),
    leadId: input.leadId || null,
    waId: input.waId,
    direction: input.direction,
    waMessageId: input.waMessageId || null,
    type: input.type,
    body: input.body || null,
    payload: input.payload ?? null,
    createdAt: now,
  });
}

/** Low-level WhatsApp Graph send with retries — used by text + interactive helpers. */
export async function sendWhatsAppPayload(
  waId: string,
  payload: Record<string, unknown>,
  meta: LogMeta = {},
): Promise<SendTextResult> {
  const { token, phoneNumberId, apiVersion } = waCreds();
  const bodyPreview = meta.body || JSON.stringify(payload).slice(0, 500);

  if (!token || !phoneNumberId) {
    console.error("[whatsapp] SEND SKIPPED — missing credentials");
    try {
      await logMessage({
        leadId: meta.leadId,
        waId,
        direction: "outbound",
        type: meta.type || "unknown",
        body: bodyPreview,
        payload: { dryRun: true, reason: "missing_credentials", payload },
      });
    } catch (err) {
      console.error("[whatsapp] log failed", err);
    }
    return { ok: false, error: "missing_credentials" };
  }

  const url = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;
  console.log("[whatsapp] sending", meta.type || payload.type, "to", waId);

  const maxAttempts = 2;
  let lastError = "";

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetchWithTimeout(
        url,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        },
        8000,
      );

      const json = (await res.json().catch(() => ({}))) as {
        messages?: { id: string }[];
        error?: { message?: string; code?: number };
      };

      if (!res.ok) {
        lastError = json.error?.message || `HTTP ${res.status}`;
        console.error("[whatsapp] SEND FAILED attempt", attempt, lastError, json);
        const permanent = res.status === 400 || res.status === 401 || res.status === 403;
        if (!permanent && attempt < maxAttempts) {
          await sleep(150 * attempt);
          continue;
        }
        void logMessage({
          leadId: meta.leadId,
          waId,
          direction: "outbound",
          type: meta.type || String(payload.type || "unknown"),
          body: bodyPreview,
          payload: { error: json, attempts: attempt, request: payload },
        }).catch((err) => console.error("[whatsapp] log failed", err));
        return { ok: false, error: lastError };
      }

      const messageId = json.messages?.[0]?.id;
      console.log("[whatsapp] SEND OK", messageId);
      void Promise.all([
        logMessage({
          leadId: meta.leadId,
          waId,
          direction: "outbound",
          waMessageId: messageId,
          type: meta.type || String(payload.type || "unknown"),
          body: bodyPreview,
          payload: json as Json,
        }),
        meta.leadId
          ? supabase
              .from(T.Lead)
              .update({ lastOutboundAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
              .eq("id", meta.leadId)
          : Promise.resolve(),
      ]).catch((err) => console.error("[whatsapp] post-send db log failed", err));
      return { ok: true, messageId };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      console.error("[whatsapp] SEND network error attempt", attempt, lastError);
      if (attempt < maxAttempts) {
        await sleep(200 * attempt);
        continue;
      }
    }
  }

  try {
    await logMessage({
      leadId: meta.leadId,
      waId,
      direction: "outbound",
      type: meta.type || "unknown",
      body: bodyPreview,
      payload: { error: lastError, network: true },
    });
  } catch (err) {
    console.error("[whatsapp] log failed", err);
  }

  return { ok: false, error: lastError || "send_failed" };
}

export async function sendWhatsAppText(waId: string, body: string, leadId?: string | null): Promise<SendTextResult> {
  return sendWhatsAppPayload(
    waId,
    {
      messaging_product: "whatsapp",
      to: waId,
      type: "text",
      text: { preview_url: false, body },
    },
    { leadId, type: "text", body },
  );
}

export async function sendTemplate(
  waId: string,
  templateName: string,
  languageCode: string,
  components: unknown[],
  leadId?: string | null,
): Promise<SendTextResult> {
  return sendWhatsAppPayload(
    waId,
    {
      messaging_product: "whatsapp",
      to: waId,
      type: "template",
      template: {
        name: templateName,
        language: { code: languageCode },
        components,
      },
    },
    { leadId, type: "template", body: templateName },
  );
}

export async function replyToLead(lead: Lead, body: string) {
  return sendWhatsAppText(lead.waId, body, lead.id);
}

export async function sendWhatsAppDocument(
  waId: string,
  document: { link: string; filename: string; caption?: string },
  leadId?: string | null,
) {
  return sendWhatsAppPayload(
    waId,
    {
      messaging_product: "whatsapp",
      to: waId,
      type: "document",
      document: {
        link: document.link,
        filename: document.filename,
        ...(document.caption ? { caption: document.caption.slice(0, 1024) } : {}),
      },
    },
    { leadId, type: "document", body: document.caption || document.filename },
  );
}

export async function sendWhatsAppImage(
  waId: string,
  image: { link: string; caption?: string },
  leadId?: string | null,
) {
  return sendWhatsAppPayload(
    waId,
    {
      messaging_product: "whatsapp",
      to: waId,
      type: "image",
      image: {
        link: image.link,
        ...(image.caption ? { caption: image.caption.slice(0, 1024) } : {}),
      },
    },
    { leadId, type: "image", body: image.caption || image.link },
  );
}

export async function sendWhatsAppLocation(
  waId: string,
  location: { latitude: number; longitude: number; name: string; address: string },
  leadId?: string | null,
) {
  return sendWhatsAppPayload(
    waId,
    {
      messaging_product: "whatsapp",
      to: waId,
      type: "location",
      location,
    },
    { leadId, type: "location", body: `${location.name}, ${location.address}` },
  );
}
