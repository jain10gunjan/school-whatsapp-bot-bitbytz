"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

type Props = {
  enrollmentId: string;
  token: string;
  orderId: string;
  amountPaise: number;
  keyId: string;
  customerName: string;
  customerContact: string;
  description: string;
};

function loadScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

export function RazorpayCheckout(props: Props) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function openCheckout() {
    setBusy(true);
    setError("");
    const ready = await loadScript();
    if (!ready || !window.Razorpay) {
      setError("Could not load Razorpay Checkout");
      setBusy(false);
      return;
    }

    const rzp = new window.Razorpay({
      key: props.keyId,
      amount: props.amountPaise,
      currency: "INR",
      name: "Vidya Niketan School",
      description: props.description,
      order_id: props.orderId,
      prefill: {
        name: props.customerName,
        contact: props.customerContact.replace(/\D/g, "").slice(-10),
      },
      theme: { color: "#2f6f5e" },
      handler: async (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        const res = await fetch("/api/pay/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            enrollmentId: props.enrollmentId,
            token: props.token,
            ...response,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(json.error || "Payment verification failed");
          setBusy(false);
          return;
        }
        router.push(`/pay/${props.enrollmentId}?t=${encodeURIComponent(props.token)}&paid=1`);
        router.refresh();
      },
      modal: {
        ondismiss: () => setBusy(false),
      },
    });

    rzp.open();
    setBusy(false);
  }

  useEffect(() => {
    // Auto-open payment window once
    void openCheckout();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mt-6 space-y-3">
      <button
        type="button"
        disabled={busy}
        onClick={openCheckout}
        className="bf-btn-primary w-full px-4 py-3 text-sm disabled:opacity-60"
      >
        {busy ? "Opening Razorpay…" : "Pay ₹99 securely"}
      </button>
      {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
      <p className="text-xs text-[var(--muted)]">
        Payments are processed by Razorpay. This page verifies the payment signature before confirming
        your seat.
      </p>
    </div>
  );
}
