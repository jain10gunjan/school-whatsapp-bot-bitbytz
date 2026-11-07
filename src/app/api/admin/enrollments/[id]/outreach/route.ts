import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import {
  sendAdminReply,
  sendMeetLink,
  sendTenMinuteReminder,
} from "@/lib/admin/enrollment-outreach";

const schema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("reply"),
    body: z.string().min(1).max(3500),
  }),
  z.object({
    type: z.literal("meet_link"),
    joinUrl: z.string().url().optional(),
  }),
  z.object({
    type: z.literal("reminder"),
    joinUrl: z.string().url().optional(),
  }),
]);

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body", details: parsed.error.flatten() }, { status: 400 });
  }

  try {
    if (parsed.data.type === "reply") {
      const result = await sendAdminReply(id, parsed.data.body);
      if (!result.ok) {
        return NextResponse.json({ error: result.error || "Send failed" }, { status: 502 });
      }
      return NextResponse.json({ ok: true, messageId: result.messageId });
    }

    if (parsed.data.type === "meet_link") {
      const result = await sendMeetLink(id, parsed.data.joinUrl);
      if (!result.ok) {
        return NextResponse.json({ error: result.error || "Send failed" }, { status: 502 });
      }
      return NextResponse.json({ ok: true, messageId: result.messageId, joinUrl: result.joinUrl });
    }

    const result = await sendTenMinuteReminder(id, parsed.data.joinUrl);
    if (!result.ok) {
      return NextResponse.json({ error: result.error || "Send failed" }, { status: 502 });
    }
    return NextResponse.json({ ok: true, messageId: result.messageId, joinUrl: result.joinUrl });
  } catch (err) {
    const code = err instanceof Error ? err.message : "ERROR";
    if (code === "NOT_FOUND") return NextResponse.json({ error: "Enrollment not found" }, { status: 404 });
    if (code === "EMPTY_BODY") return NextResponse.json({ error: "Message is empty" }, { status: 400 });
    if (code === "NO_JOIN_URL") {
      return NextResponse.json({ error: "No meet/join link set for this slot" }, { status: 400 });
    }
    console.error("[admin outreach]", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
