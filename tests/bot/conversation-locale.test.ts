import { describe, expect, it } from "vitest";
import { t } from "@/lib/i18n/messages";

describe("messages (English only)", () => {
  it("always returns English copy with name + location", () => {
    expect(t("en").askNameLocation.toLowerCase()).toContain("name");
    expect(t("en").askNameLocation.toLowerCase()).toContain("location");
    expect(t("hi").askNameLocation).toBe(t("en").askNameLocation);
    expect(t("en").welcome()).toContain("Welcome");
  });
});
