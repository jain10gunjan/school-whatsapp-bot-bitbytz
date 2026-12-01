import {
  AREA_ROWS,
  BUS_ROUTES,
  CLASS_ROWS,
  DEFAULT_SEATS,
  MEDIA_TYPES,
  SCHOOL,
  areaLabel,
  classLabel,
  enquiryFormUrl,
  fill,
  isAgentText,
  isMenuText,
  isOfficeOpen,
  isStopText,
  istAt,
  matchChoice,
  parentNameFromProfile,
  releaseSlot,
  reserveSlot,
  upcomingVisitSlots,
  validAreaText,
  validChildName,
  type Choice,
  type Lang,
  type SeatRow,
  type VisitSlot,
} from "@/lib/bot/school/data";

export type SchoolSource = "ctwa" | "organic" | "justdial";

export type SchoolState = {
  flow: "school";
  node: string;
  language: Lang;
  parent_name: string;
  child_name: string;
  class_key: string;
  area_key: string;
  area_text: string;
  bus_route: string;
  seats_left: number | null;
  visit_slot_id: string;
  visit_slot: string;
  visit_at: string;
  visit_reminders: string[];
  visit_done: boolean;
  /** History of all campus visits booked in this chat (supports multiple). */
  visits: { id: string; label: string; at: string }[];
  /** Slot choices last shown to the parent (so confirm works even if DB list changes). */
  offered_slots: VisitSlot[];
  crm_status: string;
  opt_out: boolean;
  paused: boolean;
  fallback_count: number;
  name_retries: number;
  source_tag: string;
  last_question_node: string;
  followup_kind: "" | "standard" | "post_qualification";
  followup_step: number;
  followup_due: string;
  followup_anchor: string;
  form_due: string;
  form_reminder_sent: boolean;
};

export type OutMessage =
  | { kind: "text"; body: string }
  | { kind: "buttons"; body: string; buttons: { id: string; title: string }[] }
  | {
      kind: "list";
      body: string;
      button: string;
      section: string;
      rows: Choice[];
    }
  | { kind: "document"; path: string; filename: string; caption: string }
  | { kind: "location"; latitude: number; longitude: number; name: string; address: string };

export type Effect =
  | { type: "alert_counselor"; reason: string }
  | { type: "reserve_visit"; slotId: string }
  | { type: "release_visit"; slotId: string };

export type SchoolResult = {
  state: SchoolState;
  messages: OutMessage[];
  effects: Effect[];
  /** Set when a scheduled step should use a Meta template outside the 24h window. */
  template?: { name: string; params: string[] };
};

export type TurnInput = {
  text?: string;
  messageType?: string;
  source?: SchoolSource;
  profileName?: string | null;
};

const FALLBACK_MAX = 2;
const NAME_MAX_RETRIES = 2;

export function emptySchoolState(profileName?: string | null): SchoolState {
  return {
    flow: "school",
    node: "",
    language: "hinglish",
    parent_name: parentNameFromProfile(profileName),
    child_name: "",
    class_key: "",
    area_key: "",
    area_text: "",
    bus_route: "",
    seats_left: null,
    visit_slot_id: "",
    visit_slot: "",
    visit_at: "",
    visit_reminders: [],
    visit_done: false,
    visits: [],
    offered_slots: [],
    crm_status: "New",
    opt_out: false,
    paused: false,
    fallback_count: 0,
    name_retries: 0,
    source_tag: "ORGANIC",
    last_question_node: "",
    followup_kind: "",
    followup_step: 0,
    followup_due: "",
    followup_anchor: "",
    form_due: "",
    form_reminder_sent: false,
  };
}

export function readSchoolState(raw: unknown, profileName?: string | null): SchoolState {
  if (!raw || typeof raw !== "object") return emptySchoolState(profileName);
  const row = raw as Partial<SchoolState>;
  if (row.flow !== "school") return emptySchoolState(profileName);
  return {
    ...emptySchoolState(profileName),
    ...row,
    flow: "school",
    visit_reminders: Array.isArray(row.visit_reminders) ? row.visit_reminders : [],
    visits: Array.isArray(row.visits) ? row.visits : [],
    offered_slots: Array.isArray(row.offered_slots) ? row.offered_slots : [],
  };
}

export function coarseBotState(node: string) {
  switch (node) {
    case "n_meta_welcome":
    case "n_outbound_template":
    case "n_justdial_template":
    case "n_reengage":
      return "AWAITING_LANGUAGE";
    case "n_class":
      return "SHOWING_SLOTS";
    case "n_child_name":
    case "n_name_retry":
      return "AWAITING_NAME";
    case "n_area":
    case "n_area_other":
      return "AWAITING_CITY";
    case "n_seats_available":
    case "n_next_action":
    case "n_waitlist":
    case "n_waitlist_done":
    case "n_no_seats":
    case "n_followup_d3":
    case "n_followup_d7":
      return "SEAT_HELD";
    case "n_visit_slots":
    case "n_noshow":
      return "AWAITING_SLOT";
    case "n_visit_confirmed":
    case "n_visit_reminder":
    case "n_visit_coming":
    case "n_visit_reschedule":
      return "PAID";
    case "n_form":
    case "n_form_reminder":
      return "AWAITING_PAYMENT";
    case "n_form_submitted":
    case "n_post_visit":
    case "n_post_visit_great":
    case "n_post_visit_okay":
    case "n_closing_thanks":
      return "ATTENDED";
    case "n_counselor_handover":
      return "REMINDER_SENT";
    case "n_optout":
    case "n_not_interested":
    case "n_later":
      return "CLOSED";
    default:
      return "NEW";
  }
}

function vars(state: SchoolState, seats: SeatRow[]) {
  const lang = state.language;
  return {
    parent_name: state.parent_name || "Sir/Madam",
    child_name: state.child_name || "",
    class_label: classLabel(state.class_key, lang, seats),
    seats_left: state.seats_left == null ? "" : String(state.seats_left),
    bus_route: state.bus_route && state.bus_route !== "pending" ? state.bus_route : "",
    visit_slot: state.visit_slot || "",
    counselor_name: SCHOOL.counselor,
    callback_window: SCHOOL.callback_window,
    form_link: enquiryFormUrl(),
    school_name: SCHOOL.name,
  };
}

function t(state: SchoolState, hinglish: string, en: string, seats: SeatRow[]) {
  return fill(state.language === "en" ? en : hinglish, vars(state, seats));
}

function result(
  state: SchoolState,
  messages: OutMessage[],
  effects: Effect[] = [],
  template?: SchoolResult["template"],
): SchoolResult {
  return { state, messages, effects, template };
}

function clearFollowup(state: SchoolState): SchoolState {
  return { ...state, followup_kind: "", followup_step: 0, followup_due: "", followup_anchor: "" };
}

function sourceTag(source: SchoolSource | undefined, current: string) {
  if (source === "ctwa") return "META_CTWA";
  if (source === "justdial") return "JUSTDIAL";
  return current || "ORGANIC";
}

