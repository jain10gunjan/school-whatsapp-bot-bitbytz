import type { Lead } from "@/lib/db/types";
import { mapDemoSlot, mapEnrollment, mapPayment } from "@/lib/db/types";
import { T } from "@/lib/db/tables";
import { supabase } from "@/lib/supabase/server";
import { config } from "@/lib/config";
import { t, formatSlotWhen } from "@/lib/i18n/messages";
import { replyToLead, type SendTextResult } from "@/lib/whatsapp/client";
import {
  sendPaymentButtons,
  sendPostBookingButtons,
  sendReplyButtons,
  sendDatePicker,
  sendTimeSlotPicker,
} from "@/lib/whatsapp/interactive";
import { setLeadState } from "@/lib/bot/leads";
import { holdSeatAndCreatePayment } from "@/lib/bot/slots";
import { ACTION, DEMO_TIME_SLOTS, parseBotAction } from "@/lib/bot/actions";
import {
  upcomingDateKeys,
  formatDateLong,
  findOrCreateSlotForChoice,
} from "@/lib/bot/booking-dates";

async function listLeadEnrollments(
  leadId: string,
  statuses: string[],
  opts: { withPayments?: boolean; take?: number } = {},
) {
  const select = opts.withPayments
    ? "*, slot:DemoSlot(*), payments:Payment(*)"
    : "*, slot:DemoSlot(*)";
  const { data } = await supabase
    .from(T.Enrollment)
    .select(select)
    .eq("leadId", leadId)
    .in("status", statuses)
    .order("createdAt", { ascending: false })
    .limit(opts.take ?? 5);

  return ((data || []) as unknown as Record<string, unknown>[]).map((r) => {
    const enrollment = mapEnrollment(r);
    const slot = mapDemoSlot(r.slot as Record<string, unknown>);
    const payments = Array.isArray(r.payments)
      ? (r.payments as Record<string, unknown>[])
          .map(mapPayment)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      : [];
    return { ...enrollment, slot, payments };
  });
}

function normalize(text: string) {
  return text.trim().toLowerCase();
}

/** Parse "Name\\nCity" or "Name - City". */
function parseNameAndCity(text: string): { name: string; city: string } | null {
  const raw = text.trim().replace(/^geo:/i, "");
  if (!raw) return null;

  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/^geo:/i, "").trim())
    .filter(Boolean);

  if (lines.length >= 2) {
    const name = lines[0].slice(0, 80);
    const city = lines.slice(1).join(", ").slice(0, 60);
    if (name.length >= 2 && city.length >= 2) return { name, city };
    return null;
  }

  const single = lines[0] || raw;
  const split = single.match(/^(.{2,80}?)\s*[-–—,]\s*(.{2,60})$/);
  if (split) {
    return { name: split[1].trim().slice(0, 80), city: split[2].trim().slice(0, 60) };
  }
  return null;
}

function isGreeting(text: string) {
  const n = normalize(text);
  return ["hi", "hello", "hey", "start", "hii", "hiii", "namaste"].includes(n);
}

function wantsFullMenu(text: string) {
  const action = parseBotAction(text);
  if (action.type === "cmd" && action.cmd === "menu") return true;
  const n = normalize(text);
  return ["menu", "restart", "reset"].includes(n);
}

async function withButtonFallback(
  lead: Lead,
  bodyText: string,
  sendInteractive: () => Promise<SendTextResult>,
): Promise<SendTextResult> {
  try {
    const result = await sendInteractive();
    if (result.ok) return result;
    console.warn("[bot] interactive failed, text fallback", result.error);
  } catch (err) {
    console.warn("[bot] interactive error, text fallback", err);
  }
  return replyToLead(lead, bodyText);
}

