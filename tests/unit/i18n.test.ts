import { describe, expect, it } from "vitest";
import {
  getDirection,
  getLocale,
  initI18n,
  isRtl,
  localizedText,
  t,
} from "@/core/i18n";

describe("i18n", () => {
  it("resolves automatic locales", () => {
    expect(initI18n("auto", "fr-CA")).toBe("fr");
    expect(getLocale()).toBe("fr");
    expect(initI18n("auto", "ar-TN")).toBe("ar");
    expect(isRtl()).toBe(true);
    expect(getDirection()).toBe("rtl");
    expect(initI18n("en", "fr-CA")).toBe("en");
    expect(getDirection()).toBe("ltr");
  });

  it("translates and interpolates", () => {
    initI18n("en");
    expect(t("app.name")).toBe("Ayat & Dhikr");
    expect(t("adhkar.count", { count: 2, target: 3 })).toBe("2 / 3");
    initI18n("fr");
    expect(t("common.today")).toBe("Aujourd'hui");
    initI18n("ar");
    expect(t("app.name")).toBe("آيات وذكر");
    expect(t("duration.seconds", { seconds: 12 })).toBe("12 ث");
  });

  it("picks localized content", () => {
    initI18n("fr");
    expect(
      localizedText({ ar: "ذكر", en: "Dhikr", fr: "Invocation" }),
    ).toBe("Invocation");
    initI18n("ar");
    expect(localizedText({ ar: "ذكر", en: "Dhikr", fr: "" })).toBe("ذكر");
  });
});