export function waLimitViolations(messages: OutMessage[]) {
  const bad: string[] = [];
  for (const message of messages) {
    if (message.kind === "text" && message.body.length > 1024) bad.push(`text ${message.body.length}`);
    if (message.kind === "buttons") {
      if (message.body.length > 1024) bad.push("button body");
      if (message.buttons.length > 3) bad.push("too many buttons");
      for (const button of message.buttons) {
        if (!button.title || button.title.length > 20) bad.push(`button:${button.title}`);
      }
    }
    if (message.kind === "list") {
      if (message.body.length > 1024) bad.push("list body");
      if (message.button.length > 20) bad.push(`list-button:${message.button}`);
      if (message.section.length > 24) bad.push(`section:${message.section}`);
      if (message.rows.length > 10) bad.push("too many rows");
      for (const row of message.rows) {
        if (!row.title || row.title.length > 24) bad.push(`row:${row.title}`);
        if (row.description && row.description.length > 72) bad.push(`desc:${row.description}`);
      }
    }
  }
  return bad;
}

function askLanguage(state: SchoolState): SchoolResult {
  return result(
    {
      ...state,
      node: "n_meta_welcome",
      last_question_node: "n_meta_welcome",
      paused: false,
      crm_status: "Contacted",
    },
    [
      {
        kind: "buttons",
        body: "Namaste! Welcome to Vidya Niketan School, Vijay Nagar, Indore.\n\nAap kis bhasha mein baat karna chahenge? / Which language would you prefer?",
        buttons: [
          { id: "lang_hinglish", title: "Hindi" },
          { id: "lang_en", title: "English" },
        ],
      },
    ],
  );
}

function askJustdial(state: SchoolState): SchoolResult {
  const body = t(
    state,
    "Namaste {{parent_name}},\n\nJustDial par aapne Vidya Niketan School, Indore ki admission enquiry ki thi. Kya 2 minute mein kuch jaankari le sakte hain?",
    "Hello {{parent_name}},\n\nYou enquired about Vidya Niketan School, Indore on JustDial. Can we take 2 minutes to share a few details about admissions?",
    DEFAULT_SEATS,
  );
  return result(
    {
      ...state,
      node: "n_justdial_template",
      last_question_node: "n_justdial_template",
      paused: false,
      crm_status: "Contacted",
    },
    [
      {
        kind: "buttons",
        body,
        buttons:
          state.language === "en"
            ? [
                { id: "yes_details", title: "Yes" },
                { id: "later", title: "Not now" },
                { id: "stop", title: "STOP" },
              ]
            : [
                { id: "yes_details", title: "Haan" },
                { id: "later", title: "Abhi nahi" },
                { id: "stop", title: "STOP" },
              ],
      },
    ],
  );
}

function askClass(state: SchoolState): SchoolResult {
  const lang = state.language;
  return result(
    {
      ...clearFollowup(state),
      node: "n_class",
      last_question_node: "n_class",
      paused: false,
      opt_out: false,
      fallback_count: 0,
      crm_status: state.crm_status === "New" ? "Contacted" : state.crm_status,
    },
    [
      {
        kind: "list",
        body:
          lang === "en"
            ? "Which class is your child seeking admission to? Please choose from the list."
            : "Bacha kis class ke liye admission lena hai? Neeche list se chunein.",
        button: lang === "en" ? "Choose class" : "Class chunein",
        section: "Class",
        rows: CLASS_ROWS[lang],
      },
    ],
  );
}

function askChildName(state: SchoolState, retry: boolean): SchoolResult {
  const body = retry
    ? t(
        state,
        "Naam samajh nahi aaya. Kripya bacche ka poora naam likhein, jaise Aarav Sharma.",
        "I could not read that name. Please type your child's full name, for example Aarav Sharma.",
        DEFAULT_SEATS,
      )
    : t(state, "Bacche ka naam kya hai?", "What is your child's name?", DEFAULT_SEATS);
  const node = retry ? "n_name_retry" : "n_child_name";
  return result(
    { ...state, node, last_question_node: node, fallback_count: 0 },
    [{ kind: "text", body }],
  );
}

function askArea(state: SchoolState, seats: SeatRow[]): SchoolResult {
  const lang = state.language;
  const body = t(
    state,
    "Dhanyavaad. {{child_name}} ke liye aap Indore mein kis area se hain? Isse hum bus route check kar sakenge.",
    "Thank you. Which area of Indore do you live in? This helps us check the bus route for {{child_name}}.",
    seats,
  );
  return result(
    { ...state, node: "n_area", last_question_node: "n_area", fallback_count: 0 },
    [
      {
        kind: "list",
        body,
        button: lang === "en" ? "Choose area" : "Area chunein",
        section: lang === "en" ? "Indore area" : "Indore area",
        rows: AREA_ROWS[lang],
      },
    ],
  );
}

function askAreaOther(state: SchoolState): SchoolResult {
  return result(
    { ...state, node: "n_area_other", last_question_node: "n_area_other" },
    [
      {
        kind: "text",
        body: t(
          state,
          "Theek hai. Apne area ka naam likhein, hum bus route check karke aapko bata denge.",
          "Sure. Please type your area name and we will check the bus route and let you know.",
          DEFAULT_SEATS,
        ),
      },
    ],
  );
}

function nextActionMessage(state: SchoolState, seats: SeatRow[]): OutMessage {
  return {
    kind: "buttons",
    body: t(state, "Aage kya karna chahenge?", "What would you like to do next?", seats),
    buttons:
      state.language === "en"
        ? [
            { id: "book_visit", title: "Book campus visit" },
            { id: "call_me", title: "Counselor call" },
            { id: "enquiry_form", title: "Enquiry form" },
          ]
        : [
            { id: "book_visit", title: "Campus visit book" },
            { id: "call_me", title: "Counselor call" },
            { id: "enquiry_form", title: "Enquiry form" },
          ],
  };
}

function withPostQualification(state: SchoolState, now: Date): SchoolState {
  const anchor = now.toISOString();
  return {
    ...state,
    node: "n_next_action",
    last_question_node: "n_next_action",
    followup_kind: "post_qualification",
    followup_step: 0,
    followup_anchor: anchor,
    followup_due: new Date(now.getTime() + 4 * 60 * 60 * 1000).toISOString(),
  };
}

function seatMessages(state: SchoolState, seats: SeatRow[], now: Date): SchoolResult {
  const pending = state.bus_route === "pending";
  const body = pending
    ? t(
        state,
        "{{child_name}} ke liye {{class_label}} mein abhi {{seats_left}} seats bachi hain. Bus route hum check karke aapko batayenge.\n\nBrochure aur fee structure neeche bhej rahe hain.",
        "{{seats_left}} seats are currently available in {{class_label}} for {{child_name}}. We will check the bus route for your area and let you know.\n\nSending the brochure and fee structure below.",
        seats,
      )
    : t(
        state,
        "{{child_name}} ke liye {{class_label}} mein abhi {{seats_left}} seats bachi hain, aur aapke area se bus {{bus_route}} aati hai.\n\nBrochure aur fee structure neeche bhej rahe hain.",
        "{{seats_left}} seats are currently available in {{class_label}} for {{child_name}}, and bus {{bus_route}} serves your area.\n\nSending the brochure and fee structure below.",
        seats,
      );
  const next = withPostQualification({ ...state, crm_status: "Qualified", fallback_count: 0 }, now);
  return result(next, [
    { kind: "text", body },
    {
      kind: "document",
      path: SCHOOL.brochure.path,
      filename: SCHOOL.brochure.filename,
      caption: SCHOOL.brochure.caption[state.language],
    },
    nextActionMessage(next, seats),
  ]);
}