async function sendHeldPayment(lead: Lead, text: string, payUrl: string) {
  if (payUrl) {
    try {
      const result = await sendPaymentButtons(lead, text, payUrl);
      if (result.ok) return result;
      console.warn("[bot] payment CTA failed", result.error);
    } catch (err) {
      console.warn("[bot] payment CTA error", err);
    }
    return replyToLead(lead, `${text}\n\nLink: ${payUrl}`);
  }
  return replyToLead(lead, text);
}

function formatBookingLines(
  enrollments: {
    status: string;
    slot: { title: string; startsAt: Date; timezone: string };
  }[],
  locale: Lead["locale"],
) {
  return enrollments
    .map((enrollment, i) => {
      const when = formatSlotWhen(enrollment.slot.startsAt, locale, enrollment.slot.timezone);
      if (enrollment.status === "paid" || enrollment.status === "attended") {
        return `${i + 1}. ✅ ${enrollment.slot.title}\n   📅 ${when}`;
      }
      return `${i + 1}. ⏳ ${enrollment.slot.title}\n   📅 ${when}\n   💳 Payment pending — reply *pay*`;
    })
    .join("\n\n");
}

/** Welcome + Yes / No interest buttons. */
async function startWelcome(lead: Lead) {
  const updated = await setLeadState(lead.id, "NEW", { locale: "en", botContext: { step: "welcome" } });
  const copy = t("en");
  const body = copy.welcome();
  return withButtonFallback(updated, `${body}\n\nReply *Yes* or *No*.`, () =>
    sendReplyButtons(updated, body, [
      { id: ACTION.interestYes(), title: "Yes" },
      { id: ACTION.interestNo(), title: "No" },
    ]),
  );
}

async function askNameCity(lead: Lead) {
  const updated = await setLeadState(lead.id, "AWAITING_NAME", {
    locale: "en",
    botContext: { step: "ask_name_city" },
  });
  return replyToLead(updated, t("en").askNameCity);
}

async function presentDates(lead: Lead) {
  const copy = t(lead.locale);
  const keys = upcomingDateKeys();
  await setLeadState(lead.id, "SHOWING_SLOTS", {
    botContext: { step: "ask_date", dateKeys: keys },
  });
  const body = copy.askDate;
  return withButtonFallback(
    lead,
    `${body}\n\n${keys.map((k, i) => `${i + 1}. ${formatDateLong(k)}`).join("\n")}\n\nReply with a number.`,
    () => sendDatePicker(lead, body, keys),
  );
}

async function presentTimeSlots(lead: Lead, dateKey: string) {
  const copy = t(lead.locale);
  const dateLabel = formatDateLong(dateKey);
  await setLeadState(lead.id, "AWAITING_SLOT", {
    botContext: { step: "ask_slot", dateKey },
  });
  const body = copy.askSlot(dateLabel);
  const slots = DEMO_TIME_SLOTS.map((s) => ({ hhmm: s.hhmm, label: s.label }));
  return withButtonFallback(
    lead,
    `${body}\n\n${slots.map((s, i) => `${i + 1}. ${s.label}`).join("\n")}\n\nReply with a number.`,
    () => sendTimeSlotPicker(lead, body, slots),
  );
}

async function bookDateAndTime(lead: Lead, dateKey: string, hhmm: string): Promise<SendTextResult> {
  try {
    const slot = await findOrCreateSlotForChoice(dateKey, hhmm);
    const result = await holdSeatAndCreatePayment(lead, slot.id);
    return sendHeldPayment(lead, result.text, result.payment.paymentLinkUrl || "");
  } catch (err) {
    return mapHoldError(lead, err);
  }
}

async function sendStatus(lead: Lead) {
  const copy = t(lead.locale);
  const enrollments = await listLeadEnrollments(
    lead.id,
    ["held", "pending_payment", "paid", "attended"],
    { withPayments: true, take: 5 },
  );
  if (!enrollments.length) {
    return withButtonFallback(lead, copy.statusNone, () =>
      sendReplyButtons(lead, copy.statusNone, [
        { id: ACTION.cmd("menu"), title: "Start" },
      ]),
    );
  }

  const bookings = formatBookingLines(enrollments, lead.locale);
  const body = copy.alreadyBooked(bookings);
  return withButtonFallback(lead, body, () => sendPostBookingButtons(lead, body, true));
}

