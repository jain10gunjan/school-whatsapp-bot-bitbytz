import { describe, expect, it } from "vitest";
import { t } from "@/lib/i18n/messages";

describe("i18n", () => {
  it("returns Hindi copy by default path", () => {
    expect(t("hi").askName).toContain("नाम");
  });

  it("returns English copy", () => {
    expect(t("en").askName.toLowerCase()).toContain("name");
  });
});
