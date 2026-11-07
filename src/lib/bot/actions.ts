/**
 * Stable WhatsApp interactive action IDs.
 * Prefer these over button titles so copy/locale changes never break routing.
 *
 * Conventions:
 * - lang:<en|hi>
 * - slot:<demoSlotId>
 * - cmd:<status|slots|menu|help|pay|book_another|calendar>
 * - page:slots:<offset>
 * - cal:week:YYYY-MM-DD   → week view anchored on that Monday (or any day; normalized)
 * - cal:day:YYYY-MM-DD    → times for that local day
 * - cal:month:YYYY-MM-DD  → month days-with-slots (anchor any day in month)
 */

export type BotAction =
  | { type: "lang"; locale: "en" | "hi" }
  | { type: "slot"; slotId: string }
  | {
      type: "cmd";
      cmd: "status" | "slots" | "menu" | "help" | "pay" | "book_another" | "calendar";
    }
  | { type: "page"; resource: "slots"; offset: number }
  | { type: "cal"; view: "week" | "day" | "month"; dateKey: string }
  | { type: "text"; text: string };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CMDS = ["status", "slots", "menu", "help", "pay", "book_another", "calendar"] as const;

export const ACTION = {
  lang: (locale: "en" | "hi") => `lang:${locale}`,
  slot: (slotId: string) => `slot:${slotId}`,
  cmd: (cmd: (typeof CMDS)[number]) => `cmd:${cmd}`,
  pageSlots: (offset: number) => `page:slots:${offset}`,
  calWeek: (dateKey: string) => `cal:week:${dateKey}`,
  calDay: (dateKey: string) => `cal:day:${dateKey}`,
  calMonth: (dateKey: string) => `cal:month:${dateKey}`,
} as const;

export function parseBotAction(raw: string): BotAction {
  const value = raw.trim();
  if (!value) return { type: "text", text: "" };

  if (value.startsWith("lang:")) {
    const locale = value.slice(5);
    if (locale === "en" || locale === "hi") return { type: "lang", locale };
  }

  if (value.startsWith("slot:")) {
    const slotId = value.slice(5).trim();
    if (slotId) return { type: "slot", slotId };
  }

  if (value.startsWith("cmd:")) {
    const cmd = value.slice(4);
    if ((CMDS as readonly string[]).includes(cmd)) {
      return { type: "cmd", cmd: cmd as (typeof CMDS)[number] };
    }
  }

  if (value.startsWith("page:slots:")) {
    const offset = Number.parseInt(value.slice("page:slots:".length), 10);
    if (Number.isFinite(offset) && offset >= 0) {
      return { type: "page", resource: "slots", offset };
    }
  }

  if (value.startsWith("cal:week:") || value.startsWith("cal:day:") || value.startsWith("cal:month:")) {
    const view = value.startsWith("cal:week:")
      ? "week"
      : value.startsWith("cal:day:")
        ? "day"
        : "month";
    const dateKey = value.slice(view === "week" ? 9 : view === "day" ? 8 : 10);
    if (DATE_RE.test(dateKey)) return { type: "cal", view, dateKey };
  }

  return { type: "text", text: value };
}

/** Truncate for WhatsApp button/list title limits. */
export function waTitle(text: string, max = 20): string {
  const t = text.trim().replace(/\s+/g, " ");
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}

export function waDesc(text: string, max = 72): string {
  const t = text.trim().replace(/\s+/g, " ");
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}
