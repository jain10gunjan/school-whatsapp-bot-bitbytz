/**
 * Normalize inbound WhatsApp messages into a single actionable string.
 * Prefer interactive IDs (lang:en, slot:xxx, cmd:status) over display titles.
 */

export type InboundMessage = {
  id?: string;
  from?: string;
  type?: string;
  text?: { body?: string };
  button?: { text?: string; payload?: string };
  interactive?: {
    type?: string;
    button_reply?: { id?: string; title?: string };
    list_reply?: { id?: string; title?: string; description?: string };
  };
  location?: {
    latitude?: number;
    longitude?: number;
    name?: string;
    address?: string;
  };
  referral?: { ctwa_clid?: string; source_url?: string };
};

export function extractInboundAction(message: InboundMessage): string {
  if (message.type === "interactive") {
    const id =
      message.interactive?.button_reply?.id ||
      message.interactive?.list_reply?.id ||
      "";
    if (id) return id;
    return (
      message.interactive?.button_reply?.title ||
      message.interactive?.list_reply?.title ||
      ""
    );
  }
  if (message.type === "button") {
    return message.button?.payload || message.button?.text || "";
  }
  if (message.type === "text") {
    return message.text?.body || "";
  }
  if (message.type === "location" && message.location) {
    const lat = message.location.latitude;
    const lng = message.location.longitude;
    const name = (message.location.name || "").trim();
    const address = (message.location.address || "").trim();
    const label = name || address || (lat != null && lng != null ? `${lat},${lng}` : "");
    // Prefix so the bot can detect a WhatsApp location pin
    return label ? `geo:${label}` : "";
  }
  return "";
}
