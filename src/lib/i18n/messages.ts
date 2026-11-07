import type { Locale } from "@prisma/client";
import { config } from "@/lib/config";
import { formatInrFromPaise } from "@/lib/utils";

const price = () => formatInrFromPaise(config.demoAmountPaise);

export const messages = {
  en: {
    welcome: () =>
      `Welcome to *${config.appName}*!\n\nJoin our ₹99 Live Demo Class and learn practical banking & personal finance in a live session.\n\nTap a language below:`,
    askName: "Great! What is your *full name*?",
    askCity: (name: string) => `Nice to meet you, ${name}!\nWhich *city* are you from?`,
    noSlots: "No open demo seats right now. Reply *slots* again in a moment — new classes are added automatically.",
    showSlots: (list: string) =>
      `Here are upcoming *Live Demo* slots (${price()}):\n\n${list}\n\nReply with the *number* of the slot you want.`,
    invalidSlot: "Please reply with a valid slot number from the list.",
    seatHeld: (title: string, when: string, minutes: number) =>
      `Seat held for *${title}*\n📅 ${when}\n⏱ Hold expires in ${minutes} minutes.\n\nPay ${price()} to confirm — tap *Pay now* below.`,
    paymentPending: () =>
      `Your seat is still on hold.\nPay ${price()} to confirm — tap *Pay now* below.`,
    paymentSuccess: (title: string, when: string) =>
      `Payment received! You're enrolled.\n\n*${title}*\n📅 ${when}\n\nOur team will share the class join link before the session (reminder).\n\nWant another demo? Reply *slots*.`,
    paymentFailed: "Payment failed or expired. Reply *slots* to pick another seat.",
    holdExpired: "Your seat hold expired. Reply *slots* to see open demos again.",
    classReminder: (title: string, when: string, joinUrl?: string | null) =>
      joinUrl
        ? `Reminder: your demo starts soon.\n*${title}*\n📅 ${when}\n🔗 ${joinUrl}`
        : `Reminder: your demo starts soon.\n*${title}*\n📅 ${when}\n\nJoin link will be shared by our team shortly.`,
    reminder10min: (title: string, when: string, joinUrl?: string | null) =>
      joinUrl
        ? `⏰ Reminder: your demo starts in about *10 minutes*.\n\n*${title}*\n📅 ${when}\n🔗 Join now: ${joinUrl}`
        : `⏰ Reminder: your demo starts in about *10 minutes*.\n\n*${title}*\n📅 ${when}\n\nPlease wait for the join link from our team.`,
    meetLink: (title: string, when: string, joinUrl: string) =>
      `Here's your class join link:\n\n*${title}*\n📅 ${when}\n🔗 ${joinUrl}\n\nSee you in the session!`,
    help: `Commands:\n• *slots* / *calendar* — pick a day & time\n• *status* — your bookings\n• *restart* — start over\n• *referral* — your share code\n• *help* — this message`,
    statusNone: "You don't have an active enrollment yet. Reply *slots* to begin.",
    statusHeld: (title: string, when: string, link?: string | null) =>
      `Status: *seat held*\n${title}\n📅 ${when}${link ? `\nPay: ${link}` : ""}`,
    statusPaid: (title: string, when: string) =>
      `Status: *paid / enrolled*\n${title}\n📅 ${when}\nJoin link will be shared by our team before class.`,
    referralShare: (code: string, url: string) =>
      `Share Bank Fincorp with friends!\nYour code: *${code}*\nOr share: ${url}`,
    thanksAttendance: "Thanks for attending! Watch WhatsApp for next steps.",
    alreadyBooked: (bookings: string) =>
      `✅ *Already booked*\n\n${bookings}`,
    bookAnotherPrompt: (list: string) =>
      `Want to book *another* demo? Here are open seats:\n\n${list}\n\nReply with the *number* to book another.\nOr reply *menu* to start the full chat again.`,
    noMoreSlots:
      "No *other* demo seats are open right now (you may already hold the ones listed above).\nReply *slots* in a moment — new times are added automatically — or ask the team in chat.",
  },
  hi: {
    welcome: () =>
      `*${config.appName}* में आपका स्वागत है!\n\nहमारे ₹99 Live Demo Class में जुड़ें और लाइव सेशन में बैंकिंग व पर्सनल फाइनेंस सीखें।\n\nनीचे भाषा चुनें:`,
    askName: "बढ़िया! अपना *पूरा नाम* लिखें।",
    askCity: (name: string) => `नमस्ते ${name}!\nआप किस *शहर* से हैं?`,
    noSlots: "अभी कोई डेमो सीट नहीं है। थोड़ी देर बाद *slots* भेजें — नई क्लास अपने आप जुड़ जाती हैं।",
    showSlots: (list: string) =>
      `आगामी *Live Demo* स्लॉट (${price()}):\n\n${list}\n\nजो स्लॉट चाहिए उसका *नंबर* भेजें।`,
    invalidSlot: "कृपया सूची में दिया गया सही स्लॉट नंबर भेजें।",
    seatHeld: (title: string, when: string, minutes: number) =>
      `सीट होल्ड: *${title}*\n📅 ${when}\n⏱ ${minutes} मिनट में होल्ड खत्म।\n\nपुष्टि के लिए ${price()} भुगतान करें — नीचे *अभी भुगतान* दबाएँ।`,
    paymentPending: () =>
      `आपकी सीट अभी होल्ड पर है।\n${price()} भुगतान के लिए नीचे *अभी भुगतान* दबाएँ।`,
    paymentSuccess: (title: string, when: string) =>
      `भुगतान मिल गया! आप एनरोल हो गए।\n\n*${title}*\n📅 ${when}\n\nक्लास से पहले हमारी टीम जॉइन लिंक रिमाइंडर में भेजेगी।\n\nएक और डेमो? *slots* भेजें।`,
    paymentFailed: "भुगतान असफल/समय समाप्त। *slots* भेजकर फिर चुनें।",
    holdExpired: "सीट होल्ड समाप्त। *slots* भेजकर खुले डेमो देखें।",
    classReminder: (title: string, when: string, joinUrl?: string | null) =>
      joinUrl
        ? `रिमाइंडर: आपका डेमो जल्द शुरू होगा।\n*${title}*\n📅 ${when}\n🔗 ${joinUrl}`
        : `रिमाइंडर: आपका डेमो जल्द शुरू होगा।\n*${title}*\n📅 ${when}\n\nजॉइन लिंक टीम जल्द भेजेगी।`,
    reminder10min: (title: string, when: string, joinUrl?: string | null) =>
      joinUrl
        ? `⏰ रिमाइंडर: आपका डेमो लगभग *10 मिनट* में शुरू होगा।\n\n*${title}*\n📅 ${when}\n🔗 अभी जॉइन करें: ${joinUrl}`
        : `⏰ रिमाइंडर: आपका डेमो लगभग *10 मिनट* में शुरू होगा।\n\n*${title}*\n📅 ${when}\n\nजॉइन लिंक के लिए टीम का मैसेज देखें।`,
    meetLink: (title: string, when: string, joinUrl: string) =>
      `आपका क्लास जॉइन लिंक:\n\n*${title}*\n📅 ${when}\n🔗 ${joinUrl}\n\nसेशन में मिलते हैं!`,
    help: `कमांड:\n• *slots* / *calendar* — दिन और समय चुनें\n• *status* — आपकी बुकिंग\n• *restart* — फिर से शुरू\n• *referral* — रेफरल कोड\n• *help* — सहायता`,
    statusNone: "अभी कोई सक्रिय एनरोलमेंट नहीं। *slots* भेजें।",
    statusHeld: (title: string, when: string, link?: string | null) =>
      `स्थिति: *सीट होल्ड*\n${title}\n📅 ${when}${link ? `\nभुगतान: ${link}` : ""}`,
    statusPaid: (title: string, when: string) =>
      `स्थिति: *भुगतान / एनरोल*\n${title}\n📅 ${when}\nजॉइन लिंक क्लास से पहले टीम भेजेगी।`,
    referralShare: (code: string, url: string) =>
      `दोस्तों को Bank Fincorp शेयर करें!\nआपका कोड: *${code}*\nलिंक: ${url}`,
    thanksAttendance: "क्लास में आने के लिए धन्यवाद! अगले अपडेट WhatsApp पर मिलेंगे।",
    alreadyBooked: (bookings: string) =>
      `✅ *पहले से बुक*\n\n${bookings}`,
    bookAnotherPrompt: (list: string) =>
      `एक *और* डेमो बुक करना है? खुली सीटें:\n\n${list}\n\nनंबर भेजकर और बुक करें।\nपूरी चैट फिर से शुरू: *menu*`,
    noMoreSlots:
      "अभी कोई *और* डेमो सीट खुली नहीं (ऊपर वाली आपके पास हो सकती है)।\nथोड़ी देर बाद *slots* भेजें — नए समय अपने आप जुड़ते हैं — या टीम से बात करें।",
  },
} as const;

export type MessageLocale = keyof typeof messages;

export function t(locale: Locale | string) {
  return messages[locale === "en" ? "en" : "hi"];
}

export function formatSlotWhen(date: Date, locale: Locale | string, timeZone = "Asia/Kolkata") {
  return new Intl.DateTimeFormat(locale === "en" ? "en-IN" : "hi-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(date);
}
