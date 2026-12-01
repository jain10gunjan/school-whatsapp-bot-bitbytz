import type { Lead } from "@/lib/db/types";
import { config } from "@/lib/config";
import { T } from "@/lib/db/tables";
import { supabase } from "@/lib/supabase/server";
import type { SchoolState, OutMessage } from "@/lib/bot/school/flow";
import { sendListMessage, sendReplyButtons } from "@/lib/whatsapp/interactive";
import {
  replyToLead,
  sendWhatsAppDocument,
  sendWhatsAppLocation,
  sendWhatsAppText,
  type SendTextResult,
} from "@/lib/whatsapp/client";

function mediaUrl(path: string) {
  if (/^https?:\/\//i.test(path)) return path;
  return `${config.appUrl.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}

export function acceptedSend(result: SendTextResult) {
  return result.ok || result.error === "missing_credentials";
}

export async function deliverSchoolMessage(lead: Lead, message: OutMessage): Promise<SendTextResult> {
  if (message.kind === "text") return replyToLead(lead, message.body);

  if (message.kind === "buttons") {
    const sent = await sendReplyButtons(lead, message.body, message.buttons);
    if (acceptedSend(sent)) return sent;
    const fallback = `${message.body}\n\n${message.buttons.map((button, i) => `${i + 1}. ${button.title}`).join("\n")}`;
    return replyToLead(lead, fallback);
  }

  if (message.kind === "list") {
    const sent = await sendListMessage(lead, {
      bodyText: message.body,
      buttonLabel: message.button,
      sectionTitle: message.section,
      rows: message.rows,
    });
    if (acceptedSend(sent)) return sent;
    const fallback = `${message.body}\n\n${message.rows.map((row, i) => `${i + 1}. ${row.title}`).join("\n")}`;
    return replyToLead(lead, fallback);
  }

  if (message.kind === "document") {
    const link = mediaUrl(message.path);
    const sent = await sendWhatsAppDocument(
      lead.waId,
      { link, filename: message.filename, caption: message.caption },
      lead.id,
    );
    if (acceptedSend(sent)) return sent;
    return replyToLead(lead, `${message.caption}\n${link}`);
  }

  if (message.kind === "location") {
    const sent = await sendWhatsAppLocation(lead.waId, message, lead.id);
    if (acceptedSend(sent)) return sent;
    return replyToLead(lead, `${message.name}\n${message.address}\n${message.latitude}, ${message.longitude}`);
  }

  return { ok: false, error: "unknown_message" };
}

export async function alertCounselor(lead: Lead, state: SchoolState, reason: string) {
  const lines = [
    "Vidya Niketan admission alert",
    `Reason: ${reason}`,
    `Parent: ${state.parent_name}`,
    `Phone: ${lead.waId}`,
    `Child: ${state.child_name || "—"}`,
    `Class: ${state.class_key || "—"}`,
    `Area: ${state.area_text || state.area_key || "—"}`,
    `Seats shown: ${state.seats_left ?? "—"}`,
    `Bus: ${state.bus_route || "—"}`,
    `Visit: ${state.visit_slot || "—"}`,
    `Source: ${state.source_tag}`,
    `Status: ${state.crm_status}`,
  ];

  try {
    const { data } = await supabase
      .from(T.MessageLog)
      .select("direction, body")
      .eq("leadId", lead.id)
      .order("createdAt", { ascending: false })
      .limit(10);
    if (data?.length) {
      lines.push("Recent messages:");
      for (const row of [...data].reverse()) {
        const body = String((row as { body?: string }).body || "").replace(/\s+/g, " ").slice(0, 140);
        const direction = (row as { direction?: string }).direction === "inbound" ? "In" : "Out";
        if (body) lines.push(`${direction}: ${body}`);
      }
    }
  } catch (err) {
    console.error("[school] alert history failed", err);
  }

  const text = lines.join("\n").slice(0, 4000);
  const to = config.school.counselorWhatsApp.replace(/\D/g, "");
  if (!to) {
    console.log("[school] counselor alert (no SCHOOL_COUNSELOR_WHATSAPP)\n" + text);
    return;
  }
  await sendWhatsAppText(to, text, null);
}
