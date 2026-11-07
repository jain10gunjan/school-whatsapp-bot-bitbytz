import { NextResponse } from "next/server";

/** Unsigned mark-paid is disabled. Use Razorpay Checkout + /api/pay/verify. */
export async function POST() {
  return NextResponse.json(
    {
      error:
        "Disabled. Pay via the signed /pay/[enrollmentId] Checkout window (Razorpay signature verified).",
    },
    { status: 403 },
  );
}
