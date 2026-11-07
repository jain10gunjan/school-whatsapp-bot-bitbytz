import type { Lead, Locale } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { config } from "@/lib/config";
import { t, formatSlotWhen } from "@/lib/i18n/messages";
import { replyToLead, type SendTextResult } from "@/lib/whatsapp/client";
import {
  sendLanguageButtons,
  sendPaymentButtons,
  sendPostBookingButtons,
  sendSlotPicker,
  sendReplyButtons,
  sendWeekCalendar,
  sendMonthCalendar,
} from "@/lib/whatsapp/interactive";
import { setLeadState } from "@/lib/bot/leads";
import { ensureOpenSlots, formatSlotList, holdSeatAndCreatePayment, listOpenSlots } from "@/lib/bot/slots";
import { ACTION, parseBotAction } from "@/lib/bot/actions";
import {
  dayBoundsIst,
  formatDayLabel,
  startOfWeekKey,
  toDateKey,
  SLOT_TZ,
} from "@/lib/bot/calendar";

function normalize(text: string) {
  return text.trim().toLowerCase();
}

function detectLocaleChoice(text: string): Locale | null {
  const action = parseBotAction(text);
  if (action.type === "lang") return action.locale;

  const n = normalize(text);
  if (n === "1" || n === "en" || n === "english" || n.startsWith("english")) return "en";
  if (n === "2" || n === "hindi" || n.includes("हिंदी") || n.includes("हिन्दी") || n.startsWith("hindi")) {
    return "hi";
  }
  return null;
}

function isGreeting(text: string) {
  const n = normalize(text);
  return ["hi", "hello", "hey", "start", "hii", "hiii", "namaste", "नमस्ते", "हेलो"].includes(n);
}

function wantsFullMenu(text: string) {
  const action = parseBotAction(text);
  if (action.type === "cmd" && action.cmd === "menu") return true;
  const n = normalize(text);
  return ["menu", "restart", "reset", "शुरू"].includes(n);
}

function wantsAnotherBooking(text: string) {
  const action = parseBotAction(text);
  if (
    action.type === "cmd" &&
    (action.cmd === "slots" || action.cmd === "book_another" || action.cmd === "calendar")
  ) {
    return true;
  }
  const n = normalize(text);
  return [
    "book",
    "another",
    "new",
    "book another",
    "more",
    "again",
    "book more",
    "slots",
    "slot",
    "demo",
    "calendar",
    "cal",
    "नया",
    "फिर",
    "और",
    "बुक",
    "स्लॉट",
    "कैलेंडर",
  ].some((k) => n === k || n.includes(k));
}

async function getBookedSlotIds(leadId: string) {
  // Only hide seats the user already confirmed (or still holding).
  // Expired/cancelled must NOT block rebooking other times.
  const rows = await prisma.enrollment.findMany({
    where: {
      leadId,
      status: { in: ["paid", "attended", "held", "pending_payment"] },
    },
    select: { slotId: true },
  });
  return new Set(rows.map((r) => r.slotId));
}

async function listBookableSlots(lead: Lead) {
  const [open, booked] = await Promise.all([listOpenSlots(50), getBookedSlotIds(lead.id)]);
  let available = open.filter((s) => !booked.has(s.id));
  if (!available.length) {
    await ensureOpenSlots(true);
    const open2 = await listOpenSlots(50);
    available = open2.filter((s) => !booked.has(s.id));
  }
  return available;
}

function formatBookingLines(
  enrollments: {
    status: string;
    slot: { title: string; startsAt: Date; timezone: string; joinUrl: string | null };
    payments: { paymentLinkUrl: string | null }[];
  }[],
  locale: Lead["locale"],
) {
  return enrollments
    .map((enrollment, i) => {
      const when = formatSlotWhen(enrollment.slot.startsAt, locale, enrollment.slot.timezone);
      if (enrollment.status === "paid" || enrollment.status === "attended") {
        return `${i + 1}. ✅ ${enrollment.slot.title}\n   📅 ${when}`;
      }
      return `${i + 1}. ⏳ ${enrollment.slot.title}\n   📅 ${when}\n   ${locale === "hi" ? "भुगतान बाकी — *pay* भेजें" : "Payment pending — reply *pay*"}`;
    })
    .join("\n\n");
}