function enrichArea(state: SchoolState): SchoolState {
  if (state.area_key === "other") return { ...state, bus_route: "pending" };
  const route = BUS_ROUTES[state.area_key];
  if (!route) return state;
  return {
    ...state,
    bus_route: route,
    area_text: state.area_text || areaLabel(state.area_key, state.language),
  };
}

function afterSeatCheck(state: SchoolState, seats: SeatRow[], now: Date): SchoolResult {
  const located = enrichArea(state);
  const row = seats.find((item) => item.class_key === located.class_key);
  if (!row) return handover(located, now, "Unknown class on the seat sheet");
  const qualified = { ...located, seats_left: row.seats_left, crm_status: "Qualified", fallback_count: 0 };
  if (row.seats_left > 0) return seatMessages(qualified, seats, now);
  if (row.waitlist_open) {
    return result(
      { ...qualified, node: "n_waitlist", last_question_node: "n_waitlist" },
      [
        {
          kind: "buttons",
          body: t(
            qualified,
            "{{child_name}} ke {{class_label}} mein abhi sabhi seats bhar gayi hain. Hum aapka naam waitlist mein jod sakte hain, aur seat khali hote hi sabse pehle aapko batayenge.",
            "All seats in {{class_label}} are currently filled for {{child_name}}. We can add your name to the waitlist and tell you first as soon as a seat opens up.",
            seats,
          ),
          buttons:
            state.language === "en"
              ? [
                  { id: "waitlist_yes", title: "Join waitlist" },
                  { id: "call_me", title: "Counselor call" },
                  { id: "no_thanks", title: "No thanks" },
                ]
              : [
                  { id: "waitlist_yes", title: "Waitlist mein jodein" },
                  { id: "call_me", title: "Counselor call" },
                  { id: "no_thanks", title: "Zaroorat nahi" },
                ],
        },
      ],
    );
  }
  return result(
    { ...clearFollowup(qualified), node: "n_no_seats", crm_status: "Not available" },
    [
      {
        kind: "text",
        body: t(
          qualified,
          "{{child_name}} ke {{class_label}} mein is session ke liye admissions band ho chuke hain. Agle session ki jaankari milte hi hum aapko yahin batayenge. Dhanyavaad.",
          "Admissions for {{class_label}} are closed for this session. We will update you here when details for the next session are available. Thank you.",
          seats,
        ),
      },
    ],
  );
}

function resolveVisitPool(now: Date, offered: VisitSlot[] | undefined, external: VisitSlot[] | undefined) {
  if (external?.length) return external;
  if (offered?.length) return offered;
  return upcomingVisitSlots(now, 3);
}

function askVisitSlots(state: SchoolState, now: Date, visitSlots?: VisitSlot[]): SchoolResult {
  const slots = resolveVisitPool(now, undefined, visitSlots).slice(0, 3);
  if (!slots.length) return handover(state, now, "No campus visit slots left");
  const lang = state.language;
  const messages: OutMessage[] = [];
  if (state.visit_slot || state.visits.length) {
    const previous =
      state.visits.map((v) => v.label).filter(Boolean).join(", ") || state.visit_slot;
    messages.push({
      kind: "text",
      body: t(
        state,
        `Pehle se booked: ${previous}.\nAap ek aur campus visit bhi book kar sakte hain — neeche naya slot chunein.`,
        `Already booked: ${previous}.\nYou can book another campus visit too — pick a new slot below.`,
        DEFAULT_SEATS,
      ),
    });
  }
  messages.push({
    kind: "list",
    body:
      lang === "en"
        ? "Please choose from the available campus visit slots."
        : "Available campus visit slots mein se chunein.",
    button: lang === "en" ? "Choose slot" : "Slot chunein",
    section: "Campus visit",
    rows: slots.map((slot) => ({ id: slot.id, title: slot.title[lang] })),
  });
  return result(
    {
      ...clearFollowup(state),
      node: "n_visit_slots",
      last_question_node: "n_visit_slots",
      offered_slots: slots,
      fallback_count: 0,
    },
    messages,
  );
}

function confirmVisit(
  state: SchoolState,
  slotId: string,
  now: Date,
  visitSlots?: VisitSlot[],
): SchoolResult {
  const pool = [
    ...resolveVisitPool(now, state.offered_slots, visitSlots),
    ...upcomingVisitSlots(now, 12),
  ];
  const slot = pool.find((item) => item.id === slotId);
  if (!slot) return askVisitSlots(state, now, visitSlots);
  const lang = state.language;
  const label = slot.title[lang] || slot.title.hinglish || slot.title.en;
  // In-memory reserve only for generated fallback slots (tests / no DB).
  if (slotId.startsWith("slot_")) reserveSlot(slot.id);
  const visits = [...(state.visits || []).filter((v) => v.id !== slot.id), { id: slot.id, label, at: slot.at }];
  const next: SchoolState = {
    ...clearFollowup(state),
    node: "n_visit_confirmed",
    last_question_node: "n_visit_confirmed",
    visit_slot_id: slot.id,
    visit_slot: label,
    visit_at: slot.at,
    visit_reminders: [],
    visit_done: false,
    visits,
    offered_slots: [],
    crm_status: "Visit booked",
    fallback_count: 0,
    paused: false,
  };
  const effects: Effect[] = [
    { type: "alert_counselor", reason: "Campus visit booked" },
  ];
  if (!slotId.startsWith("slot_")) {
    effects.unshift({ type: "reserve_visit", slotId: slot.id });
  }
  return result(
    next,
    [
      {
        kind: "text",
        body: t(
          next,
          "Pakka! {{child_name}} ka campus visit {{visit_slot}} ko confirm hai.",
          "Confirmed! {{child_name}}'s campus visit is booked for {{visit_slot}}.",
          DEFAULT_SEATS,
        ),
      },
      {
        kind: "location",
        latitude: SCHOOL.latitude,
        longitude: SCHOOL.longitude,
        name: SCHOOL.name,
        address: `${SCHOOL.area}, ${SCHOOL.city}`,
      },
      {
        kind: "text",
        body: t(
          next,
          "Saath laayein:\n1. Bacche ka birth certificate\n2. Aadhaar card (bacche aur parents ka)\n3. Purane school ki TC (agar ho)\n\nEk aur visit book karna ho to 'campus visit' ya menu se aage badhein.",
          "Please bring:\n1. Child's birth certificate\n2. Aadhaar card (child and parents)\n3. Previous school TC (if any)\n\nTo book another visit, send menu and choose campus visit again.",
          DEFAULT_SEATS,
        ),
      },
    ],
    effects,
  );
}

