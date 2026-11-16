/**
 * Stable WhatsApp interactive action IDs.
 *
 * Conventions:
 * - interest:yes | interest:no
 * - date:YYYY-MM-DD
 * - timeslot:HHMM   (e.g. timeslot:1000 → 10:00 AM)
 * - slot:<demoSlotId>  (legacy / direct book)
 * - cmd:<status|slots|menu|help|pay|book_another>
 */

export type BotAction =
  | { type: "interest"; value: "yes" | "no" }
  | { type: "date"; dateKey: string }
  | { type: "timeslot"; hhmm: string; label: string }
  | { type: "slot"; slotId: string }
  | {
      type: "cmd";
      cmd: "status" | "slots" | "menu" | "help" | "pay" | "book_another";
    }
  | { type: "lang"; locale: "en" | "hi" }
  | { type: "cal"; view: "week" | "day" | "month"; dateKey: string }
  | { type: "page"; resource: "slots"; offset: number }
  | { type: "text"; text: string };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HHMM_RE = /^\d{4}$/;
const CMDS = ["status", "slots", "menu", "help", "pay", "book_another"] as const;

/** Fixed demo times (IST) matching the booking flow. */
export const DEMO_TIME_SLOTS = [
  { hhmm: "1000", hour: 10, minute: 0, label: "10:00 AM" },
  { hhmm: "1200", hour: 12, minute: 0, label: "12:00 PM" },
  { hhmm: "1600", hour: 16, minute: 0, label: "4:00 PM" },
  { hhmm: "1800", hour: 18, minute: 0, label: "6:00 PM" },
] as const;

export const ACTION = {
  interestYes: () => "interest:yes",
  interestNo: () => "interest:no",
  date: (dateKey: string) => `date:${dateKey}`,
  timeslot: (hhmm: string) => `timeslot:${hhmm}`,
  slot: (slotId: string) => `slot:${slotId}`,
  cmd: (cmd: (typeof CMDS)[number]) => `cmd:${cmd}`,
  lang: (locale: "en" | "hi") => `lang:${locale}`,
  pageSlots: (offset: number) => `page:slots:${offset}`,
  calWeek: (dateKey: string) => `cal:week:${dateKey}`,
  calDay: (dateKey: string) => `cal:day:${dateKey}`,
  calMonth: (dateKey: string) => `cal:month:${dateKey}`,
} as const;

export function parseBotAction(raw: string): BotAction {
  const value = raw.trim();
  if (!value) return { type: "text", text: "" };

  if (value === "interest:yes" || value === "interest_yes") {
    return { type: "interest", value: "yes" };
  }
  if (value === "interest:no" || value === "interest_no") {
    return { type: "interest", value: "no" };
  }

  if (value.startsWith("date:")) {
    const dateKey = value.slice(5);
    if (DATE_RE.test(dateKey)) return { type: "date", dateKey };
  }

  if (value.startsWith("timeslot:")) {
    const hhmm = value.slice(9);
    if (HHMM_RE.test(hhmm)) {
      const found = DEMO_TIME_SLOTS.find((s) => s.hhmm === hhmm);
      return { type: "timeslot", hhmm, label: found?.label || hhmm };
    }
  }

  // legacy slot_1000 style from the flow JSON
  if (value.startsWith("slot_") && HHMM_RE.test(value.slice(5))) {
    const hhmm = value.slice(5);
    const found = DEMO_TIME_SLOTS.find((s) => s.hhmm === hhmm);
    return { type: "timeslot", hhmm, label: found?.label || hhmm };
  }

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
