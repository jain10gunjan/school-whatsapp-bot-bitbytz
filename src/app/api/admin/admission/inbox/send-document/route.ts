import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/admin";
import { getLeadById, updateLeadFields } from "@/lib/db/queries/leads";
import { logOutboundManual } from "@/lib/db/queries/messages";
import { uploadPdfToStorage } from "@/lib/db/queries/media";
import { sendWhatsAppDocument } from "@/lib/whatsapp/client";

const MAX_BYTES = 16 * 1024 * 1024;

export async function POST(req: Request) {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Expected multipart form" }, { status: 400 });

  const leadId = String(form.get("leadId") || "");
  const caption = String(form.get("caption") || "Document");
  const file = form.get("file");
  if (!leadId || !(file instanceof File)) {
    return NextResponse.json({ error: "leadId and file required" }, { status: 400 });
  }
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    return NextResponse.json({ error: "Only PDF allowed" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "PDF max 16MB" }, { status: 400 });
  }

  const lead = await getLeadById(leadId);
  if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });

  const bytes = Buffer.from(await file.arrayBuffer());
  const asset = await uploadPdfToStorage({
    kind: "inbox_upload",
    filename: file.name || "document.pdf",
    bytes,
    uploadedBy: admin.id,
  });

  if (!asset.publicUrl) {
    return NextResponse.json({ error: "Upload succeeded but public URL missing" }, { status: 500 });
  }

  await updateLeadFields(lead.id, { botPaused: true, crmStatus: "Handover", counselor: "Neha" });

  const sent = await sendWhatsAppDocument(
    lead.waId,
    { link: asset.publicUrl, filename: asset.filename, caption },
    lead.id,
  );

  await logOutboundManual({
    leadId: lead.id,
    waId: lead.waId,
    type: "document",
    body: `${caption} (${asset.filename})`,
    waMessageId: sent.messageId || null,
  });

  return NextResponse.json({ ok: sent.ok, error: sent.error, asset });
}
