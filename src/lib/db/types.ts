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