async function presentSlots(
  lead: Lead,
  slots: Awaited<ReturnType<typeof listBookableSlots>>,
  bodyPrefix?: string,
  offset = 0,
  opts: { timeOnly?: boolean; dayKey?: string } = {},
): Promise<SendTextResult> {
  await setLeadState(lead.id, "AWAITING_SLOT", {
    botContext: {
      slotIds: slots.map((s) => s.id),
      slotOffset: offset,
      dayKey: opts.dayKey || null,
      view: opts.dayKey ? "day" : "list",
    },
  });

  try {
    const { result } = await sendSlotPicker(lead, slots, {
      bodyPrefix,
      offset,
      timeOnly: opts.timeOnly,
    });
    if (result.ok) return result;
    console.warn("[bot] interactive slots failed, falling back to text", result.error);
  } catch (err) {
    console.warn("[bot] interactive slots error, text fallback", err);
  }

  const copy = t(lead.locale);
  const list = formatSlotList(slots.slice(offset, offset + 10), lead.locale);
  return replyToLead(
    lead,
    bodyPrefix ? `${bodyPrefix}\n\n${copy.showSlots(list)}` : copy.showSlots(list),
  );
}

async function bookingPrefix(lead: Lead): Promise<string | undefined> {
  const copy = t(lead.locale);
  const hasBooking = (await getBookedSlotIds(lead.id)).size > 0;
  if (!hasBooking) return undefined;
  const enrollments = await prisma.enrollment.findMany({
    where: {
      leadId: lead.id,
      status: { in: ["paid", "attended", "held", "pending_payment"] },
    },
    include: { slot: true, payments: { orderBy: { createdAt: "desc" }, take: 1 } },
    orderBy: { createdAt: "desc" },
    take: 5,
  });
  return `${copy.alreadyBooked(formatBookingLines(enrollments, lead.locale))}\n\n${
    lead.locale === "hi" ? "एक और डेमो बुक करें:" : "Book another demo:"
  }`;
}

async function presentCalendarWeek(lead: Lead, weekAnchorKey?: string, bodyPrefix?: string) {
  const slots = await listBookableSlots(lead);
  const copy = t(lead.locale);
  if (!slots.length) {
    await setLeadState(lead.id, "SHOWING_SLOTS");
    return replyToLead(lead, copy.noSlots);
  }

  const todayKey = toDateKey(new Date(), SLOT_TZ);
  const anchor = weekAnchorKey || todayKey;
  const weekStart = startOfWeekKey(anchor);

  await setLeadState(lead.id, "SHOWING_SLOTS", {
    botContext: { view: "week", weekStart },
  });

  const prefix = bodyPrefix ?? (await bookingPrefix(lead));
  try {
    const result = await sendWeekCalendar(lead, slots, {
      weekStartKey: weekStart,
      bodyPrefix: prefix,
    });
    if (result.ok) return result;
    console.warn("[bot] week calendar failed", result.error);
  } catch (err) {
    console.warn("[bot] week calendar error", err);
  }

  // Fallback: flat list
  return presentSlots(lead, slots, prefix);
}

async function presentCalendarMonth(lead: Lead, anchorKey: string) {
  const slots = await listBookableSlots(lead);
  const copy = t(lead.locale);
  if (!slots.length) return replyToLead(lead, copy.noSlots);

  await setLeadState(lead.id, "SHOWING_SLOTS", {
    botContext: { view: "month", monthAnchor: anchorKey },
  });

  const prefix = await bookingPrefix(lead);
  try {
    const result = await sendMonthCalendar(lead, slots, anchorKey, prefix);
    if (result.ok) return result;
  } catch (err) {
    console.warn("[bot] month calendar error", err);
  }
  return presentCalendarWeek(lead, anchorKey, prefix);
}