async function greetOrRebook(lead: Lead) {
  const enrollments = await listLeadEnrollments(
    lead.id,
    ["paid", "attended", "held", "pending_payment"],
    { take: 5 },
  );

  if (!enrollments.length) {
    return startWelcome(lead);
  }

  const copy = t(lead.locale);
  const bookings = formatBookingLines(enrollments, lead.locale);
  const body = `${copy.alreadyBooked(bookings)}\n\n➕ Want to book another? Tap below or send *Hi*.`;
  return withButtonFallback(lead, body, () => sendPostBookingButtons(lead, body, true));
}

export async function handleInboundText(lead: Lead, text: string): Promise<SendTextResult> {
  const action = parseBotAction(text);
  const n = normalize(action.type === "text" ? action.text : text);
  const copy = t(lead.locale);

  console.log("[bot] state=", lead.botState, "raw=", text, "action=", action);

  // Interest Yes / No
  if (action.type === "interest") {
    if (action.value === "no") {
      await setLeadState(lead.id, "CLOSED", { botContext: { step: "declined" } });
      return replyToLead(lead, copy.declined);
    }
    return askNameCity(lead);
  }

  // Date list reply
  if (action.type === "date") {
    return presentTimeSlots(lead, action.dateKey);
  }

  // Time slot reply
  if (action.type === "timeslot") {
    const ctx = (lead.botContext || {}) as { dateKey?: string };
    if (!ctx.dateKey) {
      return presentDates(lead);
    }
    return bookDateAndTime(lead, ctx.dateKey, action.hhmm);
  }

  // Direct slot id (legacy)
  if (action.type === "slot") {
    try {
      const result = await holdSeatAndCreatePayment(lead, action.slotId);
      return sendHeldPayment(lead, result.text, result.payment.paymentLinkUrl || "");
    } catch (err) {
      return mapHoldError(lead, err);
    }
  }

  // Calendar / page leftovers → restart date picker
  if (action.type === "cal" || action.type === "page") {
    return presentDates(lead);
  }

  if (action.type === "lang") {
    return startWelcome(lead);
  }

  if (action.type === "cmd") {
    if (action.cmd === "help") return replyToLead(lead, copy.help);
    if (action.cmd === "status") return sendStatus(lead);
    if (action.cmd === "slots" || action.cmd === "book_another") {
      if (lead.name && lead.city) return presentDates(lead);
      return askNameCity(lead);
    }
    if (action.cmd === "menu") return startWelcome(lead);
    if (action.cmd === "pay") {
      const pending = await listLeadEnrollments(lead.id, ["held", "pending_payment"], {
        withPayments: true,
        take: 1,
      });
      const link = pending[0]?.payments[0]?.paymentLinkUrl;
      if (link) return sendHeldPayment(lead, copy.paymentPending(), link);
      return startWelcome(lead);
    }
  }

  // Plain-text Yes / No while on welcome
  if (["yes", "y", "yeah", "yep", "interested"].includes(n)) {
    return askNameCity(lead);
  }
  if (["no", "n", "nope", "not interested"].includes(n)) {
    await setLeadState(lead.id, "CLOSED", { botContext: { step: "declined" } });
    return replyToLead(lead, copy.declined);
  }

  if (["help", "?"].includes(n)) return replyToLead(lead, copy.help);
  if (["status"].includes(n)) return sendStatus(lead);
  if (["referral", "refer", "share"].includes(n)) {
    const url = `${config.appUrl}/r/${lead.referralCode}`;
    return replyToLead(lead, copy.referralShare(lead.referralCode, url));
  }
  // Greeting / restart → welcome (or existing bookings + book another)
  if (wantsFullMenu(text) || isGreeting(text)) {
    return greetOrRebook(lead);
  }
  if (lead.botState === "NEW") {
    const step = (lead.botContext as { step?: string } | null)?.step;
    if (step === "welcome") {
      return replyToLead(lead, copy.unexpectedInput);
    }
    return greetOrRebook(lead);
  }

  switch (lead.botState) {
    case "AWAITING_LANGUAGE":
      return askNameCity(lead);

    case "AWAITING_NAME":
    case "AWAITING_CITY": {
      const parsed = parseNameAndCity(text);
      if (!parsed) {
        return replyToLead(lead, copy.askNameCityRetry);
      }
      const refreshed = await setLeadState(lead.id, "SHOWING_SLOTS", {
        locale: "en",
        name: parsed.name,
        city: parsed.city,
        botContext: { step: "ask_date" },
      });
      return presentDates(refreshed);
    }

    case "SHOWING_SLOTS": {
      const ctx = (lead.botContext || {}) as { dateKeys?: string[] };
      const keys = ctx.dateKeys?.length ? ctx.dateKeys : upcomingDateKeys();
      const idx = Number.parseInt(text.trim(), 10) - 1;
      if (!Number.isNaN(idx) && idx >= 0 && idx < keys.length) {
        return presentTimeSlots(lead, keys[idx]);
      }
      await replyToLead(lead, copy.unexpectedInput);
      return presentDates(lead);
    }

    case "AWAITING_SLOT": {
      const ctx = (lead.botContext || {}) as { dateKey?: string };
      if (!ctx.dateKey) return presentDates(lead);
      const idx = Number.parseInt(text.trim(), 10) - 1;
      if (!Number.isNaN(idx) && idx >= 0 && idx < DEMO_TIME_SLOTS.length) {
        return bookDateAndTime(lead, ctx.dateKey, DEMO_TIME_SLOTS[idx].hhmm);
      }
      return presentTimeSlots(lead, ctx.dateKey);
    }

    case "SEAT_HELD":
    case "AWAITING_PAYMENT": {
      const pending = await listLeadEnrollments(lead.id, ["held", "pending_payment"], {
        withPayments: true,
        take: 1,
      });
      const link = pending[0]?.payments[0]?.paymentLinkUrl;
      if (link) return sendHeldPayment(lead, copy.paymentPending(), link);
      return startWelcome(lead);
    }

    case "CLOSED":
      return startWelcome(lead);

    case "PAID":
    case "REMINDER_SENT":
    case "ATTENDED":
    case "NO_SHOW":
      return greetOrRebook(lead);

    default:
      return startWelcome(lead);
  }
}

