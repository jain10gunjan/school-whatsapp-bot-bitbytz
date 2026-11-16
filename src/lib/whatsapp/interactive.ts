import type { Lead } from "@/lib/db/types";
import { sendWhatsAppPayload, type SendTextResult } from "@/lib/whatsapp/client";
import { ACTION, waDesc, waTitle } from "@/lib/bot/actions";
import {
  addDaysKey,
  availableDaysInMonth,
  daysInWeek,
  formatDayLabel,
  formatMonthLabel,
  formatTimeOnly,
  groupSlotsByDay,
  startOfWeekKey,
  toDateKey,
  type CalendarSlot,
} from "@/lib/bot/calendar";
import { formatDateRowTitle } from "@/lib/bot/booking-dates";
import { formatSlotWhen } from "@/lib/i18n/messages";
import { formatInrFromPaise } from "@/lib/utils";
import { config } from "@/lib/config";

export type ReplyButton = { id: string; title: string };
export type ListRow = { id: string; title: string; description?: string };

const LIST_PAGE_SIZE = 9; // leave 1 row for "More" when needed

export async function sendReplyButtons(
  lead: Lead,
  bodyText: string,
  buttons: ReplyButton[],
): Promise<SendTextResult> {
  const safe = buttons
    .filter((b) => b.id && b.title)
    .slice(0, 3)
    .map((b) => ({
      type: "reply",
      reply: { id: b.id.slice(0, 256), title: waTitle(b.title, 20) },
    }));

  if (!safe.length) {
    return { ok: false, error: "no_buttons" };
  }

  return sendWhatsAppPayload(
    lead.waId,
    {
      messaging_product: "whatsapp",
      to: lead.waId,
      type: "interactive",
      interactive: {
        type: "button",
        body: { text: bodyText.slice(0, 1024) },
        action: { buttons: safe },
      },
    },
    { leadId: lead.id, type: "interactive_buttons", body: bodyText },
  );
}

export async function sendListMessage(
  lead: Lead,
  input: {
    bodyText: string;
    buttonLabel: string;
    sectionTitle: string;
    rows: ListRow[];
    header?: string;
    footer?: string;
  },
): Promise<SendTextResult> {
  const rows = input.rows
    .filter((r) => r.id && r.title)
    .slice(0, 10)
    .map((r) => ({
      id: r.id.slice(0, 200),
      title: waTitle(r.title, 24),
      ...(r.description ? { description: waDesc(r.description, 72) } : {}),
    }));

  if (!rows.length) {
    return { ok: false, error: "no_list_rows" };
  }

  return sendWhatsAppPayload(
    lead.waId,
    {
      messaging_product: "whatsapp",
      to: lead.waId,
      type: "interactive",
      interactive: {
        type: "list",
        ...(input.header ? { header: { type: "text", text: waTitle(input.header, 60) } } : {}),
        body: { text: input.bodyText.slice(0, 1024) },
        ...(input.footer ? { footer: { text: waTitle(input.footer, 60) } } : {}),
        action: {
          button: waTitle(input.buttonLabel, 20),
          sections: [
            {
              title: waTitle(input.sectionTitle, 24),
              rows,
            },
          ],
        },
      },
    },
    { leadId: lead.id, type: "interactive_list", body: input.bodyText },
  );
}

/** Single clickable URL button (opens payment / join link). */
export async function sendCtaUrl(
  lead: Lead,
  bodyText: string,
  displayText: string,
  url: string,
): Promise<SendTextResult> {
  return sendWhatsAppPayload(
    lead.waId,
    {
      messaging_product: "whatsapp",
      to: lead.waId,
      type: "interactive",
      interactive: {
        type: "cta_url",
        body: { text: bodyText.slice(0, 1024) },
        action: {
          name: "cta_url",
          parameters: {
            display_text: waTitle(displayText, 20),
            url,
          },
        },
      },
    },
    { leadId: lead.id, type: "interactive_cta", body: bodyText },
  );
}

export async function sendPostBookingButtons(lead: Lead, bodyText: string, hasMoreSlots: boolean) {
  const buttons: ReplyButton[] = [{ id: ACTION.cmd("status"), title: "My bookings" }];
  if (hasMoreSlots) {
    buttons.push({
      id: ACTION.cmd("book_another"),
      title: "Book another",
    });
  }
  buttons.push({ id: ACTION.cmd("menu"), title: "Menu" });
  return sendReplyButtons(lead, bodyText, buttons.slice(0, 3));
}

