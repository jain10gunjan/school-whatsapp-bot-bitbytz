import { notFound } from "next/navigation";
import { verifyPayToken } from "@/lib/payments/tokens";
import { getRazorpayPublicKey, hasRazorpayKeys } from "@/lib/payments/razorpay";
import { RazorpayCheckout } from "@/components/razorpay-checkout";
import { formatInrFromPaise } from "@/lib/utils";
import { T } from "@/lib/db/tables";
import { mapDemoSlot, mapEnrollment, mapLead, mapPayment } from "@/lib/db/types";
import { supabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function PayPage({
  params,
  searchParams,
}: {
  params: Promise<{ enrollmentId: string }>;
  searchParams: Promise<{ t?: string; paid?: string }>;
}) {
  const { enrollmentId } = await params;
  const { t, paid } = await searchParams;

  if (!verifyPayToken(t, enrollmentId)) {
    return (
      <main className="mx-auto max-w-lg px-6 py-16">
        <h1 className="font-[family-name:var(--font-display)] text-3xl">Link invalid or expired</h1>
        <p className="mt-3 text-[var(--muted)]">
          Ask for a new payment link on WhatsApp (reply <code>status</code> or book again).
        </p>
      </main>
    );
  }

  const { data } = await supabase
    .from(T.Enrollment)
    .select("*, lead:Lead(*), slot:DemoSlot(*), payments:Payment(*)")
    .eq("id", enrollmentId)
    .maybeSingle();
  if (!data) notFound();

  const r = data as Record<string, unknown>;
  const enrollment = {
    ...mapEnrollment(r),
    lead: mapLead(r.lead as Record<string, unknown>),
    slot: mapDemoSlot(r.slot as Record<string, unknown>),
    payments: Array.isArray(r.payments)
      ? (r.payments as Record<string, unknown>[])
          .map(mapPayment)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      : [],
  };

  const payment = enrollment.payments[0];
  const alreadyPaid = enrollment.status === "paid" || payment?.status === "paid" || paid === "1";

  if (alreadyPaid) {
    return (
      <main className="mx-auto max-w-lg px-6 py-16">
        <h1 className="font-[family-name:var(--font-display)] text-3xl text-[var(--accent)]">Payment confirmed</h1>
        <p className="mt-3 text-[var(--muted)]">
          You are enrolled in <strong>{enrollment.slot.title}</strong>. Our team will share the join
          link on WhatsApp before class.
        </p>
      </main>
    );
  }

  if (!hasRazorpayKeys() || !payment?.razorpayOrderId) {
    return (
      <main className="mx-auto max-w-lg px-6 py-16">
        <h1 className="font-[family-name:var(--font-display)] text-3xl">Payment unavailable</h1>
        <p className="mt-3 text-[var(--muted)]">
          Razorpay is not configured correctly. Contact support or reply <code>slots</code> on WhatsApp to
          try again.
        </p>
      </main>
    );
  }

  const raw = (payment.rawPayload || {}) as { hostedUrl?: string };

  return (
    <main className="mx-auto max-w-lg px-6 py-16">
      <p className="text-sm uppercase tracking-[0.15em] text-[var(--muted)]">Vidya Niketan School</p>
      <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl">Secure checkout</h1>
      <p className="mt-3 text-[var(--muted)]">{enrollment.slot.title}</p>
      <p className="mt-1 text-2xl font-[family-name:var(--font-display)]">
        {formatInrFromPaise(enrollment.amountPaise)}
      </p>
      <p className="mt-2 text-sm text-[var(--muted)]">
        Hold expires:{" "}
        {enrollment.holdExpiresAt
          ? enrollment.holdExpiresAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })
          : "soon"}
      </p>

      <RazorpayCheckout
        enrollmentId={enrollment.id}
        token={t!}
        orderId={payment.razorpayOrderId}
        amountPaise={enrollment.amountPaise}
        keyId={getRazorpayPublicKey()}
        customerName={enrollment.lead.name || enrollment.lead.profileName || "Guest"}
        customerContact={enrollment.lead.waId}
        description={`Live Demo — ${enrollment.slot.title}`}
      />

      {raw.hostedUrl ? (
        <p className="mt-4 text-sm text-[var(--muted)]">
          Prefer Razorpay hosted page?{" "}
          <a className="text-[var(--accent)] underline" href={raw.hostedUrl} target="_blank" rel="noreferrer">
            Open payment link
          </a>
        </p>
      ) : null}
    </main>
  );
}
