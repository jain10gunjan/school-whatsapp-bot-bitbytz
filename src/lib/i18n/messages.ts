import type { Locale } from "@prisma/client";
import { config } from "@/lib/config";
import { formatInrFromPaise } from "@/lib/utils";

const price = () => formatInrFromPaise(config.demoAmountPaise);

/**
 * English-only bot copy.
 * Clean emoji UX on every step (welcome → details → calendar → pay → reminders).
 */
export const messages = {
  en: {
    welcome: () =>
      [
        `👋 *Welcome to ${config.appName}!*`,
        ``,
        `🎓 Join our *${price()} Live Demo Class* and learn practical banking & personal finance — live, simple, and useful.`,
        ``,
        `✨ *What you get*`,
        `📌 Live expert session`,
        `🗓️ Easy date & time booking`,
        `💳 Instant seat confirmation after payment`,
        `🔗 Class join link before the session`,
        ``,
        `👇 Let's get you enrolled in 4 quick steps.`,
      ].join("\n"),
    askNameLocation: [
      `📝 *Step 1 — Your details*`,
      ``,
      `Please send your *full name* and *location* (city / area) like this:`,
      ``,
      `*Name*`,
      `*Location*`,
      ``,
      `📍 Example:`,
      `Rahul Sharma`,
      `Indore, MP`,
      ``,
      `📌 Or type your name, then share your WhatsApp *location* pin 📍`,
    ].join("\n"),
    askNameLocationRetry: [
      `⚠️ Almost there!`,
      ``,
      `📝 Please send *both* on separate lines:`,
      ``,
      `*Name*`,
      `*Location* (city / area)`,
      ``,
      `📍 Example:`,
      `Rahul Sharma`,
      `Indore, MP`,
    ].join("\n"),
    askNameOnly: [
      `📍 Location saved!`,
      ``,
      `👤 Please send your *full name* now.`,
      ``,
      `Example: Rahul Sharma`,
    ].join("\n"),
    noSlots:
      "📭 *No open seats right now.*\n\nReply *slots* again in a moment — new classes are added automatically. 🔄",
    showSlots: (list: string) =>
      `🗓️ *Upcoming Live Demo slots* (${price()}):\n\n${list}\n\n👉 Reply with the *number* of the slot you want.`,
    invalidSlot: "⚠️ Please reply with a *valid slot number* from the list. 🔢",
    seatHeld: (title: string, when: string, minutes: number) =>
      [
        `✅ *Step 3 — Schedule confirmed!*`,
        ``,
        `📌 *${title}*`,
        `📅 ${when}`,
        ``,
        `💳 *Step 4 — Payment*`,
        `Pay ${price()} to lock your seat.`,
        `⏳ Hold expires in ${minutes} minutes.`,
        ``,
        `👇 Tap *Pay now* below.`,
      ].join("\n"),
    paymentPending: () =>
      [
        `⏳ *Seat still on hold*`,
        ``,
        `💳 Pay ${price()} to confirm your booking.`,
        ``,
        `👇 Tap *Pay now* below.`,
      ].join("\n"),
    paymentSuccess: (title: string, when: string) =>
      [
        `🎉 *Payment successful!*`,
        `✅ You're enrolled.`,
        ``,
        `📌 *${title}*`,
        `📅 ${when}`,
        ``,
        `🔔 Our team will share the class join link before the session.`,
        ``,
        `➕ Want another demo? Reply *slots*.`,
      ].join("\n"),
    paymentFailed: "❌ *Payment failed or expired.*\n\n🔄 Reply *slots* to pick another seat.",
    holdExpired: "⌛ *Seat hold expired.*\n\n🔄 Reply *slots* to see open demos again.",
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
      `🗓️ *slots* / *calendar* — pick a day & time`,
      `📋 *status* — your bookings`,
      `🔄 *restart* — start over`,
      `🤝 *referral* — your share code`,
      `ℹ️ *help* — this message`,
    ].join("\n"),
    statusNone: "📋 No active enrollment yet.\n\n🗓️ Reply *slots* to begin.",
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
      [
        `➕ *Want to book another demo?*`,
        ``,
        `🗓️ Open seats:`,
        ``,
        list,
        ``,
        `👉 Reply with the *number* to book another.`,
        `🔄 Or reply *menu* to start again.`,
      ].join("\n"),
    noMoreSlots:
      "📭 No *other* demo seats are open right now (you may already hold the ones listed above).\n\n🔄 Reply *slots* soon — new times are added automatically — or ask the team in chat. 💬",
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
