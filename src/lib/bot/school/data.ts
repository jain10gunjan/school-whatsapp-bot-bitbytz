/** Vidya Niketan admission flow — placeholders, sheets, and message copy. */

export type Lang = "hinglish" | "en";

export type SeatRow = {
  class_key: string;
  hinglish: string;
  en: string;
  total_seats: number;
  filled_seats: number;
  seats_left: number;
  waitlist_open: boolean;
};

export const SCHOOL = {
  name: "Vidya Niketan School",
  short_name: "Vidya Niketan",
  area: "Vijay Nagar",
  city: "Indore",
  address: "Vidya Niketan School, Vijay Nagar, Indore, Madhya Pradesh",
  latitude: 22.7533,
  longitude: 75.8936,
  board: "CBSE",
  classes: "Nursery to Class 8",
  session: "2027-28",
  counselor: "Neha",
  callback_window: "shaam 5 se 6 baje",
  brochure: {
    filename: "Brochure_Fee_2027-28.pdf",
    path: "/school/Brochure_Fee_2027-28.pdf",
    caption: {
      hinglish: "Brochure aur fee structure 2027-28",
      en: "Brochure and fee structure 2027-28",
    },
  },
  hero: {
    path: "/school/admissions-2027-28.png",
    note: "Campus image for the admission_outreach_v1 template header",
  },
} as const;

export const DEFAULT_SEATS: SeatRow[] = [
  {
    class_key: "nursery_kg",
    hinglish: "Nursery / KG",
    en: "Nursery / KG",
    total_seats: 40,
    filled_seats: 28,
    seats_left: 12,
    waitlist_open: true,
  },
  {
    class_key: "class_1_5",
    hinglish: "Class 1 se 5",
    en: "Class 1 to 5",
    total_seats: 30,
    filled_seats: 22,
    seats_left: 8,
    waitlist_open: true,
  },
  {
    class_key: "class_6_8",
    hinglish: "Class 6 se 8",
    en: "Class 6 to 8",
    total_seats: 20,
    filled_seats: 15,
    seats_left: 5,
    waitlist_open: true,
  },
];

export const BUS_ROUTES: Record<string, string> = {
  vijay_nagar: "Route 4",
  scheme_78: "Route 4",
  bhawarkuan: "Route 2",
  palasia: "Route 2",
  rau: "Route 7",
  bypass_road: "Route 7",
  annapurna: "Route 5",
};

export type Choice = { id: string; title: string; description?: string };

export const CLASS_ROWS: Record<Lang, Choice[]> = {
  hinglish: [
    { id: "nursery_kg", title: "Nursery / KG", description: "Pre-primary" },
    { id: "class_1_5", title: "Class 1 se 5", description: "Primary" },
    { id: "class_6_8", title: "Class 6 se 8", description: "Middle" },
  ],
  en: [
    { id: "nursery_kg", title: "Nursery / KG", description: "Pre-primary" },
    { id: "class_1_5", title: "Class 1 to 5", description: "Primary" },
    { id: "class_6_8", title: "Class 6 to 8", description: "Middle" },
  ],
};

export const AREA_ROWS: Record<Lang, Choice[]> = {
  hinglish: [
    { id: "vijay_nagar", title: "Vijay Nagar" },
    { id: "scheme_78", title: "Scheme 78" },
    { id: "bhawarkuan", title: "Bhawarkuan" },
    { id: "palasia", title: "Palasia" },
    { id: "rau", title: "Rau" },
    { id: "bypass_road", title: "Bypass Road" },
    { id: "annapurna", title: "Annapurna" },
    { id: "other_area", title: "Doosra area" },
  ],
  en: [
    { id: "vijay_nagar", title: "Vijay Nagar" },
    { id: "scheme_78", title: "Scheme 78" },
    { id: "bhawarkuan", title: "Bhawarkuan" },
    { id: "palasia", title: "Palasia" },
    { id: "rau", title: "Rau" },
    { id: "bypass_road", title: "Bypass Road" },
    { id: "annapurna", title: "Annapurna" },
    { id: "other_area", title: "Other area" },
  ],
};

const HI_DAY: Record<string, string> = {
  Mon: "Somvar",
  Tue: "Mangalvar",
  Wed: "Budhvar",
  Thu: "Guruvar",
  Fri: "Shukravar",
  Sat: "Shanivar",
  Sun: "Ravivar",
};

const EN_DAY: Record<string, string> = {
  Mon: "Mon",
  Tue: "Tue",
  Wed: "Wed",
  Thu: "Thu",
  Fri: "Fri",
  Sat: "Sat",
  Sun: "Sun",
};

const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Mon 11:00, Tue 16:00, Sat 10:30 — campus visit pattern. */
const VISIT_PATTERN = [
  { weekday: "Mon", hour: 11, minute: 0 },
  { weekday: "Tue", hour: 16, minute: 0 },
  { weekday: "Sat", hour: 10, minute: 30 },
] as const;

export const VISIT_CAPACITY = 8;

const bookedSlots = new Map<string, number>();

export function resetVisitBookings() {
  bookedSlots.clear();
}

export function bookedCount(slotId: string) {
  return bookedSlots.get(slotId) || 0;
}

export function reserveSlot(slotId: string) {
  bookedSlots.set(slotId, bookedCount(slotId) + 1);
}

export function releaseSlot(slotId: string) {
  const next = bookedCount(slotId) - 1;
  if (next <= 0) bookedSlots.delete(slotId);
  else bookedSlots.set(slotId, next);
}

export type VisitSlot = {
  id: string;
  at: string;
  title: Record<Lang, string>;
};

export type KolkataParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  weekday: string;
};