export async function sendPaymentButtons(lead: Lead, bodyText: string, payUrl: string) {
  const price = formatInrFromPaise(config.demoAmountPaise);
  // Prefer one-tap CTA URL; Cloud API may reject it on some WABAs — caller falls back to text.
  return sendCtaUrl(lead, bodyText, `Pay ${price}`, payUrl);
}

/** Next 7 days from tomorrow — list picker. */
export async function sendDatePicker(lead: Lead, bodyText: string, dateKeys: string[]) {
  const rows: ListRow[] = dateKeys.slice(0, 10).map((key) => ({
    id: ACTION.date(key),
    title: waTitle(formatDateRowTitle(key), 24),
  }));
  return sendListMessage(lead, {
    bodyText,
    buttonLabel: "Choose Date",
    sectionTitle: "Available dates",
    rows,
  });
}

/** Fixed time slots for a chosen date. */
export async function sendTimeSlotPicker(
  lead: Lead,
  bodyText: string,
  slots: { hhmm: string; label: string }[],
) {
  const rows: ListRow[] = slots.slice(0, 10).map((s) => ({
    id: ACTION.timeslot(s.hhmm),
    title: waTitle(s.label, 24),
  }));
  return sendListMessage(lead, {
    bodyText,
    buttonLabel: "Choose Slot",
    sectionTitle: "Available slots",
    rows,
  });
}

export type SlotOption = {
  id: string;
  title: string;
  startsAt: Date;
  timezone: string;
};

/**
 * Scalable slot picker (times for one day, or flat list fallback):
 * - ≤3 slots → reply buttons
 * - >3 slots → list message (paginated, max 10 rows incl. More)
 */
export async function sendSlotPicker(
  lead: Lead,
  slots: SlotOption[],
  opts: { bodyPrefix?: string; offset?: number; timeOnly?: boolean } = {},
): Promise<{ result: SendTextResult; shownIds: string[]; nextOffset: number | null }> {
  const offset = opts.offset || 0;
  const page = slots.slice(offset, offset + LIST_PAGE_SIZE);
  const hasMore = offset + LIST_PAGE_SIZE < slots.length;
  const shownIds = page.map((s) => s.id);

  const price = formatInrFromPaise(config.demoAmountPaise);
  const bodyPrefix = opts.bodyPrefix || `🗓️ *Open Live Demo slots* (${price}):`;

  if (page.length <= 3 && offset === 0 && !hasMore) {
    const buttons = page.map((s, i) => ({
      id: ACTION.slot(s.id),
      title: waTitle(
        opts.timeOnly
          ? formatTimeOnly(s.startsAt, lead.locale, s.timezone)
          : `${i + 1}. ${formatSlotWhen(s.startsAt, lead.locale, s.timezone)}`,
        20,
      ),
    }));
    const detail = page
      .map(
        (s, i) =>
          `${i + 1}. ${s.title}\n   ${formatSlotWhen(s.startsAt, lead.locale, s.timezone)}`,
      )
      .join("\n\n");
    const result = await sendReplyButtons(
      lead,
      `${bodyPrefix}\n\n${detail}\n\n👉 Tap a button to choose.`,
      buttons,
    );
    return { result, shownIds, nextOffset: null };
  }

  const rows: ListRow[] = page.map((s) => ({
    id: ACTION.slot(s.id),
    title: waTitle(
      opts.timeOnly ? formatTimeOnly(s.startsAt, lead.locale, s.timezone) : s.title,
      24,
    ),
    description: waDesc(
      opts.timeOnly ? s.title : formatSlotWhen(s.startsAt, lead.locale, s.timezone),
      72,
    ),
  }));

  if (hasMore) {
    rows.push({
      id: ACTION.pageSlots(offset + LIST_PAGE_SIZE),
      title: "More slots…",
      description: "See next options",
    });
  }

  const result = await sendListMessage(lead, {
    bodyText: `${bodyPrefix}\n\n👉 Open the list and pick a slot.`,
    buttonLabel: "Choose slot",
    sectionTitle: "Demo slots",
    rows,
    footer: "Or type a number 🔢",
  });

  return {
    result,
    shownIds,
    nextOffset: hasMore ? offset + LIST_PAGE_SIZE : null,
  };
}

