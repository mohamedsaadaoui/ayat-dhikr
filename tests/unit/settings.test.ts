import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  deepMerge,
  mergeSettings,
  resolveLocale,
  resolveThemeMode,
  sanitizeSettings,
} from "@/core/settings";

describe("settings", () => {
  it("returns defaults for invalid input", () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings("nope")).toEqual(DEFAULT_SETTINGS);
  });

  it("sanitizes invalid values and clamps numbers", () => {
    const settings = sanitizeSettings({
      locale: "de",
      theme: { mode: "purple", wallpaper: 42 },
      tasbih: { target: -10, selectedId: 7 },
      reminders: { intervalMinutes: 99999 },
      hijri: { offsetDays: 20 },
      prayer: {
        coords: { latitude: 120, longitude: 10 },
        notifications: { volume: -4, beforeMinutes: 500 },
      },
    });

    expect(settings.locale).toBe("auto");
    expect(settings.theme.mode).toBe("auto");
    expect(settings.theme.wallpaper).toBe("auto");
    expect(settings.tasbih.target).toBe(0);
    expect(settings.tasbih.selectedId).toBe("subhanallah");
    expect(settings.reminders.intervalMinutes).toBe(1440);
    expect(settings.hijri.offsetDays).toBe(3);
    expect(settings.prayer.coords).toBeNull();
    expect(settings.prayer.notifications.volume).toBe(0);
    expect(settings.prayer.notifications.beforeMinutes).toBe(60);
  });

  it("keeps valid coordinates and custom dhikr", () => {
    const settings = sanitizeSettings({
      prayer: { coords: { latitude: 36.8, longitude: 10.1 } },
      tasbih: {
        custom: [
          {
            id: "custom-1",
            arabic: "سبحان الله",
            transliteration: "Subhan Allah",
            translations: { en: "Glory be to Allah", fr: "" },
            target: 100,
          },
          { id: "custom-1", arabic: "duplicate" },
          { id: "bad", arabic: "" },
        ],
      },
    });

    expect(settings.prayer.coords).toEqual({ latitude: 36.8, longitude: 10.1 });
    expect(settings.tasbih.custom).toHaveLength(1);
    expect(settings.tasbih.custom[0]?.target).toBe(100);
  });

  it("deep merges nested settings", () => {
    const merged = deepMerge(DEFAULT_SETTINGS, {
      theme: { mode: "dark" },
      tasbih: { target: 99 },
    });
    expect(merged.theme.mode).toBe("dark");
    expect(merged.theme.wallpaper).toBe("auto");
    expect(merged.tasbih.target).toBe(99);
    expect(merged.tasbih.sound).toBe(false);
  });

  it("merges and sanitizes patches", () => {
    const merged = mergeSettings(DEFAULT_SETTINGS, {
      locale: "fr",
      reminders: { enabled: true },
    });
    expect(merged.locale).toBe("fr");
    expect(merged.reminders.enabled).toBe(true);
    expect(merged.reminders.intervalMinutes).toBe(60);
  });

  it("resolves locale and theme mode", () => {
    expect(resolveLocale("auto", "fr-CA")).toBe("fr");
    expect(resolveLocale("auto", "ar-TN")).toBe("ar");
    expect(resolveLocale("auto", "en-GB")).toBe("en");
    expect(resolveLocale("en", "fr-CA")).toBe("en");
    expect(resolveThemeMode("auto", true)).toBe("light");
    expect(resolveThemeMode("auto", false)).toBe("dark");
    expect(resolveThemeMode("dark", true)).toBe("dark");
  });
});