function handover(state: SchoolState, now: Date, reason: string): SchoolResult {
  const open = isOfficeOpen(now);
  const body = open
    ? t(
        state,
        "Hamari admission counselor {{counselor_name}} aaj {{callback_window}} aapko call karengi. Koi khaas sawal ho to yahin likh dijiye.",
        "Our admission counselor {{counselor_name}} will call you today between 5 and 6 PM. Feel free to write any specific question here.",
        DEFAULT_SEATS,
      )
    : t(
        state,
        "Abhi hamara office band hai. Counselor {{counselor_name}} kal subah 10 baje tak aapko call karengi. Koi khaas sawal ho to yahin likh dijiye.",
        "Our office is closed right now. Counselor {{counselor_name}} will call you by 10 AM tomorrow. Feel free to write any specific question here.",
        DEFAULT_SEATS,
      );
  return result(
    {
      ...clearFollowup(state),
      node: "n_counselor_handover",
      paused: true,
      crm_status: "Handover",
      fallback_count: 0,
    },
    [{ kind: "text", body }],
    [{ type: "alert_counselor", reason }],
  );
}

function optOut(state: SchoolState): SchoolResult {
  return result(
    {
      ...clearFollowup(state),
      node: "n_optout",
      opt_out: true,
      paused: false,
      crm_status: "Opted out",
      followup_due: "",
    },
    [
      {
        kind: "text",
        body: t(
          state,
          "Samajh gaye. Ab aapko admission ke messages nahi bheje jayenge. Dhanyavaad.",
          "Understood. You will no longer receive admission messages from us. Thank you.",
          DEFAULT_SEATS,
        ),
      },
    ],
  );
}

function later(state: SchoolState, now: Date): SchoolResult {
  const anchor = now.toISOString();
  return result(
    {
      ...state,
      node: "n_later",
      paused: false,
      crm_status: "Follow-up",
      followup_kind: "standard",
      followup_step: 0,
      followup_anchor: anchor,
      followup_due: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000).toISOString(),
    },
    [
      {
        kind: "text",
        body: t(
          state,
          "Theek hai ji. Hum 3 din baad ek baar yaad dilayenge. Jab bhi zaroorat ho, yahin message kar dijiye.",
          "No problem. We will send one reminder in 3 days. Message us here whenever you need anything.",
          DEFAULT_SEATS,
        ),
      },
    ],
  );
}

function notInterested(state: SchoolState): SchoolResult {
  return result(
    { ...clearFollowup(state), node: "n_not_interested", crm_status: "Not interested", paused: false },
    [
      {
        kind: "text",
        body: t(
          state,
          "Theek hai, dhanyavaad {{parent_name}}. Aage kabhi admission ki jaankari chahiye to yahin message kar dijiye.",
          "Understood, thank you {{parent_name}}. Message us here anytime if you need admission details later.",
          DEFAULT_SEATS,
        ),
      },
    ],
  );
}

function fallback(state: SchoolState, now: Date): SchoolResult {
  const count = state.fallback_count + 1;
  if (count >= FALLBACK_MAX) return handover({ ...state, fallback_count: count }, now, "Could not understand the reply");
  const last = state.node === "n_fallback" ? state.last_question_node : state.node;
  return result(
    { ...state, node: "n_fallback", last_question_node: last || "n_class", fallback_count: count },
    [
      {
        kind: "buttons",
        body: t(
          state,
          "Maaf kijiye, main ye samajh nahi paaya. Kripya neeche diye option chunein, ya counselor se baat karein.",
          "Sorry, I could not understand that. Please choose an option below, or talk to our counselor.",
          DEFAULT_SEATS,
        ),
        buttons:
          state.language === "en"
            ? [
                { id: "repeat_question", title: "Ask again" },
                { id: "call_me", title: "Talk to counselor" },
              ]
            : [
                { id: "repeat_question", title: "Phir se poochein" },
                { id: "call_me", title: "Counselor se baat" },
              ],
      },
    ],
  );
}

function unsupported(state: SchoolState, now: Date, visitSlots?: VisitSlot[]): SchoolResult {
  const note = t(
    state,
    "Aapka message mila. Abhi main sirf text aur buttons samajh sakta hoon. Kripya neeche se option chunein, ya 'counselor' likhein to hamari team aapse baat karegi.",
    "We received your message. Right now I can only understand text and buttons. Please choose an option below, or type 'counselor' and our team will talk to you.",
    DEFAULT_SEATS,
  );
  if (state.paused) {
    const held = handover(state, now, "Parent sent media during handover");
    return result(state, [{ kind: "text", body: note }, ...held.messages], []);
  }
  const back = state.last_question_node || state.node || "n_class";
  const again = renderQuestion({ ...state, node: back }, now, DEFAULT_SEATS, visitSlots);
  return result(again.state, [{ kind: "text", body: note }, ...again.messages], again.effects);
}

function renderQuestion(state: SchoolState, now: Date, seats: SeatRow[], visitSlots?: VisitSlot[]): SchoolResult {
  switch (state.node) {
    case "n_meta_welcome":
      return askLanguage(state);
    case "n_justdial_template":
    case "n_outbound_template":
      return askJustdial(state);
    case "n_class":
      return askClass(state);
    case "n_child_name":
      return askChildName(state, false);
    case "n_name_retry":
      return askChildName(state, true);
    case "n_area":
      return askArea(state, seats);
    case "n_area_other":
      return askAreaOther(state);
    case "n_next_action":
      return result(withPostQualification(state, now), [nextActionMessage(state, seats)]);
    case "n_waitlist":
      return afterSeatCheck({ ...state, seats_left: 0 }, seats.map((row) =>
        row.class_key === state.class_key ? { ...row, seats_left: 0, waitlist_open: true } : row,
      ), now);
    case "n_visit_slots":
      return askVisitSlots(state, now, visitSlots);
    case "n_form":
      return formLink(state, now);
    case "n_fallback":
      return fallback({ ...state, fallback_count: Math.max(0, state.fallback_count - 1) }, now);
    default:
      return askClass(state);
  }
}

function formLink(state: SchoolState, now: Date): SchoolResult {
  return result(
    {
      ...clearFollowup(state),
      node: "n_form",
      last_question_node: "n_form",
      crm_status: "Form sent",
      form_due: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
      form_reminder_sent: false,
      fallback_count: 0,
    },
    [
      {
        kind: "text",
        body: t(
          state,
          "Is link par {{child_name}} ki details bhar dijiye. Form submit hote hi counselor {{counselor_name}} aapse sampark karengi.\n\n{{form_link}}",
          "Please fill in {{child_name}}'s details using this link. Counselor {{counselor_name}} will contact you as soon as the form is submitted.\n\n{{form_link}}",
          DEFAULT_SEATS,
        ),
      },
    ],
  );
}

function formSubmitted(state: SchoolState): SchoolResult {
  return result(
    { ...clearFollowup(state), node: "n_form_submitted", crm_status: "Form filled", form_reminder_sent: true },
    [
      {
        kind: "text",
        body: t(
          state,
          "Form mil gaya. Dhanyavaad {{parent_name}}. Counselor {{counselor_name}} aapse jaldi sampark karengi.",
          "We have received the form. Thank you {{parent_name}}. Counselor {{counselor_name}} will contact you shortly.",
          DEFAULT_SEATS,
        ),
      },
    ],
    [{ type: "alert_counselor", reason: "Enquiry form submitted" }],
  );
}