/**
 * Clickable calendar week: only future/open days.
 * Nav: next week + month view (no previous week).
 */
export async function sendWeekCalendar(
  lead: Lead,
  slots: CalendarSlot[],
  opts: { weekStartKey: string; bodyPrefix?: string } = { weekStartKey: "" },
): Promise<SendTextResult> {
  const weekStart = startOfWeekKey(opts.weekStartKey);
  const byDay = groupSlotsByDay(slots);
  const days = daysInWeek(weekStart);
  const price = formatInrFromPaise(config.demoAmountPaise);
  const todayKey = toDateKey(new Date());

  const rows: ListRow[] = [];
  for (const day of days) {
    if (day < todayKey) continue; // upcoming / future dates only
    const daySlots = byDay.get(day);
    if (!daySlots?.length) continue;
    const first = formatTimeOnly(daySlots[0].startsAt, lead.locale, daySlots[0].timezone);
    rows.push({
      id: ACTION.calDay(day),
      title: waTitle(formatDayLabel(day, lead.locale), 24),
      description: waDesc(`${daySlots.length} slot(s) · from ${first}`, 72),
    });
  }

  const nextWeek = addDaysKey(weekStart, 7);
  const monthAnchor = weekStart;

  // Reserve room for nav (max 10 rows total)
  while (rows.length > 8) rows.pop();

  rows.push({
    id: ACTION.calWeek(nextWeek),
    title: "Next week →",
    description: "Upcoming 7 days",
  });
  if (rows.length < 10) {
    rows.push({
      id: ACTION.calMonth(monthAnchor),
      title: "Month view",
      description: waDesc(formatMonthLabel(monthAnchor, lead.locale), 72),
    });
  }

  const openDays = rows.filter((r) => r.id.startsWith("cal:day:")).length;
  const body =
    opts.bodyPrefix ||
    [
      `🗓️ *Step 2 — Week calendar* (${price})`,
      `📅 ${formatDayLabel(weekStart, lead.locale)} – ${formatDayLabel(addDaysKey(weekStart, 6), lead.locale)}`,
      ``,
      `👉 Pick a day to see open times.`,
    ].join("\n");

  if (!openDays) {
    return sendListMessage(lead, {
      bodyText: `${body}\n\n📭 No open seats this week.\n➡️ Try next week.`,
      buttonLabel: "Calendar",
      sectionTitle: "Navigate",
      rows: rows.filter((r) => !r.id.startsWith("cal:day:")).slice(0, 10),
    });
  }

  return sendListMessage(lead, {
    bodyText: body,
    buttonLabel: "Pick a day",
    sectionTitle: "Available days",
    rows: rows.slice(0, 10),
    footer: "Upcoming dates only ✨",
  });
}

/** Month view: clickable future days that have availability. */
export async function sendMonthCalendar(
  lead: Lead,
  slots: CalendarSlot[],
  anchorKey: string,
  bodyPrefix?: string,
): Promise<SendTextResult> {
  const byDay = groupSlotsByDay(slots);
  const todayKey = toDateKey(new Date());
  const days = availableDaysInMonth(byDay, anchorKey).filter((d) => d >= todayKey);
  const price = formatInrFromPaise(config.demoAmountPaise);
  const monthLabel = formatMonthLabel(anchorKey, lead.locale);

  const rows: ListRow[] = days.slice(0, 8).map((day) => {
    const daySlots = byDay.get(day) || [];
    return {
      id: ACTION.calDay(day),
      title: waTitle(formatDayLabel(day, lead.locale), 24),
      description: waDesc(`${daySlots.length} open slot(s)`, 72),
    };
  });

  rows.push({
    id: ACTION.calWeek(startOfWeekKey(anchorKey)),
    title: "Week view",
    description: "7-day calendar",
  });

  if (days.length > 8) {
    rows.push({
      id: ACTION.calWeek(startOfWeekKey(days[8])),
      title: "More days…",
      description: "More available days",
    });
  }

  return sendListMessage(lead, {
    bodyText:
      bodyPrefix ||
      `🗓️ *${monthLabel}* (${price})\n\n👉 Pick a day that has open seats.`,
    buttonLabel: "Pick a day",
    sectionTitle: "This month",
    rows: rows.slice(0, 10),
  });
}
