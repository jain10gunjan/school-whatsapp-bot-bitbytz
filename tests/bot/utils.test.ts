import { describe, expect, it } from "vitest";
import { formatInrFromPaise, parseWaId, randomReferralCode } from "@/lib/utils";

describe("utils", () => {
  it("formats paise as INR", () => {
    expect(formatInrFromPaise(9900)).toContain("99");
  });

  it("strips non-digits from wa id", () => {
    expect(parseWaId("+91 98765-43210")).toBe("919876543210");
  });

  it("builds referral codes", () => {
    expect(randomReferralCode(8)).toHaveLength(8);
  });
});