function onName(state: SchoolState, text: string, seats: SeatRow[], now: Date): SchoolResult {
  const name = validChildName(text);
  if (name) {
    return askArea({ ...state, child_name: name, name_retries: 0, fallback_count: 0 }, seats);
  }
  if (state.node === "n_name_retry" && state.name_retries >= NAME_MAX_RETRIES) {
    return handover(state, now, "Child name not understood");
  }
  return askChildName({ ...state, name_retries: state.name_retries + 1 }, true);
}

function onAreaText(state: SchoolState, text: string, seats: SeatRow[], now: Date): SchoolResult {
  const area = validAreaText(text);
  if (!area) return fallback(state, now);
  return afterSeatCheck(
    { ...state, area_key: "other", area_text: area, bus_route: "pending", fallback_count: 0 },
    seats,
    now,
  );
}

const DONE_WORDS = ["done", "submitted", "form done", "bhar diya", "ho gaya", "hogaya", "bhej diya"];

function isFormDone(text: string) {
  const n = text.trim().toLowerCase().replace(/\s+/g, " ");
  return DONE_WORDS.some((word) => n === word || n.includes(word));
}

function choicesFor(state: SchoolState, now: Date, visitSlots?: VisitSlot[]): Choice[] | null {
  const lang = state.language;
  const yesLater =
    lang === "en"
      ? [
          { id: "yes_details", title: "Yes, send details" },
          { id: "later", title: "Later" },
          { id: "stop", title: "STOP" },
        ]
      : [
          { id: "yes_details", title: "Haan, details dein" },
          { id: "later", title: "Baad mein" },
          { id: "stop", title: "STOP" },
        ];
  switch (state.node) {
    case "n_meta_welcome":
      return [
        { id: "lang_hinglish", title: "Hindi" },
        { id: "lang_en", title: "English" },
      ];
    case "n_justdial_template":
      return lang === "en"
        ? [
            { id: "yes_details", title: "Yes" },
            { id: "later", title: "Not now" },
            { id: "stop", title: "STOP" },
          ]
        : [
            { id: "yes_details", title: "Haan" },
            { id: "later", title: "Abhi nahi" },
            { id: "stop", title: "STOP" },
          ];
    case "n_outbound_template":
      return yesLater;
    case "n_reengage":
      return lang === "en"
        ? [
            { id: "resume", title: "Yes, continue" },
            { id: "later", title: "Later" },
            { id: "stop", title: "STOP" },
          ]
        : [
            { id: "resume", title: "Haan, aage badhein" },
            { id: "later", title: "Baad mein" },
            { id: "stop", title: "STOP" },
          ];
    case "n_class":
      return CLASS_ROWS[lang];
    case "n_area":
      return AREA_ROWS[lang];
    case "n_next_action":
      return lang === "en"
        ? [
            { id: "book_visit", title: "Book campus visit" },
            { id: "call_me", title: "Counselor call" },
            { id: "enquiry_form", title: "Enquiry form" },
          ]
        : [
            { id: "book_visit", title: "Campus visit book" },
            { id: "call_me", title: "Counselor call" },
            { id: "enquiry_form", title: "Enquiry form" },
          ];
    case "n_waitlist":
      return lang === "en"
        ? [
            { id: "waitlist_yes", title: "Join waitlist" },
            { id: "call_me", title: "Counselor call" },
            { id: "no_thanks", title: "No thanks" },
          ]
        : [
            { id: "waitlist_yes", title: "Waitlist mein jodein" },
            { id: "call_me", title: "Counselor call" },
            { id: "no_thanks", title: "Zaroorat nahi" },
          ];
    case "n_visit_slots": {
      const pool = resolveVisitPool(now, state.offered_slots, visitSlots).slice(0, 3);
      return pool.map((slot) => ({ id: slot.id, title: slot.title[lang] }));
    }
    case "n_visit_confirmed":
    case "n_visit_reminder":
      return lang === "en"
        ? [
            { id: "coming", title: "Yes, we will come" },
            { id: "reschedule", title: "Reschedule" },
            { id: "book_visit", title: "Book another visit" },
          ]
        : [
            { id: "coming", title: "Haan, aa rahe hain" },
            { id: "reschedule", title: "Reschedule karna hai" },
            { id: "book_visit", title: "Aur visit book" },
          ];
    case "n_noshow":
      return lang === "en"
        ? [
            { id: "new_slot", title: "Share new slot" },
            { id: "no_need", title: "Not needed" },
          ]
        : [
            { id: "new_slot", title: "Naya slot dein" },
            { id: "no_need", title: "Zaroorat nahi" },
          ];
    case "n_followup_d3":
      return lang === "en"
        ? [
            { id: "yes_details", title: "Yes, send details" },
            { id: "not_now", title: "Not now" },
            { id: "stop", title: "STOP" },
          ]
        : [
            { id: "yes_details", title: "Haan, details dein" },
            { id: "not_now", title: "Abhi nahi" },
            { id: "stop", title: "STOP" },
          ];
    case "n_followup_d7":
      return lang === "en"
        ? [
            { id: "yes_details", title: "Yes, send details" },
            { id: "no_need", title: "Not needed" },
          ]
        : [
            { id: "yes_details", title: "Haan, details dein" },
            { id: "no_need", title: "Zaroorat nahi" },
          ];
    case "n_post_visit":
      return lang === "en"
        ? [
            { id: "great", title: "Very good" },
            { id: "okay", title: "It was okay" },
            { id: "talk", title: "Talk to counselor" },
          ]
        : [
            { id: "great", title: "Bahut achha" },
            { id: "okay", title: "Theek tha" },
            { id: "talk", title: "Counselor se baat" },
          ];
    case "n_post_visit_okay":
      return lang === "en"
        ? [
            { id: "talk", title: "Talk to counselor" },
            { id: "no_questions", title: "No questions" },
          ]
        : [
            { id: "talk", title: "Counselor se baat" },
            { id: "no_questions", title: "Koi sawal nahi" },
          ];
    case "n_fallback":
      return lang === "en"
        ? [
            { id: "repeat_question", title: "Ask again" },
            { id: "call_me", title: "Talk to counselor" },
          ]
        : [
            { id: "repeat_question", title: "Phir se poochein" },
            { id: "call_me", title: "Counselor se baat" },
          ];
    default:
      return null;
  }
}

function isVisitSlotChoice(id: string, state: SchoolState, visitSlots?: VisitSlot[]) {
  if (id.startsWith("slot_")) return true;
  if (state.offered_slots.some((slot) => slot.id === id)) return true;
  if (visitSlots?.some((slot) => slot.id === id)) return true;
  return false;
}

