import { describe, expect, it } from "vitest";
import { t } from "@/lib/i18n/messages";

describe("messages (English only)", () => {
  it("welcome / name+city / date flow copy", () => {
    expect(t("en").welcome()).toContain("Welcome");
    expect(t("en").askNameCity.toLowerCase()).toContain("name");
    expect(t("en").askNameCity.toLowerCase()).toContain("city");
    expect(t("en").askDate.toLowerCase()).toContain("date");
    expect(t("hi").askNameCity).toBe(t("en").askNameCity);
    expect(t("en").declined.toLowerCase()).toContain("hi");
  });
});