async function presentCalendarDay(lead: Lead, dateKey: string, offset = 0) {
  const slots = await listBookableSlots(lead);
  const bounds = dayBoundsIst(dateKey);
  if (!bounds) return presentCalendarWeek(lead);

  const daySlots = slots.filter((s) => {
    const key = toDateKey(s.startsAt, s.timezone || SLOT_TZ);
    return key === dateKey;
  });

  if (!daySlots.length) {
    const msg =
      lead.locale === "hi"
        ? `${formatDayLabel(dateKey, lead.locale)} पर कोई खुली सीट नहीं। दूसरा दिन चुनें।`
        : `No open seats on ${formatDayLabel(dateKey, lead.locale)}. Pick another day.`;
    return presentCalendarWeek(lead, dateKey, msg);
  }

  const prefix =
    lead.locale === "hi"
      ? `📅 *${formatDayLabel(dateKey, lead.locale)}*\nसमय चुनें:`
      : `📅 *${formatDayLabel(dateKey, lead.locale)}*\nPick a time:`;

  // Single WhatsApp send (no follow-up nav message — that doubled latency on every day tap)
  return presentSlots(lead, daySlots, prefix, offset, {
    timeOnly: true,
    dayKey: dateKey,
  });
}

/** Entry: open clickable week calendar (slots managed in admin). */
async function sendSlots(lead: Lead, _offset = 0) {
  const copy = t(lead.locale);
  const slots = await listBookableSlots(lead);
  if (!slots.length) {
    const enrollments = await prisma.enrollment.findMany({
      where: {
        leadId: lead.id,
        status: { in: ["paid", "attended", "held", "pending_payment"] },
      },
      include: { slot: true, payments: { orderBy: { createdAt: "desc" }, take: 1 } },
      orderBy: { createdAt: "desc" },
      take: 5,
    });
    if (enrollments.length) {
      const body = `${copy.alreadyBooked(formatBookingLines(enrollments, lead.locale))}\n\n${copy.noMoreSlots}`;
      return withButtonFallback(lead, body, () => sendPostBookingButtons(lead, body, false));
    }
    await setLeadState(lead.id, "SHOWING_SLOTS");
    return replyToLead(lead, copy.noSlots);
  }

  return presentCalendarWeek(lead);
}

async function sendStatus(lead: Lead) {
  const copy = t(lead.locale);
  const enrollments = await prisma.enrollment.findMany({
    where: {
      leadId: lead.id,
      status: { in: ["held", "pending_payment", "paid", "attended"] },
    },
    include: { slot: true, payments: { orderBy: { createdAt: "desc" }, take: 1 } },
    orderBy: { createdAt: "desc" },
    take: 5,
  });
  if (!enrollments.length) {
    return withButtonFallback(lead, copy.statusNone, () =>
      sendReplyButtons(lead, copy.statusNone, [
        { id: ACTION.cmd("slots"), title: lead.locale === "hi" ? "स्लॉट देखें" : "View slots" },
        { id: ACTION.cmd("menu"), title: lead.locale === "hi" ? "मेनू" : "Menu" },
      ]),
    );
  }

  const bookings = formatBookingLines(enrollments, lead.locale);
  const more = await listBookableSlots(lead);
  const body = more.length
    ? `${copy.alreadyBooked(bookings)}\n\n${
        lead.locale === "hi" ? "एक और बुक करना चाहते हैं?" : "Want to book another?"
      }`
    : `${copy.alreadyBooked(bookings)}\n\n${copy.noMoreSlots}`;

  return withButtonFallback(lead, body, () => sendPostBookingButtons(lead, body, more.length > 0));
}

async function startOnboarding(lead: Lead) {
  await setLeadState(lead.id, "AWAITING_LANGUAGE");
  const body = t(lead.locale).welcome();
  try {
    const result = await sendLanguageButtons(lead, body);
    if (result.ok) return result;
    console.warn("[bot] language buttons failed", result.error);
  } catch (err) {
    console.warn("[bot] language buttons error", err);
  }
  return replyToLead(
    lead,
    `${body}\n\n1. English\n2. हिंदी`,
  );
}

/** Interactive first; always land a text message if buttons/list fail. */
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

