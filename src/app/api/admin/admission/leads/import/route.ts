import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { importSheetLeads } from "@/lib/db/queries/leads";

const schema = z.object({
  consent: z.literal(true),
  rows: z
    .array(
      z.object({
        parentName: z.string(),
        phone: z.string(),
        classKey: z.string().optional(),
      }),
    )
    .min(1)
    .max(5000),
});

export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Body needs consent:true and rows[{parentName,phone,classKey?}]" },
      { status: 400 },
    );
  }

  const result = await importSheetLeads(parsed.data.rows);
  return NextResponse.json(result);
}
