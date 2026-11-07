import Link from "next/link";
import { config } from "@/lib/config";
import { formatInrFromPaise } from "@/lib/utils";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-between px-6 py-10">
      <header className="flex items-center justify-between">
        <div>
          <p className="bf-logo-mark text-2xl tracking-tight">
            <span className="bf-bank">Bank</span>
            <span className="bf-fincorp">fincorp</span>
          </p>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">
            Pan India Financial Solutions
          </p>
        </div>
        <Link
          href="/admin/login"
          className="rounded-lg border border-[var(--line)] bg-white px-3 py-1.5 text-sm font-medium text-[var(--muted)] shadow-sm transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
        >
          Admin
        </Link>
      </header>

      <section className="grid gap-10 py-16 md:grid-cols-[1.2fr_0.8fr] md:items-end">
        <div>
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
            WhatsApp Live Demo
          </p>
          <h1 className="text-5xl font-semibold leading-[1.05] tracking-tight text-[var(--ink)] md:text-6xl">
            Learn banking the practical way — for {formatInrFromPaise(config.demoAmountPaise)}.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-[var(--muted)]">
            Click-to-WhatsApp ads bring leads into a guided bot: language, profile, seat hold, Razorpay
            payment, and class reminders — Hindi + English.
          </p>
        </div>
        <div className="bf-card overflow-hidden">
          <div className="h-1.5 w-full" style={{ background: "var(--gradient-brand)" }} />
          <div className="p-6">
            <p className="text-sm text-[var(--muted)]">Ops console</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-[var(--primary)]">Admin dashboard</p>
            <p className="mt-3 text-sm text-[var(--muted)]">
              Leads, enrollments, payments, attendance, and referral rewards.
            </p>
            <Link href="/admin/login" className="bf-btn-primary mt-6 inline-flex px-4 py-2.5 text-sm">
              Sign in
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-[var(--line)] pt-6 text-sm text-[var(--muted)]">
        Webhooks: <code>/api/webhooks/whatsapp</code> · <code>/api/webhooks/razorpay</code>
      </footer>
    </main>
  );
}
