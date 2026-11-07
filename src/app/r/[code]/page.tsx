import { redirect } from "next/navigation";

export default async function ReferralPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  // Deep-link placeholder: in production point this at a WhatsApp wa.me URL with prefilled text.
  const phone = process.env.NEXT_PUBLIC_WA_BUSINESS_NUMBER || "";
  if (phone) {
    const text = encodeURIComponent(`Hi! Referral ${code}`);
    redirect(`https://wa.me/${phone}?text=${text}`);
  }
  redirect("/");
}