function onChoice(
  state: SchoolState,
  id: string,
  now: Date,
  seats: SeatRow[],
  visitSlots?: VisitSlot[],
): SchoolResult {
  if (id === "stop") return optOut(state);
  if (id === "lang_hinglish") return askClass({ ...state, language: "hinglish" });
  if (id === "lang_en") return askClass({ ...state, language: "en" });
  if (id === "yes_details" || id === "resume") {
    if (id === "resume" && state.last_question_node && state.last_question_node !== "n_reengage") {
      return renderQuestion({ ...state, node: state.last_question_node, fallback_count: 0 }, now, seats, visitSlots);
    }
    return askClass(state);
  }
  if (id === "later" || id === "not_now") return later(state, now);
  if (id === "no_need" || id === "no_thanks") return notInterested(state);
  if (id === "call_me" || id === "talk") return handover(state, now, "Parent asked for a counselor");
  if (id === "repeat_question") {
    const back = state.last_question_node || "n_class";
    return renderQuestion({ ...state, node: back }, now, seats, visitSlots);
  }
  if (CLASS_ROWS.en.some((row) => row.id === id)) {
    return askChildName({ ...state, class_key: id, crm_status: "Replied", fallback_count: 0 }, false);
  }
  if (id === "other_area") return askAreaOther({ ...state, fallback_count: 0 });
  if (AREA_ROWS.en.some((row) => row.id === id)) {
    return afterSeatCheck(
      { ...state, area_key: id, area_text: "", bus_route: "", fallback_count: 0 },
      seats,
      now,
    );
  }
  if (id === "book_visit" || id === "new_slot") return askVisitSlots(state, now, visitSlots);
  if (id === "enquiry_form") return formLink(state, now);
  if (id === "waitlist_yes") {
    return result(
      { ...clearFollowup(state), node: "n_waitlist_done", crm_status: "Waitlisted" },
      [
        {
          kind: "text",
          body: t(
            state,
            "{{child_name}} ka naam {{class_label}} ki waitlist mein jod diya gaya hai. Seat khali hote hi hum aapko yahin message karenge.",
            "{{child_name}} has been added to the {{class_label}} waitlist. We will message you here as soon as a seat opens.",
            seats,
          ),
        },
      ],
    );
  }
  if (isVisitSlotChoice(id, state, visitSlots)) {
    // Multiple visits allowed — keep previous bookings; only reschedule releases.
    return confirmVisit(state, id, now, visitSlots);
  }
  if (id === "coming") {
    return result(
      { ...state, node: "n_visit_coming", crm_status: "Visit booked" },
      [
        {
          kind: "text",
          body: t(state, "Dhanyavaad. Milte hain!", "Thank you. See you soon!", seats),
        },
      ],
    );
  }
  if (id === "reschedule") {
    const prevId = state.visit_slot_id;
    if (prevId?.startsWith("slot_")) releaseSlot(prevId);
    const effects: Effect[] = [{ type: "alert_counselor", reason: "Campus visit reschedule requested" }];
    if (prevId && !prevId.startsWith("slot_")) {
      effects.unshift({ type: "release_visit", slotId: prevId });
    }
    return result(
      {
        ...clearFollowup(state),
        node: "n_visit_reschedule",
        visit_slot_id: "",
        visit_at: "",
        visit_slot: "",
        crm_status: "Reschedule requested",
      },
      [
        {
          kind: "text",
          body: t(
            state,
            "Koi baat nahi. Counselor {{counselor_name}} aapko naye slot ke liye call karengi. Naya slot chahiye to 'new slot' / menu se campus visit phir book kar sakte hain.",
            "No problem. Counselor {{counselor_name}} will call you to arrange a new slot. Or send menu and book another campus visit yourself.",
            seats,
          ),
        },
      ],
      effects,
    );
  }
  if (id === "great") {
    return result(
      { ...state, node: "n_post_visit_great", crm_status: "Visit done, interested", visit_done: true },
      [
        {
          kind: "text",
          body: t(
            state,
            "Ye sunkar bahut achha laga. Admission process aage badhane ke liye counselor {{counselor_name}} aapse sampark karengi.",
            "Glad to hear that. Counselor {{counselor_name}} will get in touch to take the admission process forward.",
            seats,
          ),
        },
      ],
      [{ type: "alert_counselor", reason: "Visit feedback: very good" }],
    );
  }
  if (id === "okay") {
    return result(
      { ...state, node: "n_post_visit_okay", last_question_node: "n_post_visit_okay", visit_done: true },
      [
        {
          kind: "buttons",
          body: t(
            state,
            "Aapke feedback ke liye shukriya. Kya koi sawal baaki hai jo aap counselor se poochna chahenge?",
            "Thank you for your feedback. Is there anything you would like to ask our counselor?",
            seats,
          ),
          buttons:
            state.language === "en"
              ? [
                  { id: "talk", title: "Talk to counselor" },
                  { id: "no_questions", title: "No questions" },
                ]
              : [
                  { id: "talk", title: "Counselor se baat" },
                  { id: "no_questions", title: "Koi sawal nahi" },
                ],
        },
      ],
    );
  }
  if (id === "no_questions") {
    return result(
      { ...clearFollowup(state), node: "n_closing_thanks" },
      [
        {
          kind: "text",
          body: t(
            state,
            "Dhanyavaad {{parent_name}}. Jab bhi zaroorat ho, yahin message kar dijiye.",
            "Thank you {{parent_name}}. Message us here whenever you need anything.",
            seats,
          ),
        },
      ],
    );
  }
  return fallback(state, now);
}

function entry(state: SchoolState, text: string, source: SchoolSource | undefined, now: Date, seats: SeatRow[]) {
  const tagged = { ...state, source_tag: sourceTag(source, state.source_tag) };
  if (source === "justdial") return askJustdial(tagged);
  const choices = [
    { id: "yes_details", title: "yes" },
    { id: "later", title: "later" },
    { id: "lang_hinglish", title: "hindi" },
    { id: "lang_en", title: "english" },
  ];
  const id = matchChoice(text, choices);
  if (id) return onChoice(tagged, id, now, seats);
  return askLanguage(tagged);
}

function alias(node: string, text: string) {
  const n = text.trim().toLowerCase().replace(/\s+/g, " ");
  if (node === "n_meta_welcome") {
    if (["hindi", "hinglish", "hi"].includes(n)) return "lang_hinglish";
    if (["english", "en"].includes(n)) return "lang_en";
  }
  if (["n_justdial_template", "n_outbound_template", "n_followup_d3", "n_followup_d7"].includes(node)) {
    if (["yes", "y", "haan", "han", "ha", "haa"].includes(n)) return "yes_details";
  }
  if (node === "n_visit_confirmed" || node === "n_visit_reminder" || node === "n_visit_coming") {
    if (["coming", "haan, aa rahe hain", "yes, we will come"].includes(n)) return "coming";
    if (["reschedule", "reschedule karna hai"].includes(n)) return "reschedule";
    if (
      ["book_visit", "book another visit", "aur visit book", "campus visit", "new slot", "new_slot"].includes(n) ||
      n.includes("campus visit") ||
      n.includes("another visit")
    ) {
      return "book_visit";
    }
  }
  return null;
}