async function greetOrRebook(lead: Lead) {
  const copy = t(lead.locale);
  const enrollments = await prisma.enrollment.findMany({
    where: {
      leadId: lead.id,
      status: { in: ["paid", "attended", "held", "pending_payment"] },
    },
    include: { slot: true, payments: { orderBy: { createdAt: "desc" }, take: 1 } },
    orderBy: { createdAt: "desc" },
    take: 5,
  });

  if (!enrollments.length) {
    return startOnboarding(lead);
  }

  const bookings = formatBookingLines(enrollments, lead.locale);
  const more = await listBookableSlots(lead);

  if (!more.length) {
    const body = `${copy.alreadyBooked(bookings)}\n\n${copy.noMoreSlots}`;
    return withButtonFallback(lead, body, () => sendPostBookingButtons(lead, body, false));
  }

  const prefix = `${copy.alreadyBooked(bookings)}\n\n${
    lead.locale === "hi" ? "एक और डेमो बुक करें:" : "Book another demo:"
  }`;
  return presentCalendarWeek(lead, undefined, prefix);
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
    // Last resort only if WhatsApp rejects the Pay now button
    return replyToLead(
      lead,
      `${text}\n\n${lead.locale === "hi" ? "लिंक:" : "Link:"} ${payUrl}`,
    );
  }
  return replyToLead(lead, text);
}

export async function handleInboundText(lead: Lead, text: string): Promise<SendTextResult> {
  const action = parseBotAction(text);
  const n = normalize(action.type === "text" ? action.text : text);
  const copy = t(lead.locale);

  console.log("[bot] state=", lead.botState, "raw=", text, "action=", action);

  // Structured interactive actions first (scalable routing)
  if (action.type === "lang") {
    const updated = await setLeadState(lead.id, "AWAITING_NAME", { locale: action.locale });
    return replyToLead(updated, t(action.locale).askName);
  }

  if (action.type === "slot") {
    return bookSlotById(lead, action.slotId);
  }

  if (action.type === "cal") {
    if (action.view === "week") return presentCalendarWeek(lead, action.dateKey);
    if (action.view === "month") return presentCalendarMonth(lead, action.dateKey);
    if (action.view === "day") return presentCalendarDay(lead, action.dateKey);
  }

  if (action.type === "page" && action.resource === "slots") {
    const ctx = (lead.botContext || {}) as { dayKey?: string | null };
    if (ctx.dayKey) return presentCalendarDay(lead, ctx.dayKey, action.offset);
    return presentCalendarWeek(lead);
  }

  if (action.type === "cmd") {
    if (action.cmd === "help") return replyToLead(lead, copy.help);
    if (action.cmd === "status") return sendStatus(lead);
    if (action.cmd === "slots" || action.cmd === "book_another" || action.cmd === "calendar") {
      return sendSlots(lead);
    }
    if (action.cmd === "menu") return startOnboarding(lead);
    if (action.cmd === "pay") {
      const enrollment = await prisma.enrollment.findFirst({
        where: { leadId: lead.id, status: { in: ["held", "pending_payment"] } },
        include: { payments: { orderBy: { createdAt: "desc" }, take: 1 } },
      });
      const link = enrollment?.payments[0]?.paymentLinkUrl;
      if (link) return sendHeldPayment(lead, copy.paymentPending(), link);
      return sendSlots(lead);
    }
  }

  if (["help", "?", "सहायता"].includes(n)) {
    return replyToLead(lead, copy.help);
  }
  if (["status", "स्थिति"].includes(n)) {
    return sendStatus(lead);
  }
  if (wantsAnotherBooking(text) || ["slots", "slot", "demo", "demos", "स्लॉट"].includes(n)) {
    return sendSlots(lead);
  }
  if (["referral", "refer", "शेयर", "share"].includes(n)) {
    const url = `${config.appUrl}/r/${lead.referralCode}`;
    return replyToLead(lead, copy.referralShare(lead.referralCode, url));
  }
  if (wantsFullMenu(text)) {
    return startOnboarding(lead);
  }
  if (lead.botState === "NEW" || isGreeting(text)) {
    return greetOrRebook(lead);
  }

  switch (lead.botState) {
    case "AWAITING_LANGUAGE": {
      const locale = detectLocaleChoice(text);
      if (!locale) {
        return startOnboarding(lead);
      }
      const updated = await setLeadState(lead.id, "AWAITING_NAME", { locale });
      return replyToLead(updated, t(locale).askName);
    }
    case "AWAITING_NAME": {
      const name = text.trim().slice(0, 80);
      if (name.length < 2) {
        return replyToLead(lead, copy.askName);
      }
      const updated = await setLeadState(lead.id, "AWAITING_CITY", { name });
      return replyToLead(updated, t(updated.locale).askCity(name));
    }
    case "AWAITING_CITY": {
      const city = text.trim().slice(0, 80);
      if (city.length < 2) {
        return replyToLead(lead, copy.askCity(lead.name || ""));
      }
      await setLeadState(lead.id, "SHOWING_SLOTS", { city });
      const refreshed = await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } });
      return sendSlots(refreshed);
    }
    case "SHOWING_SLOTS":
    case "AWAITING_SLOT":
    case "CLOSED": {
      return handleSlotChoice(lead, text);
    }
    case "SEAT_HELD":
    case "AWAITING_PAYMENT": {
      if (/^\d+$/.test(n) || parseBotAction(text).type === "slot") {
        return handleSlotChoice(lead, text);
      }
      const enrollment = await prisma.enrollment.findFirst({
        where: { leadId: lead.id, status: { in: ["held", "pending_payment"] } },
        include: { payments: { orderBy: { createdAt: "desc" }, take: 1 } },
      });
      if (enrollment?.payments[0]?.paymentLinkUrl) {
        return sendHeldPayment(
          lead,
          copy.paymentPending(),
          enrollment.payments[0].paymentLinkUrl,
        );
      }
      return sendSlots(lead);
    }
    case "PAID":
    case "REMINDER_SENT":
    case "ATTENDED":
    case "NO_SHOW": {
      if (/^\d+$/.test(n) || parseBotAction(text).type === "slot") {
        return handleSlotChoice(lead, text);
      }
      return greetOrRebook(lead);
    }
    default:
      return startOnboarding(lead);
  }
}

