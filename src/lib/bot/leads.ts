import type { Lead, LeadSource, Locale } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { randomReferralCode } from "@/lib/utils";

export async function findOrCreateLead(input: {
  waId: string;
  profileName?: string | null;
  source?: LeadSource;
  ctwaClid?: string | null;
  referralCode?: string | null;
}): Promise<Lead> {
  const existing = await prisma.lead.findUnique({ where: { waId: input.waId } });
  if (existing) {
    return prisma.lead.update({
      where: { id: existing.id },
      data: {
        profileName: input.profileName || existing.profileName,
        lastInboundAt: new Date(),
        ctwaClid: input.ctwaClid || existing.ctwaClid,
        source: input.ctwaClid && existing.source === "organic" ? "ctwa" : existing.source,
      },
    });
  }

  let referredById: string | undefined;
  if (input.referralCode) {
    const referrer = await prisma.lead.findUnique({ where: { referralCode: input.referralCode } });
    if (referrer && referrer.waId !== input.waId) {
      referredById = referrer.id;
    }
  }

  let code = randomReferralCode();
  for (let i = 0; i < 5; i++) {
    const clash = await prisma.lead.findUnique({ where: { referralCode: code } });
    if (!clash) break;
    code = randomReferralCode();
  }

  return prisma.lead.create({
    data: {
      waId: input.waId,
      profileName: input.profileName || undefined,
      source: input.ctwaClid ? "ctwa" : input.referralCode ? "referral" : input.source || "organic",
      ctwaClid: input.ctwaClid || undefined,
      referralCode: code,
      referredById,
      botState: "NEW",
      lastInboundAt: new Date(),
    },
  });
}

export async function setLeadState(
  leadId: string,
  botState: Lead["botState"],
  patch: { locale?: Locale; name?: string; city?: string; botContext?: object } = {},
) {
  return prisma.lead.update({
    where: { id: leadId },
    data: {
      botState,
      locale: patch.locale,
      name: patch.name,
      city: patch.city,
      botContext: patch.botContext as object | undefined,
    },
  });
}
