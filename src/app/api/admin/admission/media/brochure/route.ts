import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { latestBrochure, uploadPdfToStorage } from "@/lib/db/queries/media";

const MAX_BYTES = 16 * 1024 * 1024;

export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const brochure = await latestBrochure().catch(() => null);
  return NextResponse.json({ brochure });
}

export async function POST(req: Request) {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Expected multipart form" }, { status: 400 });
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "file required" }, { status: 400 });
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    return NextResponse.json({ error: "Only PDF allowed" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "PDF max 16MB" }, { status: 400 });

  const bytes = Buffer.from(await file.arrayBuffer());
  const asset = await uploadPdfToStorage({
    kind: "brochure",
    filename: file.name || "Brochure.pdf",
    bytes,
    uploadedBy: admin.id,
  });

  return NextResponse.json({ ok: true, brochure: asset });
}
