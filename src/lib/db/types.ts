/** App DB types (replaces @prisma/client). Dates may arrive as ISO strings from PostgREST. */

export type Locale = "en" | "hi";
export type LeadSource = "ctwa" | "organic" | "referral" | "admin";
export type BotState =
  | "NEW"
  | "AWAITING_LANGUAGE"
  | "AWAITING_NAME"
  | "AWAITING_CITY"
  | "SHOWING_SLOTS"
  | "AWAITING_SLOT"
  | "SEAT_HELD"
  | "AWAITING_PAYMENT"
  | "PAID"
  | "REMINDER_SENT"
  | "ATTENDED"
  | "NO_SHOW"
  | "CLOSED";

export type EnrollmentStatus =
  | "held"
  | "pending_payment"
  | "paid"
  | "cancelled"
  | "expired"
  | "attended"
  | "no_show";

export type PaymentStatus = "created" | "pending" | "paid" | "failed" | "expired" | "refunded";
export type AttendanceStatus = "unknown" | "present" | "absent";
export type RewardStatus = "pending" | "approved" | "paid" | "rejected";
export type MessageDirection = "inbound" | "outbound";

export type Json = Record<string, unknown> | unknown[] | string | number | boolean | null;

export type AdminUser = {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
};

export type DemoSlot = {
  id: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  timezone: string;
  capacity: number;
  heldCount: number;
  paidCount: number;
  joinUrl: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type Lead = {
  id: string;
  waId: string;
  profileName: string | null;
  name: string | null;
  city: string | null;
  locale: Locale;
  source: LeadSource;
  ctwaClid: string | null;
  referralCode: string;
  referredById: string | null;
  botState: BotState;
  botContext: Json;
  lastInboundAt: Date | null;
  lastOutboundAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  crmStatus: string;
  optOut: boolean;
  optIn: boolean;
  childName: string | null;
  classKey: string | null;
  areaKey: string | null;
  areaText: string | null;
  busRoute: string | null;
  visitSlotId: string | null;
  visitAt: Date | null;
  sourceTag: string;
  counselor: string | null;
  botPaused: boolean;
  followupCount: number;
};

export type SchoolSeat = {
  id: string;
  classKey: string;
  labelHinglish: string;
  labelEn: string;
  totalSeats: number;
  filledSeats: number;
  waitlistOpen: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type VisitSlotRow = {
  id: string;
  label: string;
  startsAt: Date;
  capacity: number;
  booked: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type BusRouteRow = {
  id: string;
  areaKey: string;
  areaLabel: string;
  routeName: string;
  createdAt: Date;
  updatedAt: Date;
};

export type MediaAsset = {
  id: string;
  kind: string;
  filename: string;
  storagePath: string;
  publicUrl: string | null;
  mimeType: string;
  bytes: number | null;
  uploadedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type Campaign = {
  id: string;
  name: string;
  templateId: string;
  status: string;
  total: number;
  sent: number;
  delivered: number;
  readCount: number;
  replied: number;
  stops: number;
  batchSize: number;
  createdBy: string | null;
  startedAt: Date | null;
  finishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CampaignSend = {
  id: string;
  campaignId: string;
  leadId: string;
  waId: string;
  status: string;
  error: string | null;
  waMessageId: string | null;
  sentAt: Date | null;
  createdAt: Date;
};

export type Enrollment = {
  id: string;
  leadId: string;
  slotId: string;
  status: EnrollmentStatus;
  holdExpiresAt: Date | null;
  amountPaise: number;
  paymentReminders: number;
  classReminders: number;
  paidAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type Payment = {
  id: string;
  leadId: string;
  enrollmentId: string;
  provider: string;
  amountPaise: number;
  currency: string;
  status: PaymentStatus;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  razorpayLinkId: string | null;
  paymentLinkUrl: string | null;
  rawPayload: Json | null;
  paidAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type Attendance = {
  id: string;
  leadId: string;
  enrollmentId: string;
  status: AttendanceStatus;
  markedAt: Date | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ReferralReward = {
  id: string;
  earnerLeadId: string;
  sourceLeadId: string;
  amountPaise: number;
  status: RewardStatus;
  note: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type MessageLog = {
  id: string;
  leadId: string | null;
  waId: string;
  direction: MessageDirection;
  waMessageId: string | null;
  type: string;
  body: string | null;
  payload: Json | null;
  createdAt: Date;
};

export type AppSetting = {
  key: string;
  value: Json;
  updatedAt: Date;
};

/** Coerce PostgREST date strings into Date on known fields. */
export function asDate(value: unknown): Date {
  if (value instanceof Date) return value;
  if (typeof value === "string" || typeof value === "number") return new Date(value);
  return new Date(0);
}

export function asDateOrNull(value: unknown): Date | null {
  if (value == null) return null;
  return asDate(value);
}

export function mapLead(row: Record<string, unknown>): Lead {
  return {
    id: String(row.id),
    waId: String(row.waId),
    profileName: (row.profileName as string | null) ?? null,
    name: (row.name as string | null) ?? null,
    city: (row.city as string | null) ?? null,
    locale: (row.locale as Locale) || "en",
    source: (row.source as LeadSource) || "organic",
    ctwaClid: (row.ctwaClid as string | null) ?? null,
    referralCode: String(row.referralCode),
    referredById: (row.referredById as string | null) ?? null,
    botState: (row.botState as BotState) || "NEW",
    botContext: (row.botContext as Json) ?? {},
    lastInboundAt: asDateOrNull(row.lastInboundAt),
    lastOutboundAt: asDateOrNull(row.lastOutboundAt),
    createdAt: asDate(row.createdAt),
    updatedAt: asDate(row.updatedAt),
    crmStatus: String(row.crmStatus || "New"),
    optOut: Boolean(row.optOut),
    optIn: row.optIn === undefined || row.optIn === null ? true : Boolean(row.optIn),
    childName: (row.childName as string | null) ?? null,
    classKey: (row.classKey as string | null) ?? null,
    areaKey: (row.areaKey as string | null) ?? null,
    areaText: (row.areaText as string | null) ?? null,
    busRoute: (row.busRoute as string | null) ?? null,
    visitSlotId: (row.visitSlotId as string | null) ?? null,
    visitAt: asDateOrNull(row.visitAt),
    sourceTag: String(row.sourceTag || "ORGANIC"),
    counselor: (row.counselor as string | null) ?? null,
    botPaused: Boolean(row.botPaused),
    followupCount: Number(row.followupCount ?? 0),
  };
}

export function mapSchoolSeat(row: Record<string, unknown>): SchoolSeat {
  return {
    id: String(row.id),
    classKey: String(row.classKey),
    labelHinglish: String(row.labelHinglish),
    labelEn: String(row.labelEn),
    totalSeats: Number(row.totalSeats ?? 0),
    filledSeats: Number(row.filledSeats ?? 0),
    waitlistOpen: Boolean(row.waitlistOpen),
    createdAt: asDate(row.createdAt),
    updatedAt: asDate(row.updatedAt),
  };
}

export function mapVisitSlotRow(row: Record<string, unknown>): VisitSlotRow {
  return {
    id: String(row.id),
    label: String(row.label),
    startsAt: asDate(row.startsAt),
    capacity: Number(row.capacity ?? 6),
    booked: Number(row.booked ?? 0),
    isActive: row.isActive === undefined ? true : Boolean(row.isActive),
    createdAt: asDate(row.createdAt),
    updatedAt: asDate(row.updatedAt),
  };
}

export function mapBusRoute(row: Record<string, unknown>): BusRouteRow {
  return {
    id: String(row.id),
    areaKey: String(row.areaKey),
    areaLabel: String(row.areaLabel),
    routeName: String(row.routeName),
    createdAt: asDate(row.createdAt),
    updatedAt: asDate(row.updatedAt),
  };
}

export function mapMediaAsset(row: Record<string, unknown>): MediaAsset {
  return {
    id: String(row.id),
    kind: String(row.kind),
    filename: String(row.filename),
    storagePath: String(row.storagePath),
    publicUrl: (row.publicUrl as string | null) ?? null,
    mimeType: String(row.mimeType || "application/pdf"),
    bytes: row.bytes == null ? null : Number(row.bytes),
    uploadedBy: (row.uploadedBy as string | null) ?? null,
    createdAt: asDate(row.createdAt),
    updatedAt: asDate(row.updatedAt),
  };
}

export function mapCampaign(row: Record<string, unknown>): Campaign {
  return {
    id: String(row.id),
    name: String(row.name),
    templateId: String(row.templateId),
    status: String(row.status || "queued"),
    total: Number(row.total ?? 0),
    sent: Number(row.sent ?? 0),
    delivered: Number(row.delivered ?? 0),
    readCount: Number(row.readCount ?? 0),
    replied: Number(row.replied ?? 0),
    stops: Number(row.stops ?? 0),
    batchSize: Number(row.batchSize ?? 100),
    createdBy: (row.createdBy as string | null) ?? null,
    startedAt: asDateOrNull(row.startedAt),
    finishedAt: asDateOrNull(row.finishedAt),
    createdAt: asDate(row.createdAt),
    updatedAt: asDate(row.updatedAt),
  };
}

export function mapCampaignSend(row: Record<string, unknown>): CampaignSend {
  return {
    id: String(row.id),
    campaignId: String(row.campaignId),
    leadId: String(row.leadId),
    waId: String(row.waId),
    status: String(row.status || "queued"),
    error: (row.error as string | null) ?? null,
    waMessageId: (row.waMessageId as string | null) ?? null,
    sentAt: asDateOrNull(row.sentAt),
    createdAt: asDate(row.createdAt),
  };
}

export function mapDemoSlot(row: Record<string, unknown>): DemoSlot {
  return {
    id: String(row.id),
    title: String(row.title),
    startsAt: asDate(row.startsAt),
    endsAt: asDate(row.endsAt),
    timezone: String(row.timezone || "Asia/Kolkata"),
    capacity: Number(row.capacity ?? 1),
    heldCount: Number(row.heldCount ?? 0),
    paidCount: Number(row.paidCount ?? 0),
    joinUrl: (row.joinUrl as string | null) ?? null,
    isActive: Boolean(row.isActive),
    createdAt: asDate(row.createdAt),
    updatedAt: asDate(row.updatedAt),
  };
}

export function mapEnrollment(row: Record<string, unknown>): Enrollment {
  return {
    id: String(row.id),
    leadId: String(row.leadId),
    slotId: String(row.slotId),
    status: row.status as EnrollmentStatus,
    holdExpiresAt: asDateOrNull(row.holdExpiresAt),
    amountPaise: Number(row.amountPaise ?? 9900),
    paymentReminders: Number(row.paymentReminders ?? 0),
    classReminders: Number(row.classReminders ?? 0),
    paidAt: asDateOrNull(row.paidAt),
    cancelledAt: asDateOrNull(row.cancelledAt),
    createdAt: asDate(row.createdAt),
    updatedAt: asDate(row.updatedAt),
  };
}

export function mapPayment(row: Record<string, unknown>): Payment {
  return {
    id: String(row.id),
    leadId: String(row.leadId),
    enrollmentId: String(row.enrollmentId),
    provider: String(row.provider || "razorpay"),
    amountPaise: Number(row.amountPaise),
    currency: String(row.currency || "INR"),
    status: row.status as PaymentStatus,
    razorpayOrderId: (row.razorpayOrderId as string | null) ?? null,
    razorpayPaymentId: (row.razorpayPaymentId as string | null) ?? null,
    razorpayLinkId: (row.razorpayLinkId as string | null) ?? null,
    paymentLinkUrl: (row.paymentLinkUrl as string | null) ?? null,
    rawPayload: (row.rawPayload as Json | null) ?? null,
    paidAt: asDateOrNull(row.paidAt),
    createdAt: asDate(row.createdAt),
    updatedAt: asDate(row.updatedAt),
  };
}

export function mapAdminUser(row: Record<string, unknown>): AdminUser {
  return {
    id: String(row.id),
    email: String(row.email),
    passwordHash: String(row.passwordHash),
    name: String(row.name),
    createdAt: asDate(row.createdAt),
    updatedAt: asDate(row.updatedAt),
  };
}

export function mapMessageLog(row: Record<string, unknown>): MessageLog {
  return {
    id: String(row.id),
    leadId: (row.leadId as string | null) ?? null,
    waId: String(row.waId),
    direction: row.direction as MessageDirection,
    waMessageId: (row.waMessageId as string | null) ?? null,
    type: String(row.type || "text"),
    body: (row.body as string | null) ?? null,
    payload: (row.payload as Json | null) ?? null,
    createdAt: asDate(row.createdAt),
  };
}

export function mapReferralReward(row: Record<string, unknown>): ReferralReward {
  return {
    id: String(row.id),
    earnerLeadId: String(row.earnerLeadId),
    sourceLeadId: String(row.sourceLeadId),
    amountPaise: Number(row.amountPaise ?? 5000),
    status: row.status as RewardStatus,
    note: (row.note as string | null) ?? null,
    createdAt: asDate(row.createdAt),
    updatedAt: asDate(row.updatedAt),
  };
}
