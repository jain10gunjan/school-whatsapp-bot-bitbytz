# Supabase setup (portable)

Use this checklist when moving to a new Supabase project. The app never hard-codes a project URL — only env vars.

## 1. Create project

1. Create a Supabase project (or self-hosted instance).
2. Copy **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
3. Copy **service_role** key → `SUPABASE_SERVICE_ROLE_KEY` (server only)

## 2. Isolated Vidya Niketan tables (recommended)

School app uses **its own** tables so it can share a Supabase host with Bank Fincorp without mixing data:

- `VnAdminUser`, `VnLead`, `VnMessageLog`
- `VnCampaign`, `VnCampaignSend`
- `SchoolSeat`, `VisitSlot`, `BusRoute`, `MediaAsset`

Never point school code at Bank `Lead` / `AdminUser` / `MessageLog`.

## 3. Admission migrations

In the SQL editor, run in order:

1. [`migrations/003_vn_isolated_tables.sql`](migrations/003_vn_isolated_tables.sql) ← required
2. [`migrations/002_storage_school_media.sql`](migrations/002_storage_school_media.sql)

**Do not run** [`migrations/001_admission_desk.sql`](migrations/001_admission_desk.sql) on a shared Bank Fincorp database — it alters the bank `Lead` table.

If storage policies fail on a restricted host, create a public bucket named `school-media` in the Storage UI instead.

## 4. Optional legacy RPCs

Only if you still use demo-class booking: [`rpc.sql`](rpc.sql)

## 5. Env

```bash
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_HOST
SUPABASE_SERVICE_ROLE_KEY=...
SUPABASE_STORAGE_BUCKET=school-media
SCHOOL_COUNSELOR_WHATSAPP=
SCHOOL_ENQUIRY_FORM_URL=https://school.example/enquiry
```

## 6. Seed

```bash
npm run db:seed
```

Creates admin `admin` / `qwerty@123`, default seats, bus routes, and sample visit slots.

## 7. Verify

```bash
npm run dev
# open http://localhost:3000/admin/login
```