function resting(state: SchoolState, seats: SeatRow[]): SchoolResult {
  if (state.node === "n_visit_confirmed" || state.node === "n_visit_coming") {
    return result(state, [
      {
        kind: "text",
        body: t(
          state,
          "{{child_name}} ka campus visit {{visit_slot}} ko confirm hai. Reschedule ke liye neeche likhein ya counselor se baat karein.",
          "{{child_name}}'s campus visit is confirmed for {{visit_slot}}. Message us here if you need to reschedule.",
          seats,
        ),
      },
    ]);
  }
  if (state.node === "n_later") return askClass(state);
  return result(state, [
    {
      kind: "text",
      body: t(
        state,
        "Dhanyavaad {{parent_name}}. Jab bhi zaroorat ho, yahin message kar dijiye, ya menu likh kar shuru karein.",
        "Thank you {{parent_name}}. Message us here whenever you need anything, or send menu to start again.",
        seats,
      ),
    },
  ]);
}

export function schoolTurn(
  prior: SchoolState | null | undefined,
  input: TurnInput,
  now: Date,
  options?: { seats?: SeatRow[]; visitSlots?: VisitSlot[] },
): SchoolResult {
  const seats = options?.seats || DEFAULT_SEATS;
  const visitSlots = options?.visitSlots;
  let state = prior?.flow === "school" ? { ...emptySchoolState(input.profileName), ...prior } : emptySchoolState(input.profileName);
  if ((!state.parent_name || state.parent_name === "Sir/Madam") && input.profileName) {
    const nextName = parentNameFromProfile(input.profileName);
    if (nextName !== "Sir/Madam") state = { ...state, parent_name: nextName };
  }
  if (!state.node) state = { ...state, source_tag: sourceTag(input.source, state.source_tag) };
  // Keep visit history when hydrating older contexts that only had a single booking.
  if ((!state.visits || !state.visits.length) && state.visit_slot_id) {
    state = {
      ...state,
      visits: [{ id: state.visit_slot_id, label: state.visit_slot, at: state.visit_at }],
    };
  }

  const text = (input.text || "").trim();
  const isMedia = Boolean(input.messageType && MEDIA_TYPES.has(input.messageType));

  if (state.opt_out && !isMenuText(text)) return optOut(state);
  if (isMedia) return unsupported(state, now, visitSlots);
  if (!text) return result(state, []);
  if (isStopText(text)) return optOut(state);
  if (isAgentText(text)) return handover(state, now, "Parent asked for a counselor");
  if (isMenuText(text)) return askClass({ ...state, opt_out: false, paused: false });
  if (state.paused) {
    return result(state, [
      {
        kind: "text",
        body: t(
          state,
          "Counselor {{counselor_name}} aapse sampark karengi. Bot abhi ruka hua hai. Shuru karne ke liye menu likhein.",
          "Counselor {{counselor_name}} will contact you. The bot is paused. Send menu to start again.",
          seats,
        ),
      },
    ]);
  }

  if (!state.node) return entry(state, text, input.source, now, seats);

  if (state.node === "n_child_name" || state.node === "n_name_retry") return onName(state, text, seats, now);
  if (state.node === "n_area_other") return onAreaText(state, text, seats, now);
  if (state.node === "n_form" && isFormDone(text)) return formSubmitted(state);
  if (state.node === "n_later") return askClass(clearFollowup(state));
  if (state.node === "n_visit_confirmed" || state.node === "n_visit_coming") {
    const choices = choicesFor({ ...state, node: "n_visit_confirmed" }, now, visitSlots) || [];
    const id = matchChoice(text, choices) || alias(state.node, text);
    if (id) return onChoice(state, id, now, seats, visitSlots);
    return resting(state, seats);
  }

  const choices = choicesFor(state, now, visitSlots);
  if (!choices) return resting(state, seats);
  const id = matchChoice(text, choices) || alias(state.node, text);
  if (!id) {
    if (state.node === "n_visit_confirmed") return resting(state, seats);
    return fallback(state, now);
  }
  return onChoice(state, id, now, seats, visitSlots);
}

function followupTemplate(name: string, state: SchoolState): SchoolResult["template"] {
  if (name === "visit_reminder_v1") return { name, params: [state.parent_name, state.child_name || "your child", state.visit_slot] };
  if (name === "noshow_reschedule_v1") return { name, params: [state.parent_name, state.child_name || "your child"] };
  return { name, params: [state.parent_name] };
}

function markReminder(state: SchoolState, code: string, node: string): SchoolState {
  const visit_reminders = state.visit_reminders.includes(code) ? state.visit_reminders : [...state.visit_reminders, code];
  return { ...state, visit_reminders, node, last_question_node: node };
}

