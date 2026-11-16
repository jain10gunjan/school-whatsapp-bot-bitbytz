import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { T } from "@/lib/db/tables";
import { mapReferralReward } from "@/lib/db/types";
import { supabase } from "@/lib/supabase/server";

const schema = z.object({
  status: z.enum(["approved", "paid", "rejected"]),
  note: z.string().max(500).optional(),
});

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from(T.ReferralReward)
    .update({
      status: parsed.data.status,
      note: parsed.data.note,
      updatedAt: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json({ error: error?.message || "update_failed" }, { status: 500 });
  }

  return NextResponse.json({ reward: mapReferralReward(data as Record<string, unknown>) });
}
