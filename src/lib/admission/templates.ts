/** Template catalog for Admission Desk (preview + campaign pickers). */

export type DeskTemplate = {
  id: string;
  category: "MARKETING" | "UTILITY";
  status: "Approved" | "Pending" | "Rejected";
  params: string[];
  hinglish: { body: string; footer?: string | null; buttons: string[] };
  en: { body: string; footer?: string | null; buttons: string[] };
};

export const DESK_TEMPLATES: DeskTemplate[] = [
  {
    id: "admission_outreach_v1",
    category: "MARKETING",
    status: "Approved",
    params: ["parent_name"],
    hinglish: {
      body: "Namaste {{parent_name}},\n\nVidya Niketan School, Vijay Nagar, Indore ki taraf se. Session 2027-28 ke liye Nursery se Class 8 tak admissions open hain.\n\nKya aapke bacche ke liye seat aur fee ki details bhejein?",
      footer: "Reply STOP to opt out",
      buttons: ["Haan, details dein", "Baad mein", "STOP"],
    },
    en: {
      body: "Hello {{parent_name}},\n\nThis is Vidya Niketan School, Vijay Nagar, Indore. Admissions for the 2027-28 session are open from Nursery to Class 8.\n\nWould you like us to send seat availability and fee details for your child?",
      footer: "Reply STOP to opt out",
      buttons: ["Yes, send details", "Later", "STOP"],
    },
  },
  {
    id: "justdial_enquiry_v1",
    category: "MARKETING",
    status: "Approved",
    params: ["parent_name"],
    hinglish: {
      body: "Namaste {{parent_name}},\n\nJustDial par aapne Vidya Niketan School, Indore ki admission enquiry ki thi. Kya 2 minute mein kuch jaankari le sakte hain?",
      footer: "Reply STOP to opt out",
      buttons: ["Haan", "Abhi nahi", "STOP"],
    },
    en: {
      body: "Hello {{parent_name}},\n\nYou enquired about Vidya Niketan School, Indore on JustDial. Can we take 2 minutes to share a few details about admissions?",
      footer: "Reply STOP to opt out",
      buttons: ["Yes", "Not now", "STOP"],
    },
  },
  {
    id: "followup_d3_v1",
    category: "MARKETING",
    status: "Approved",
    params: ["parent_name"],
    hinglish: {
      body: "Namaste {{parent_name}},\n\nAapne Vidya Niketan School ke admission ke baare mein poochha tha. Kya hum seat aur fee ki details bhej dein?",
      footer: "Reply STOP to opt out",
      buttons: ["Haan, details dein", "Abhi nahi", "STOP"],
    },
    en: {
      body: "Hello {{parent_name}},\n\nYou had asked about admissions at Vidya Niketan School. Shall we send you the seat availability and fee details?",
      footer: "Reply STOP to opt out",
      buttons: ["Yes, send details", "Not now", "STOP"],
    },
  },
  {
    id: "followup_d7_v1",
    category: "MARKETING",
    status: "Approved",
    params: ["parent_name"],
    hinglish: {
      body: "Namaste {{parent_name}},\n\nYe Vidya Niketan School ki taraf se hamara aakhri reminder hai. Admission ki jaankari chahiye to neeche tap karein, warna hum aapko aur message nahi bhejenge.",
      footer: "Reply STOP to opt out",
      buttons: ["Haan, details dein", "Zaroorat nahi"],
    },
    en: {
      body: "Hello {{parent_name}},\n\nThis is our last reminder from Vidya Niketan School. Tap below if you would like admission details, otherwise we will not message you again.",
      footer: "Reply STOP to opt out",
      buttons: ["Yes, send details", "Not needed"],
    },
  },
  {
    id: "visit_reminder_v1",
    category: "UTILITY",
    status: "Approved",
    params: ["parent_name", "child_name", "visit_slot"],
    hinglish: {
      body: "Namaste {{parent_name}},\n\nReminder: {{child_name}} ka campus visit {{visit_slot}} ko Vidya Niketan School, Vijay Nagar mein hai.\n\nSaath laayein: birth certificate, Aadhaar card aur purane school ki TC (agar ho).",
      buttons: ["Haan, aa rahe hain", "Reschedule karna hai"],
    },
    en: {
      body: "Hello {{parent_name}},\n\nReminder: {{child_name}}'s campus visit is on {{visit_slot}} at Vidya Niketan School, Vijay Nagar.\n\nPlease bring: birth certificate, Aadhaar card and previous school TC (if any).",
      buttons: ["Yes, we will come", "Reschedule"],
    },
  },
  {
    id: "reengage_24h_v1",
    category: "MARKETING",
    status: "Approved",
    params: ["parent_name"],
    hinglish: {
      body: "Namaste {{parent_name}},\n\nVidya Niketan School ki aapki admission enquiry abhi adhoori hai. Kya jahan chhoda tha wahin se aage badhein?",
      footer: "Reply STOP to opt out",
      buttons: ["Haan, aage badhein", "Baad mein", "STOP"],
    },
    en: {
      body: "Hello {{parent_name}},\n\nYour admission enquiry with Vidya Niketan School is still incomplete. Shall we continue from where we left off?",
      footer: "Reply STOP to opt out",
      buttons: ["Yes, continue", "Later", "STOP"],
    },
  },
];

export function fillTemplate(body: string, vars: Record<string, string>) {
  return body.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? `{{${key}}}`);
}