async function bookSlotById(lead: Lead, slotId: string): Promise<SendTextResult> {
  try {
    const result = await holdSeatAndCreatePayment(lead, slotId);
    return sendHeldPayment(lead, result.text, result.payment.paymentLinkUrl || "");
  } catch (err) {
    return mapHoldError(lead, err);
  }
}

async function handleSlotChoice(lead: Lead, text: string): Promise<SendTextResult> {
  const copy = t(lead.locale);
  const action = parseBotAction(text);
  if (action.type === "slot") {
    return bookSlotById(lead, action.slotId);
  }

  const slots = await listBookableSlots(lead);
  if (!slots.length) {
    return replyToLead(lead, copy.noSlots);
  }

  const idx = Number.parseInt(text.trim(), 10) - 1;
  const ctx = (lead.botContext || {}) as { slotIds?: string[] };
  const ordered =
    ctx.slotIds?.length
      ? (
          await prisma.demoSlot.findMany({ where: { id: { in: ctx.slotIds } } })
        ).sort((a, b) => ctx.slotIds!.indexOf(a.id) - ctx.slotIds!.indexOf(b.id))
      : slots;

  if (Number.isNaN(idx) || idx < 0 || idx >= ordered.length) {
    return presentSlots(lead, slots);
  }

  return bookSlotById(lead, ordered[idx].id);
}

async function mapHoldError(lead: Lead, err: unknown): Promise<SendTextResult> {
  const code = err instanceof Error ? err.message : "ERROR";
  console.error("[bot] hold seat failed", code, err);
  if (code === "ALREADY_BOOKED_SLOT") {
    const body =
      lead.locale === "hi"
        ? "यह स्लॉट आपने पहले ही बुक कर लिया है।"
        : "You already booked this slot.";
    return withButtonFallback(lead, body, () =>
      sendReplyButtons(lead, body, [
        { id: ACTION.cmd("slots"), title: lead.locale === "hi" ? "और स्लॉट" : "Other slots" },
        { id: ACTION.cmd("status"), title: lead.locale === "hi" ? "बुकिंग" : "My bookings" },
      ]),
    );
  }
  if (code === "SLOT_FULL" || code === "SLOT_UNAVAILABLE" || code === "SLOT_STARTED") {
    return sendSlots(lead);
  }
  if (code === "RAZORPAY_KEYS_MISSING" || code.startsWith("RAZORPAY_")) {
    return replyToLead(
      lead,
      lead.locale === "hi"
        ? "भुगतान अभी सेट नहीं है। थोड़ी देर बाद कोशिश करें।"
        : "Payments are temporarily unavailable. Please try again shortly.",
    );
  }
  return replyToLead(
    lead,
    lead.locale === "hi"
      ? "बुकिंग में समस्या हुई। नीचे से फिर चुनें।"
      : "Booking hit a snag. Please pick a slot again.",
  );
}