async function mapHoldError(lead: Lead, err: unknown): Promise<SendTextResult> {
  const code = err instanceof Error ? err.message : "ERROR";
  console.error("[bot] hold seat failed", code, err);
  if (code === "ALREADY_BOOKED_SLOT") {
    const body = "ℹ️ You already booked this slot. Send *Hi* to pick another.";
    return withButtonFallback(lead, body, () =>
      sendReplyButtons(lead, body, [
        { id: ACTION.cmd("menu"), title: "Book again" },
        { id: ACTION.cmd("status"), title: "My bookings" },
      ]),
    );
  }
  if (code === "SLOT_FULL" || code === "SLOT_UNAVAILABLE" || code === "SLOT_STARTED" || code === "INVALID_TIMESLOT") {
    const ctx = (lead.botContext || {}) as { dateKey?: string };
    if (ctx.dateKey) return presentTimeSlots(lead, ctx.dateKey);
    return presentDates(lead);
  }
  if (code === "RAZORPAY_KEYS_MISSING" || code.startsWith("RAZORPAY_")) {
    return replyToLead(
      lead,
      "⚠️ Payments are temporarily unavailable.\n🔄 Please try again shortly.",
    );
  }
  return replyToLead(lead, "⚠️ Booking hit a snag.\nSend *Hi* to start again.");
}