/** Scheduled follow-ups and visit reminders. Returns null when nothing is due. */
export function schoolTick(state: SchoolState, now: Date): SchoolResult | null {
  if (state.flow !== "school" || !state.node) return null;
  if (state.opt_out) {
    if (state.followup_due || state.form_due) return result(clearFollowup({ ...state, form_due: "" }), []);
    return null;
  }

  const visitNodes = ["n_visit_confirmed", "n_visit_reminder", "n_visit_coming"];
  if (state.visit_at && !state.visit_done && visitNodes.includes(state.node)) {
    const visitAt = new Date(state.visit_at);
    const d1 = istAt(visitAt, 18, 0, -1);
    const d0 = istAt(visitAt, 9, 0, 0);
    const noshowAt = istAt(visitAt, 18, 0, 0);
    const sent = new Set(state.visit_reminders);
    if (now.getTime() >= noshowAt.getTime() && !sent.has("noshow") && state.node !== "n_visit_coming") {
      const next = markReminder(state, "noshow", "n_noshow");
      const lang = state.language;
      return result(
        next,
        [
          {
            kind: "buttons",
            body: t(
              state,
              "Namaste {{parent_name}},\n\nAaj {{child_name}} ke campus visit ke liye aap nahi aa paaye. Koi baat nahi, kya hum naya slot bata dein?",
              "Hello {{parent_name}},\n\nWe missed you at {{child_name}}'s campus visit today. No problem, shall we share a new slot?",
              DEFAULT_SEATS,
            ),
            buttons:
              lang === "en"
                ? [
                    { id: "new_slot", title: "Share new slot" },
                    { id: "no_need", title: "Not needed" },
                  ]
                : [
                    { id: "new_slot", title: "Naya slot dein" },
                    { id: "no_need", title: "Zaroorat nahi" },
                  ],
          },
        ],
        [],
        followupTemplate("noshow_reschedule_v1", state),
      );
    }
    if (now.getTime() >= d0.getTime() && now.getTime() < visitAt.getTime() && !sent.has("d0")) {
      return visitReminder(markReminder(state, "d0", "n_visit_reminder"));
    }
    if (now.getTime() >= d1.getTime() && now.getTime() < d0.getTime() && !sent.has("d1")) {
      return visitReminder(markReminder(state, "d1", "n_visit_reminder"));
    }
  }

  if (state.node === "n_form" && state.form_due && !state.form_reminder_sent && now.getTime() >= new Date(state.form_due).getTime()) {
    const next: SchoolState = { ...state, form_reminder_sent: true, node: "n_reengage", last_question_node: "n_form" };
    return result(
      next,
      [
        {
          kind: "buttons",
          body: t(
            state,
            "Namaste {{parent_name}}, {{child_name}} ka enquiry form abhi adhoora hai. Kya jahan chhoda tha wahin se aage badhein?\n\n{{form_link}}",
            "Hello {{parent_name}}, the enquiry form for {{child_name}} is still incomplete. Shall we continue from where we left off?\n\n{{form_link}}",
            DEFAULT_SEATS,
          ),
          buttons:
            state.language === "en"
              ? [
                  { id: "resume", title: "Yes, continue" },
                  { id: "later", title: "Later" },
                  { id: "stop", title: "STOP" },
                ]
              : [
                  { id: "resume", title: "Haan, aage badhein" },
                  { id: "later", title: "Baad mein" },
                  { id: "stop", title: "STOP" },
                ],
        },
      ],
      [],
      followupTemplate("reengage_24h_v1", state),
    );
  }

  if (!state.followup_due || state.paused) {
    if (state.paused && state.followup_due) return result(clearFollowup(state), []);
    return null;
  }
  if (now.getTime() < new Date(state.followup_due).getTime()) return null;

  const standardNodes = ["n_later", "n_followup_d3"];
  const postNodes = ["n_next_action"];
  if (state.followup_kind === "standard" && !standardNodes.includes(state.node)) return result(clearFollowup(state), []);
  if (state.followup_kind === "post_qualification" && !postNodes.includes(state.node)) return result(clearFollowup(state), []);

  if (state.followup_kind === "standard" && state.followup_step === 0) {
    const anchor = state.followup_anchor ? new Date(state.followup_anchor).getTime() : now.getTime();
    const next: SchoolState = {
      ...state,
      node: "n_followup_d3",
      last_question_node: "n_followup_d3",
      followup_step: 1,
      followup_due: new Date(anchor + 7 * 24 * 60 * 60 * 1000).toISOString(),
      crm_status: "Follow-up",
    };
    const lang = state.language;
    return result(
      next,
      [
        {
          kind: "buttons",
          body: t(
            state,
            "Namaste {{parent_name}},\n\nAapne Vidya Niketan School ke admission ke baare mein poochha tha. Kya hum seat aur fee ki details bhej dein?",
            "Hello {{parent_name}},\n\nYou had asked about admissions at Vidya Niketan School. Shall we send you the seat availability and fee details?",
            DEFAULT_SEATS,
          ),
          buttons:
            lang === "en"
              ? [
                  { id: "yes_details", title: "Yes, send details" },
                  { id: "not_now", title: "Not now" },
                  { id: "stop", title: "STOP" },
                ]
              : [
                  { id: "yes_details", title: "Haan, details dein" },
                  { id: "not_now", title: "Abhi nahi" },
                  { id: "stop", title: "STOP" },
                ],
        },
      ],
      [],
      followupTemplate("followup_d3_v1", state),
    );
  }

  if (state.followup_kind === "standard" && state.followup_step >= 1 && state.node === "n_followup_d3") {
    const next: SchoolState = {
      ...clearFollowup(state),
      node: "n_followup_d7",
      last_question_node: "n_followup_d7",
      crm_status: "Cold",
    };
    const lang = state.language;
    return result(
      next,
      [
        {
          kind: "buttons",
          body: t(
            state,
            "Namaste {{parent_name}},\n\nYe Vidya Niketan School ki taraf se hamara aakhri reminder hai. Admission ki jaankari chahiye to neeche tap karein, warna hum aapko aur message nahi bhejenge.",
            "Hello {{parent_name}},\n\nThis is our last reminder from Vidya Niketan School. Tap below if you would like admission details, otherwise we will not message you again.",
            DEFAULT_SEATS,
          ),
          buttons:
            lang === "en"
              ? [
                  { id: "yes_details", title: "Yes, send details" },
                  { id: "no_need", title: "Not needed" },
                ]
              : [
                  { id: "yes_details", title: "Haan, details dein" },
                  { id: "no_need", title: "Zaroorat nahi" },
                ],
        },
      ],
      [],
      followupTemplate("followup_d7_v1", state),
    );
  }

  if (state.followup_kind === "post_qualification" && state.followup_step === 0 && state.node === "n_next_action") {
    const anchor = state.followup_anchor ? new Date(state.followup_anchor).getTime() : now.getTime();
    const next: SchoolState = {
      ...state,
      followup_step: 1,
      followup_due: new Date(anchor + 2 * 24 * 60 * 60 * 1000).toISOString(),
    };
    return result(next, [
      {
        kind: "text",
        body: t(
          state,
          "Namaste {{parent_name}}, {{child_name}} ke liye campus visit book karna chahenge? Neeche se option chunein ya 'counselor' likhein.",
          "Hello {{parent_name}}, would you like to book a campus visit for {{child_name}}? Choose an option or type 'counselor'.",
          DEFAULT_SEATS,
        ),
      },
      nextActionMessage(next, DEFAULT_SEATS),
    ]);
  }

  if (state.followup_kind === "post_qualification" && state.followup_step >= 1 && state.node === "n_next_action") {
    const next: SchoolState = {
      ...clearFollowup(state),
      node: "n_reengage",
      last_question_node: "n_next_action",
      crm_status: "Cold",
    };
    const lang = state.language;
    return result(
      next,
      [
        {
          kind: "buttons",
          body: t(
            state,
            "Namaste {{parent_name}},\n\nVidya Niketan School ki aapki admission enquiry abhi adhoori hai. Kya jahan chhoda tha wahin se aage badhein?",
            "Hello {{parent_name}},\n\nYour admission enquiry with Vidya Niketan School is still incomplete. Shall we continue from where we left off?",
            DEFAULT_SEATS,
          ),
          buttons:
            lang === "en"
              ? [
                  { id: "resume", title: "Yes, continue" },
                  { id: "later", title: "Later" },
                  { id: "stop", title: "STOP" },
                ]
              : [
                  { id: "resume", title: "Haan, aage badhein" },
                  { id: "later", title: "Baad mein" },
                  { id: "stop", title: "STOP" },
                ],
        },
      ],
      [],
      followupTemplate("reengage_24h_v1", state),
    );
  }

  return result(clearFollowup(state), []);
}

function visitReminder(state: SchoolState): SchoolResult {
  const lang = state.language;
  return result(
    state,
    [
      {
        kind: "buttons",
        body: t(
          state,
          "Namaste {{parent_name}},\n\nReminder: {{child_name}} ka campus visit {{visit_slot}} ko Vidya Niketan School, Vijay Nagar mein hai.\n\nSaath laayein: birth certificate, Aadhaar card aur purane school ki TC (agar ho).",
          "Hello {{parent_name}},\n\nReminder: {{child_name}}'s campus visit is on {{visit_slot}} at Vidya Niketan School, Vijay Nagar.\n\nPlease bring: birth certificate, Aadhaar card and previous school TC (if any).",
          DEFAULT_SEATS,
        ),
        buttons:
          lang === "en"
            ? [
                { id: "coming", title: "Yes, we will come" },
                { id: "reschedule", title: "Reschedule" },
              ]
            : [
                { id: "coming", title: "Haan, aa rahe hain" },
                { id: "reschedule", title: "Reschedule karna hai" },
              ],
      },
    ],
    [],
    followupTemplate("visit_reminder_v1", state),
  );
}

