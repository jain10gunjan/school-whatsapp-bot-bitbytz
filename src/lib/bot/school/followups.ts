import { config } from "@/lib/config";
import { T } from "@/lib/db/tables";
import { mapLead, type Lead } from "@/lib/db/types";
import { supabase } from "@/lib/supabase/server";
import { schoolStateToLeadPatch, setLeadState } from "@/lib/bot/leads";
import { areaLabel } from "@/lib/bot/school/data";
import { coarseBotState, readSchoolState, schoolTick } from "@/lib/bot/school/flow";
import { acceptedSend, deliverSchoolMessage } from "@/lib/bot/school/send";
import { sendTemplate } from "@/lib/whatsapp/client";

function windowOpen(lead: Lead, now: Date) {
  if (!lead.lastInboundAt) return false;
  return now.getTime() - lead.lastInboundAt.getTime() < 24 * 60 * 60 * 1000;
}

/** Day-3 / day-7 follow-ups, form reminder, and campus-visit reminders. */
export async function runSchoolFollowups(now = new Date()) {
  const { data, error } = await supabase
    .from(T.Lead)
    .select("*")
    .contains("botContext", { flow: "school" })
    .limit(500);

  if (error) {
    console.error("[school] followup query failed", error.message);
    return { sent: 0 };
  }

  let sent = 0;
  for (const row of data || []) {
    const lead = mapLead(row as Record<string, unknown>);
    const state = readSchoolState(lead.botContext, lead.profileName);
    if (state.flow !== "school" || !state.node) continue;
    const result = schoolTick(state, now);
    if (!result) continue;

    const changed = JSON.stringify(result.state) !== JSON.stringify(state);
    if (!changed && result.messages.length === 0) continue;

    let delivered = true;
    if (result.messages.length) {
      if (windowOpen(lead, now)) {
        for (const message of result.messages) {
          const send = await deliverSchoolMessage(lead, message);
          if (!acceptedSend(send)) delivered = false;
        }
      } else if (result.template) {
        const languageCode = state.language === "en" ? "en" : config.school.hinglishTemplateLanguage;
        const send = await sendTemplate(
          lead.waId,
          result.template.name,
          languageCode,
          [
            {
              type: "body",
              parameters: result.template.params.map((text) => ({ type: "text", text: text || "-" })),
            },
          ],
          lead.id,
        );
        if (!acceptedSend(send)) delivered = false;
      } else {
        console.log("[school] skipped free-form follow-up outside 24h window", lead.waId);
      }
    }

    if (!delivered) continue;

    await setLeadState(lead.id, coarseBotState(result.state.node) as Lead["botState"], {
      ...schoolStateToLeadPatch(result.state),
      locale: result.state.language === "en" ? "en" : "hi",
      name: result.state.child_name || result.state.parent_name,
      city: result.state.area_text || areaLabel(result.state.area_key, result.state.language) || undefined,
    });
    if (result.messages.length) sent += 1;
  }

  return { sent };
}
