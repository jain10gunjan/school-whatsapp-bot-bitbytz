-- DEPRECATED for shared Bank Fincorp + Vidya Niketan hosts.
-- This file ALTERs the shared "Lead" table — do NOT run it again on db.10tracker.com.
-- Use 003_vn_isolated_tables.sql instead (VnLead / VnAdminUser / VnMessageLog).
-- Kept only for historical / single-tenant school DBs that already applied it.
--
-- Vidya Niketan Admission Desk — portable schema additions (legacy path).
-- Safe to re-run on a fresh Supabase project that already has Lead / MessageLog / AdminUser / AppSetting.
-- Run in SQL editor or: psql $DATABASE_URL -f supabase/migrations/001_admission_desk.sql

-- Extend Lead with admission CRM fields (botContext still holds flow state)
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "crmStatus" TEXT NOT NULL DEFAULT 'New';
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "optOut" BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "optIn" BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "childName" TEXT;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "classKey" TEXT;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "areaKey" TEXT;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "areaText" TEXT;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "busRoute" TEXT;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "visitSlotId" TEXT;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "visitAt" TIMESTAMPTZ;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "sourceTag" TEXT NOT NULL DEFAULT 'ORGANIC';
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "counselor" TEXT;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "botPaused" BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "followupCount" INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS "Lead_crmStatus_idx" ON "Lead" ("crmStatus");
CREATE INDEX IF NOT EXISTS "Lead_optOut_idx" ON "Lead" ("optOut");
CREATE INDEX IF NOT EXISTS "Lead_sourceTag_idx" ON "Lead" ("sourceTag");
CREATE INDEX IF NOT EXISTS "Lead_classKey_idx" ON "Lead" ("classKey");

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

CREATE TABLE IF NOT EXISTS "Campaign" (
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

CREATE TABLE IF NOT EXISTS "CampaignSend" (
  "id" TEXT PRIMARY KEY,
  "campaignId" TEXT NOT NULL REFERENCES "Campaign"("id") ON DELETE CASCADE,
  "leadId" TEXT NOT NULL REFERENCES "Lead"("id") ON DELETE CASCADE,
  "waId" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'queued',
  "error" TEXT,
  "waMessageId" TEXT,
  "sentAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE ("campaignId", "leadId")
);

CREATE INDEX IF NOT EXISTS "CampaignSend_campaignId_idx" ON "CampaignSend" ("campaignId");
CREATE INDEX IF NOT EXISTS "CampaignSend_status_idx" ON "CampaignSend" ("status");