export function kolkataParts(date: Date): KolkataParts {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || "";
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    hour: Number(get("hour")),
    minute: Number(get("minute")),
    weekday: get("weekday"),
  };
}

/** Wall-clock time in Asia/Kolkata (no DST). */
export function zonedDate(year: number, month: number, day: number, hour: number, minute: number) {
  return new Date(Date.UTC(year, month - 1, day, hour, minute) - (5 * 60 + 30) * 60 * 1000);
}

export function isOfficeOpen(now: Date) {
  const p = kolkataParts(now);
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const mins = p.hour * 60 + p.minute;
  return days.includes(p.weekday) && mins >= 9 * 60 && mins < 17 * 60;
}

function timeLabel(hour: number, minute: number) {
  const ampm = hour >= 12 ? "PM" : "AM";
  const h12 = hour % 12 || 12;
  const mm = minute === 0 ? "" : `:${String(minute).padStart(2, "0")}`;
  return `${h12}${mm} ${ampm}`;
}

function clip(text: string, max: number) {
  return text.length <= max ? text : text.slice(0, max);
}

export function slotTitles(weekday: string, day: number, month: number, hour: number, minute: number) {
  const mon = MONTH[month - 1];
  const clock = timeLabel(hour, minute);
  const en = clip(`${EN_DAY[weekday] || weekday} ${day} ${mon}, ${clock}`, 24);
  let hinglish = `${HI_DAY[weekday] || weekday} ${day} ${mon}, ${clock}`;
  if (hinglish.length > 24) hinglish = `${HI_DAY[weekday] || weekday} ${day} ${mon} ${clock}`;
  return { hinglish: clip(hinglish, 24), en };
}

export function upcomingVisitSlots(now: Date, limit = 3): VisitSlot[] {
  const slots: VisitSlot[] = [];
  const start = kolkataParts(now);
  for (let add = 0; add < 21 && slots.length < limit; add++) {
    const dayDate = zonedDate(start.year, start.month, start.day + add, 12, 0);
    const day = kolkataParts(dayDate);
    for (const pattern of VISIT_PATTERN) {
      if (pattern.weekday !== day.weekday) continue;
      const at = zonedDate(day.year, day.month, day.day, pattern.hour, pattern.minute);
      if (at.getTime() <= now.getTime() + 30 * 60 * 1000) continue;
      const id = `slot_${day.year}_${String(day.month).padStart(2, "0")}_${String(day.day).padStart(2, "0")}_${String(pattern.hour).padStart(2, "0")}${String(pattern.minute).padStart(2, "0")}`;
      if (bookedCount(id) >= VISIT_CAPACITY) continue;
      slots.push({
        id,
        at: at.toISOString(),
        title: slotTitles(day.weekday, day.day, day.month, pattern.hour, pattern.minute),
      });
      if (slots.length >= limit) break;
    }
  }
  return slots;
}

export function enquiryFormUrl() {
  return process.env.SCHOOL_ENQUIRY_FORM_URL || "https://school.example/enquiry";
}

export function parentNameFromProfile(profileName?: string | null) {
  const first = (profileName || "").trim().split(/\s+/)[0] || "";
  if (/^[\p{L}][\p{L}.]{1,39}$/u.test(first)) return first;
  return "Sir/Madam";
}

export function classLabel(classKey: string | undefined, lang: Lang, seats: SeatRow[] = DEFAULT_SEATS) {
  const row = seats.find((s) => s.class_key === classKey);
  if (!row) return classKey || "";
  return lang === "en" ? row.en : row.hinglish;
}

export function areaLabel(areaKey: string | undefined, lang: Lang) {
  const row = AREA_ROWS[lang].find((r) => r.id === areaKey);
  return row?.title || "";
}

export function fill(template: string, vars: Record<string, string>) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? "");
}

const STOP = ["stop", "unsubscribe", "band karo", "band kar do", "mat bhejo", "no more messages"];
const AGENT = ["agent", "counselor", "counsellor", "human", "call me", "baat karni hai", "call karo"];
const MENU = ["menu", "restart", "start", "shuru"];

export function normalizeText(text: string) {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

function hits(text: string, keys: string[]) {
  return keys.some((key) => {
    if (text === key) return true;
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|\\s)${escaped}(\\s|$)`).test(text);
  });
}

export function isStopText(text: string) {
  return hits(normalizeText(text), STOP);
}

export function isAgentText(text: string) {
  return hits(normalizeText(text), AGENT);
}

export function isMenuText(text: string) {
  return hits(normalizeText(text), MENU);
}

export function validChildName(input: string) {
  const value = input.trim().replace(/\s+/g, " ");
  if (value.length < 2 || value.length > 40) return null;
  if (!/^[\p{L}.]+(?: [\p{L}.]+)*$/u.test(value)) return null;
  return value;
}

export function validAreaText(input: string) {
  const value = input.trim().replace(/\s+/g, " ");
  if (value.length < 2 || value.length > 60) return null;
  return value;
}

export function matchChoice(text: string, choices: Choice[]) {
  const n = normalizeText(text);
  const found = choices.find((c) => normalizeText(c.id) === n || normalizeText(c.title) === n);
  if (found) return found.id;
  if (/^\d+$/.test(n)) {
    const idx = Number(n);
    if (idx >= 1 && idx <= choices.length) return choices[idx - 1].id;
  }
  return null;
}

export const MEDIA_TYPES = new Set(["image", "audio", "video", "sticker", "document"]);

export function istAt(anchor: Date, hour: number, minute: number, dayOffset = 0) {
  const p = kolkataParts(anchor);
  const base = zonedDate(p.year, p.month, p.day, hour, minute);
  return new Date(base.getTime() + dayOffset * 24 * 60 * 60 * 1000);
}
