import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-between px-6 py-10">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-2xl font-bold tracking-tight text-[var(--primary)]">Vidya Niketan</p>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--muted)]">
            Admissions 2027-28 · Vijay Nagar, Indore
          </p>
        </div>
        <Link
          href="/admin/login"
          className="rounded-lg border border-[var(--line)] bg-white px-3 py-1.5 text-sm font-medium text-[var(--muted)] shadow-sm transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
        >
          Counselor Sign in
        </Link>
      </header>

      <section className="grid gap-10 py-16 md:grid-cols-[1.2fr_0.8fr] md:items-end">
        <div>
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
            Admissions on WhatsApp
          </p>
          <h1 className="text-5xl font-semibold leading-[1.05] tracking-tight text-[var(--ink)] md:text-6xl">
            Nursery to Class 8 admissions are open.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-[var(--muted)]">
            Parents message us on WhatsApp to check seats, book a campus visit, get the brochure
            and fee structure, and talk to our counselor — in Hinglish or English.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              className="inline-flex items-center gap-2 rounded-lg bg-[#0b7a63] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
              href="https://wa.me/919407577896?text=Hi%2C%20mujhe%20Vidya%20Niketan%20School%20mein%20admission%20ki%20details%20chahiye"
              target="_blank"
              rel="noreferrer"
            >
              Chat on WhatsApp
            </a>
            <Link
              href="/admin/login"
              className="inline-flex items-center rounded-lg border border-[var(--line)] bg-white px-5 py-3 text-sm font-semibold text-[var(--ink)] shadow-sm transition hover:border-[var(--primary)]"
            >
              Counselor dashboard
            </Link>
          </div>
        </div>
        <div className="bf-card overflow-hidden">
          <div className="h-1.5 w-full" style={{ background: "var(--gradient-brand)" }} />
          <div className="p-6">
            <p className="text-sm text-[var(--muted)]">Admission Desk</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-[var(--primary)]">
              Leads, seats & visits
            </p>
            <p className="mt-3 text-sm text-[var(--muted)]">
              Inbox, campus-visit slots, brochure PDF, CSV import and bulk send — all in one place.
            </p>
            <Link href="/admin/login" className="bf-btn-primary mt-6 inline-flex px-4 py-2.5 text-sm">
              Sign in
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-[var(--line)] pt-6 text-sm text-[var(--muted)]">
        WhatsApp webhook: <code>/api/webhooks/whatsapp</code> · Vidya Niketan School, Vijay Nagar,
        Indore
      </footer>
    </main>
  );
}
