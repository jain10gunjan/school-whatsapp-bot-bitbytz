import type { Locale } from "@/lib/db/types";
import { config } from "@/lib/config";
import { formatInrFromPaise } from "@/lib/utils";

const price = () => formatInrFromPaise(config.demoAmountPaise);

/**
 * English-only bot copy — Demo Class Booking flow.
 * welcome (Yes/No) → name+city → date → slot → pay → confirm
 */
export const messages = {
  en: {
    welcome: () =>
      [
        `👋 *Welcome to ${config.appName}!*`,
        ``,
        `🎓 Our demo class fee is *${price()}*.`,
        ``,
        `Are you interested in joining?`,
      ].join("\n"),

    declined: [
      `👍 No problem, thank you for your time!`,
      ``,
      `If you change your mind, just send us a *Hi* anytime.`,
    ].join("\n"),

    askNameCity: [
      `✨ Great! Please send your *full name* and *city* like this:`,
      ``,
      `*Name*`,
      `*City*`,
      ``,
      `📍 Example:`,
      `Rahul Sharma`,
      `Bhopal`,
    ].join("\n"),

    askNameCityRetry: [
      `⚠️ Please send *both* on separate lines:`,
      ``,
      `*Name*`,
      `*City*`,
      ``,
      `📍 Example:`,
      `Rahul Sharma`,
      `Bhopal`,
    ].join("\n"),

    askCity: [
      `✨ Great! Please tell us your *city*.`,
      ``,
      `📍 Example: Bhopal`,
    ].join("\n"),

    askCityRetry: [
      `⚠️ Please enter a valid city name.`,
      ``,
      `📍 Example: Bhopal`,
    ].join("\n"),

    askDate: [
      `🙏 Thank you! Please select a *date* for your demo class.`,
    ].join("\n"),

    askSlot: (dateLabel: string) =>
      [
        `🗓️ Got it! Now please select a *time slot* for *${dateLabel}*.`,
      ].join("\n"),

    seatHeld: (dateLabel: string, timeLabel: string, minutes: number) =>
      [
        `💳 Almost done! Please pay *${price()}* to confirm your demo class booking.`,
        ``,
        `📅 Date: *${dateLabel}*`,
        `⏰ Time: *${timeLabel}*`,
        ``,
        `⏳ Slot held for ${minutes} minutes.`,
        ``,
        `👇 Tap *Pay ${price()}* below.`,
      ].join("\n"),

    paymentPending: () =>
      [
        `⏳ It looks like your payment is still pending.`,
        ``,
        `Your slot is held for a few more minutes.`,
        `Please complete the payment to confirm your booking.`,
        ``,
        `👇 Tap *Pay ${price()}* below.`,
      ].join("\n"),

    paymentSuccess: (name: string, city: string, dateLabel: string, timeLabel: string) =>
      [
        `✅ *Payment received. Your demo class is confirmed!*`,
        ``,
        `👤 Name: *${name || "—"}*`,
        `📍 City: *${city || "—"}*`,
        `📅 Date: *${dateLabel}*`,
        `⏰ Time: *${timeLabel}*`,
        `💰 Amount paid: *${price()}*`,
        ``,
        `🙌 We look forward to seeing you. For any help, reply to this chat.`,
      ].join("\n"),

    paymentFailed: "❌ *Payment failed or expired.*\n\n🔄 Send *Hi* to book again.",

    holdExpired: [
      `⌛ Your slot has been released because the payment was not completed.`,
      ``,
      `Send *Hi* to book again.`,
    ].join("\n"),

    unexpectedInput:
      '😕 Sorry, I didn\'t get that. Please use the buttons above, or send *Hi* to start again.',

    noSlots:
      "📭 *No open seats right now.*\n\nSend *Hi* again in a moment — new classes are added automatically. 🔄",

    showSlots: (list: string) => `🗓️ *Upcoming slots*:\n\n${list}`,
    invalidSlot: "⚠️ Please pick a valid option from the list.",

    classReminder: (title: string, when: string, joinUrl?: string | null) =>
      joinUrl
        ? [
            `🔔 *Reminder* — your demo starts soon!`,
            ``,
            `📌 *${title}*`,
            `📅 ${when}`,
            `🔗 ${joinUrl}`,
          ].join("\n")
        : [
            `🔔 *Reminder* — your demo starts soon!`,
            ``,
            `📌 *${title}*`,
            `📅 ${when}`,
            ``,
            `🔗 Join link will be shared by our team shortly.`,
          ].join("\n"),

    reminder10min: (title: string, when: string, joinUrl?: string | null) =>
      joinUrl
        ? [
            `⏰ *Starting in ~10 minutes!*`,
            ``,
            `📌 *${title}*`,
            `📅 ${when}`,
            `🔗 Join now: ${joinUrl}`,
          ].join("\n")
        : [
            `⏰ *Starting in ~10 minutes!*`,
            ``,
            `📌 *${title}*`,
            `📅 ${when}`,
            ``,
            `🔗 Please wait for the join link from our team.`,
          ].join("\n"),

    meetLink: (title: string, when: string, joinUrl: string) =>
      [
        `🔗 *Your class join link*`,
        ``,
        `📌 *${title}*`,
        `📅 ${when}`,
        `🔗 ${joinUrl}`,
        ``,
        `🙌 See you in the session!`,
      ].join("\n"),

    help: [
      `ℹ️ *Commands*`,
      `👋 *hi* — start booking`,
      `📋 *status* — your bookings`,
      `🔄 *restart* — start over`,
      `🤝 *referral* — your share code`,
      `ℹ️ *help* — this message`,
    ].join("\n"),

    statusNone: "📋 No active enrollment yet.\n\n👋 Send *Hi* to begin.",
    statusHeld: (title: string, when: string, link?: string | null) =>
      [
        `⏳ *Status: seat held*`,
        `📌 ${title}`,
        `📅 ${when}`,
        link ? `💳 Pay: ${link}` : null,
      ]
        .filter(Boolean)
        .join("\n"),
    statusPaid: (title: string, when: string) =>
      [
        `✅ *Status: paid / enrolled*`,
        `📌 ${title}`,
        `📅 ${when}`,
        ``,
        `🔗 Join link will be shared by our team before class.`,
      ].join("\n"),
    referralShare: (code: string, url: string) =>
      [
        `🤝 *Share ${config.appName} with friends!*`,
        ``,
        `🔑 Your code: *${code}*`,
        `🔗 ${url}`,
      ].join("\n"),
    thanksAttendance: "🙏 *Thanks for attending!*\n\n📲 Watch WhatsApp for next steps.",
    alreadyBooked: (bookings: string) => `✅ *Already booked*\n\n${bookings}`,
    bookAnotherPrompt: (list: string) =>
      [`➕ *Want to book another demo?*`, ``, list, ``, `Send *Hi* to book again.`].join("\n"),
    noMoreSlots:
      "📭 No other demo seats are open right now.\n\nSend *Hi* soon to try again. 💬",
  },
} as const;

export type MessageLocale = keyof typeof messages;

/** Always English — Hindi flow removed. */
export function t(_locale?: Locale | string) {
  return messages.en;
}

export function formatSlotWhen(date: Date, _locale?: Locale | string, timeZone = "Asia/Kolkata") {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(date);
}

export function formatTimeLabel(date: Date, timeZone = "Asia/Kolkata") {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone,
  }).format(date);
}
