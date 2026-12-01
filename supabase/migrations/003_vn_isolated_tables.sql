-- Vidya Niketan isolated tables (same Supabase host OK).
-- Does NOT alter Bank Fincorp Lead / AdminUser / MessageLog / AppSetting.
-- Run this for school-whatsapp-bot. Bank project keeps using its original tables.

CREATE TABLE IF NOT EXISTS "VnAdminUser" (
  "id" TEXT PRIMARY KEY,
  "email" TEXT NOT NULL UNIQUE,
  "passwordHash" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "VnAppSetting" (
  "key" TEXT PRIMARY KEY,
  "value" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "VnLead" (
  "id" TEXT PRIMARY KEY,
  "waId" TEXT NOT NULL UNIQUE,
  "profileName" TEXT,
  "name" TEXT,
  "city" TEXT,
  "locale" TEXT NOT NULL DEFAULT 'en',
  "source" TEXT NOT NULL DEFAULT 'organic',
  "ctwaClid" TEXT,
  "referralCode" TEXT NOT NULL UNIQUE,
  "referredById" TEXT,
  "botState" TEXT NOT NULL DEFAULT 'NEW',
  "botContext" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "lastInboundAt" TIMESTAMPTZ,
  "lastOutboundAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "crmStatus" TEXT NOT NULL DEFAULT 'New',
  "optOut" BOOLEAN NOT NULL DEFAULT FALSE,
  "optIn" BOOLEAN NOT NULL DEFAULT TRUE,
  "childName" TEXT,
  "classKey" TEXT,
  "areaKey" TEXT,
  "areaText" TEXT,
  "busRoute" TEXT,
  "visitSlotId" TEXT,
  "visitAt" TIMESTAMPTZ,
  "sourceTag" TEXT NOT NULL DEFAULT 'ORGANIC',
  "counselor" TEXT,
  "botPaused" BOOLEAN NOT NULL DEFAULT FALSE,
  "followupCount" INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS "VnLead_botState_idx" ON "VnLead" ("botState");
CREATE INDEX IF NOT EXISTS "VnLead_crmStatus_idx" ON "VnLead" ("crmStatus");
CREATE INDEX IF NOT EXISTS "VnLead_optOut_idx" ON "VnLead" ("optOut");
CREATE INDEX IF NOT EXISTS "VnLead_sourceTag_idx" ON "VnLead" ("sourceTag");
CREATE INDEX IF NOT EXISTS "VnLead_classKey_idx" ON "VnLead" ("classKey");
CREATE INDEX IF NOT EXISTS "VnLead_visitSlotId_idx" ON "VnLead" ("visitSlotId");

CREATE TABLE IF NOT EXISTS "VnMessageLog" (
  "id" TEXT PRIMARY KEY,
  "leadId" TEXT REFERENCES "VnLead"("id") ON DELETE SET NULL,
  "waId" TEXT NOT NULL,
  "direction" TEXT NOT NULL,
  "waMessageId" TEXT UNIQUE,
  "type" TEXT NOT NULL DEFAULT 'text',
  "body" TEXT,
  "payload" JSONB,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "VnMessageLog_waId_createdAt_idx" ON "VnMessageLog" ("waId", "createdAt");
CREATE INDEX IF NOT EXISTS "VnMessageLog_leadId_idx" ON "VnMessageLog" ("leadId");

-- School ops tables (idempotent; safe if 001 already created them)
CREATE TABLE IF NOT EXISTS "SchoolSeat" (
  "id" TEXT PRIMARY KEY,
  "classKey" TEXT NOT NULL UNIQUE,
  "labelHinglish" TEXT NOT NULL,
  "labelEn" TEXT NOT NULL,
  "totalSeats" INTEGER NOT NULL DEFAULT 0,
  "filledSeats" INTEGER NOT NULL DEFAULT 0,
  "waitlistOpen" BOOLEAN NOT NULL DEFAULT TRUE,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "VisitSlot" (
  "id" TEXT PRIMARY KEY,
  "label" TEXT NOT NULL,
  "startsAt" TIMESTAMPTZ NOT NULL,
  "capacity" INTEGER NOT NULL DEFAULT 6,
  "booked" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "VisitSlot_startsAt_idx" ON "VisitSlot" ("startsAt");

CREATE TABLE IF NOT EXISTS "BusRoute" (
  "id" TEXT PRIMARY KEY,
  "areaKey" TEXT NOT NULL UNIQUE,
  "areaLabel" TEXT NOT NULL,
  "routeName" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "MediaAsset" (
  "id" TEXT PRIMARY KEY,
  "kind" TEXT NOT NULL,
  "filename" TEXT NOT NULL,
  "storagePath" TEXT NOT NULL,
  "publicUrl" TEXT,
  "mimeType" TEXT NOT NULL DEFAULT 'application/pdf',
  "bytes" INTEGER,
  "uploadedBy" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "MediaAsset_kind_idx" ON "MediaAsset" ("kind");

CREATE TABLE IF NOT EXISTS "VnCampaign" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "templateId" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'queued',
  "total" INTEGER NOT NULL DEFAULT 0,
  "sent" INTEGER NOT NULL DEFAULT 0,
  "delivered" INTEGER NOT NULL DEFAULT 0,
  "readCount" INTEGER NOT NULL DEFAULT 0,
  "replied" INTEGER NOT NULL DEFAULT 0,
  "stops" INTEGER NOT NULL DEFAULT 0,
  "batchSize" INTEGER NOT NULL DEFAULT 100,
  "createdBy" TEXT,
  "startedAt" TIMESTAMPTZ,
  "finishedAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "VnCampaignSend" (
  "id" TEXT PRIMARY KEY,
  "campaignId" TEXT NOT NULL REFERENCES "VnCampaign"("id") ON DELETE CASCADE,
  "leadId" TEXT NOT NULL REFERENCES "VnLead"("id") ON DELETE CASCADE,
  "waId" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'queued',
  "error" TEXT,
  "waMessageId" TEXT,
  "sentAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE ("campaignId", "leadId")
);

CREATE INDEX IF NOT EXISTS "VnCampaignSend_campaignId_idx" ON "VnCampaignSend" ("campaignId");
CREATE INDEX IF NOT EXISTS "VnCampaignSend_status_idx" ON "VnCampaignSend" ("status");
