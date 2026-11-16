import { redirect } from "next/navigation";
import { payUrl } from "@/lib/payments/tokens";
import { T } from "@/lib/db/tables";
import { supabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Legacy stub URL — redirect to signed secure checkout when possible. */
export default async function DevPayRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const { ref } = await searchParams;
  if (!ref) {
    return (
      <main className="mx-auto max-w-lg px-6 py-16">
        <h1 className="font-[family-name:var(--font-display)] text-3xl">Missing enrollment</h1>
      </main>
    );
  }

  const { data: enrollment } = await supabase.from(T.Enrollment).select("id").eq("id", ref).maybeSingle();
  if (!enrollment) {
    return (
      <main className="mx-auto max-w-lg px-6 py-16">
        <h1 className="font-[family-name:var(--font-display)] text-3xl">Enrollment not found</h1>
      </main>
    );
  }

  redirect(payUrl(ref, 15));
}
