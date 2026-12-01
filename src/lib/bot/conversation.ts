import type { Lead } from "@/lib/db/types";
import { schoolStateToLeadPatch, setLeadState } from "@/lib/bot/leads";
import { areaLabel } from "@/lib/bot/school/data";
import {
  coarseBotState,
  readSchoolState,
  schoolTurn,
  type SchoolSource,
} from "@/lib/bot/school/flow";
import { alertCounselor, deliverSchoolMessage } from "@/lib/bot/school/send";
import {
  availableVisitSlotsForBot,
  releaseVisitSlotInDb,
  reserveVisitSlotInDb,
  seatsAsBotRows,
} from "@/lib/db/queries/seats";
import { resolveBrochureDocument } from "@/lib/db/queries/media";
import type { SendTextResult } from "@/lib/whatsapp/client";
import { replyToLead } from "@/lib/whatsapp/client";

export type InboundMeta = {
  messageType?: string;
  source?: SchoolSource;
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function areaCity(state: ReturnType<typeof readSchoolState>) {
  if (state.area_text) return state.area_text;
  return areaLabel(state.area_key, state.language) || undefined;
}

/** Vidya Niketan admission conversation. */
export async function handleInboundText(
  lead: Lead,
  text: string,
  meta: InboundMeta = {},
): Promise<SendTextResult> {
  if (lead.botPaused && !/^(menu|restart|start|shuru)$/i.test(text.trim())) {
    return replyToLead(
      lead,
      lead.locale === "en"
        ? "Counselor Neha will contact you. The bot is paused. Send menu to start again."
        : "Counselor Neha aapse sampark karengi. Bot abhi ruka hua hai. Shuru karne ke liye menu likhein.",
    );
  }

  const source = meta.source || (lead.ctwaClid || lead.source === "ctwa" ? "ctwa" : "organic");
  const [seats, visitSlots, brochure] = await Promise.all([
    seatsAsBotRows(),
    availableVisitSlotsForBot(new Date(), 3),
    resolveBrochureDocument(),
  ]);

  const prior = readSchoolState(lead.botContext, lead.profileName || lead.name);
  if (lead.optOut) prior.opt_out = true;
  if (lead.botPaused) prior.paused = true;
  if (lead.crmStatus) prior.crm_status = lead.crmStatus;

  const result = schoolTurn(
    prior,
    {
      text,
      messageType: meta.messageType,
      source,
      profileName: lead.profileName || lead.name,
    },
    new Date(),
    { seats, visitSlots: visitSlots.length ? visitSlots : undefined },
  );

  // Swap brochure path/link when flow attaches the static brochure document
  for (const message of result.messages) {
    if (message.kind === "document") {
      message.path = brochure.link || brochure.path;
      message.filename = brochure.filename;
      message.caption = brochure.caption[result.state.language];
    }
  }

  const admission = schoolStateToLeadPatch(result.state);
  const saved = await setLeadState(lead.id, coarseBotState(result.state.node) as Lead["botState"], {
    ...admission,
    locale: result.state.language === "en" ? "en" : "hi",
    name: result.state.child_name || result.state.parent_name,
    city: areaCity(result.state),
  });

  let last: SendTextResult = { ok: true };
  for (let i = 0; i < result.messages.length; i++) {
    if (i > 0) await sleep(500);
    last = await deliverSchoolMessage(saved, result.messages[i]);
  }

  for (const effect of result.effects) {
    if (effect.type === "reserve_visit") {
      try {
        await reserveVisitSlotInDb(effect.slotId);
      } catch (err) {
        console.error("[school] visit reserve failed", effect.slotId, err);
      }
    } else if (effect.type === "release_visit") {
      try {
        await releaseVisitSlotInDb(effect.slotId);
      } catch (err) {
        console.error("[school] visit release failed", effect.slotId, err);
      }
    } else if (effect.type === "alert_counselor") {
      try {
        await alertCounselor(saved, result.state, effect.reason);
      } catch (err) {
        console.error("[school] counselor alert failed", err);
      }
    }
  }

  return last;
}
