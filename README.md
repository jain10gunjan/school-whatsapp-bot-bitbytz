# Bank Fincorp — WhatsApp CTWA Live Demo Bot

₹99 Live Demo Class enrollment over WhatsApp Cloud API, with Razorpay payment links, seat holds, reminders (node-cron), Hindi/English copy, and an admin dashboard (Prisma + Postgres).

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

### 1. Supabase Postgres

This app uses **Prisma on Supabase Postgres** (not Supabase Auth / JS client).

1. Open [Supabase](https://supabase.com/dashboard) → your project → **Settings → Database**.
2. Copy connection strings into `.env.local`:
   - **`DATABASE_URL`** — **Transaction** pooler (port `6543`, user often `postgres.<project-ref>`). Append `?pgbouncer=true&connection_limit=1`.
   - **`DIRECT_URL`** — **Direct** connection (port `5432`, host `db.<project-ref>.supabase.co`). Append `?sslmode=require`.
3. Replace the password with the database password (reset it in the same settings page if needed). URL-encode special characters.

```bash
cp .env.example .env.local
# Put DATABASE_URL + DIRECT_URL in BOTH .env (Prisma CLI) and .env.local (Next.js)
npm install
npx prisma db push
npm run db:seed
```

Prisma only loads **`.env`**, not `.env.local`. Keep `DATABASE_URL` and `DIRECT_URL` in sync in both files.

Seed admin: `admin` / `qwerty@123` (changeable in Admin → Settings)

Prisma creates tables in the `public` schema. You do **not** need Supabase RLS for the admin/bot server paths (they use the DB password / service connection).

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
