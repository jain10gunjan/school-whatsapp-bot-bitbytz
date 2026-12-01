# Vidya Niketan — WhatsApp admission bot + Admission Desk

Admission conversation for Vidya Niketan School (Vijay Nagar, Indore) on the WhatsApp Cloud API: Click-to-WhatsApp and JustDial entry, class and area qualification, seat check, brochure, campus-visit booking, counselor handover, follow-ups, and opt-out. Copy is Hinglish and English.

**Admission Desk** (admin UI): Overview, Leads, CSV import, Inbox (counselor reply + PDF), Seats/visits/routes, Bulk send campaigns, Templates, Brochure upload. Login: `/admin/login` (`admin` / `qwerty@123` after seed).

Portable Supabase setup: [`supabase/SETUP.md`](supabase/SETUP.md) — run `supabase/migrations/001_admission_desk.sql` then `002_storage_school_media.sql` on each new instance. App queries live under `src/lib/db/queries/`.

Dummy media (fallback if no Storage brochure):

- `public/school/Brochure_Fee_2027-28.pdf`
- `public/school/admissions-2027-28.png`

Template text for Meta: [`docs/TEMPLATES.md`](docs/TEMPLATES.md).

## Folder structure

```
prisma/
  schema.prisma          # Lead, Enrollment, Payment, Attendance, ReferralReward, …
  seed.ts                # admin / qwerty@123
src/
  app/
    api/webhooks/whatsapp|razorpay
    api/admin/…          # login, slots, attendance, rewards
    admin/…              # dashboard pages
    r/[code]             # referral deep-link → wa.me
  lib/
    bot/                 # conversation SM, seats, leads
    whatsapp/            # verify, client, process-webhook
    payments/            # Razorpay links + webhook
    cron/                # expire holds, payment & class reminders
    auth/                # AdminUser JWT cookie
    i18n/messages.ts     # en + hi
  instrumentation.ts     # starts node-cron in Node runtime
tests/
docs/TEMPLATES.md        # Meta template bodies to approve
```

## Prisma models (summary)

| Model | Role |
| --- | --- |
| `AdminUser` | Email/password admin |
| `Lead` | WhatsApp user + bot state + referral code / CTWA clid |
| `DemoSlot` | Class capacity, hold/paid counts, join URL |
| `Enrollment` | Seat hold → pending payment → paid / expired |
| `Payment` | Razorpay payment link + status |
| `Attendance` | Present / absent after class |
| `ReferralReward` | Created when a referred lead pays |
| `MessageLog` | Inbound/outbound audit |
| `AppSetting` | Pricing / hold minutes JSON |

Bot states: `NEW` → `AWAITING_LANGUAGE` → `AWAITING_NAME` → `AWAITING_CITY` → `AWAITING_SLOT` → `SEAT_HELD` / `AWAITING_PAYMENT` → `PAID` → `REMINDER_SENT` → `ATTENDED` / `NO_SHOW`.

Seat hold default: **15 minutes**. Amount default: **₹99** (`9900` paise).

## Setup

### 1. Supabase (HTTPS API)

This app uses **`@supabase/supabase-js` with the service role key** over HTTPS (not Prisma / not Postgres TCP). That works on Coolify without joining the DB Docker network.

1. Set in `.env.local` / Coolify:
   - **`NEXT_PUBLIC_SUPABASE_URL`** — e.g. `https://db.10tracker.com`
   - **`SUPABASE_SERVICE_ROLE_KEY`** — service_role JWT (server only)
2. Ensure tables already exist in `public` (from prior Prisma push) or create them from [`prisma/schema.prisma`](prisma/schema.prisma) once.
3. Run the atomic RPCs once in the Supabase SQL editor: [`supabase/rpc.sql`](supabase/rpc.sql)

```bash
cp .env.example .env.local
npm install
npm run db:seed
```

Seed admin: `admin` / `qwerty@123` (changeable in Admin → Settings)

Coolify production needs **only** the Supabase URL + service role (plus WhatsApp/Razorpay). No `DATABASE_URL` required.

### 2. Meta WhatsApp Cloud API

1. Create a Meta app → add **WhatsApp**.
2. Note **Phone number ID** and permanent **access token** → `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`.
3. App → WhatsApp → Configuration → **Webhook**:
   - Callback URL: `https://<your-host>/api/webhooks/whatsapp`
   - Verify token: same as `WHATSAPP_VERIFY_TOKEN`
   - Subscribe to `messages`
4. App secret → `WHATSAPP_APP_SECRET` (used for `x-hub-signature-256`).
5. Approve templates listed in [`docs/TEMPLATES.md`](docs/TEMPLATES.md).

### 3. Local tunnel (ngrok)

```bash
ngrok http 3000
```

Use the HTTPS URL for Meta + Razorpay webhooks. Set `NEXT_PUBLIC_APP_URL` to that URL while testing.

### 4. Razorpay

1. Create API keys → `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`.
2. Webhooks → URL `https://<host>/api/webhooks/razorpay`, secret → `RAZORPAY_WEBHOOK_SECRET`.
3. Enable events: `payment_link.paid` (and/or `payment.captured`).

Without keys, the bot still creates a **dev stub link** under `/pay/dev`.

### 5. Run

```bash
npm run dev
```

- Site: http://localhost:3000  
- Admin: http://localhost:3000/admin/login  
- Cron starts via `instrumentation.ts` (holds every 1m, payment reminders every 3m, class reminders every 5m). Set `DISABLE_CRON=1` to turn off.

```bash
npm test
npm run build
```

## Bot commands (guest)

- Language 1/2 → name → city → slot number  
- `slots` · `status` · `help` · `referral` · `hi`

## Implementation order delivered

1. Bot conversation + seat hold  
2. Razorpay payment links + webhook → enroll + referral reward  
3. Admin dashboard (leads, enrollments, payments, slots, rewards, attendance)
