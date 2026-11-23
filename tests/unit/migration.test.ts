import { describe, expect, it } from "vitest";
import { LEGACY_DHIKR_IDS, migrateLegacy } from "@/core/migration";

describe("legacy migration", () => {
  it("returns defaults when there is no legacy data", () => {
    const result = migrateLegacy({});
    expect(result.migrated).toBe(false);
    expect(result.legacyKeys).toEqual([]);
    expect(result.settings.schemaVersion).toBe(2);
    expect(result.progress.schemaVersion).toBe(2);
    expect(result.progress.migration?.from).toBe(1);
  });

  it("maps legacy settings, tasbih and adhkar", () => {
    const result = migrateLegacy({
      dhikrIndex: 2,
      count: 5,
      target: 99,
      day: "2026-01-02",
      todayTotal: 12,
      remindOn: true,
      interval: 30,
      adhkarOn: true,
      morningTime: "05:30",
      eveningTime: "18:00",
      wallTheme: "night",
      adhkar: {
        day: "2026-01-02",
        morning: { 0: 1, 1: 3 },
        evening: { 0: 2 },
      },
    });

    expect(result.migrated).toBe(true);
    expect(result.legacyKeys).toContain("dhikrIndex");
    expect(result.settings.theme.wallpaper).toBe("night");
    expect(result.settings.reminders.enabled).toBe(true);
    expect(result.settings.reminders.intervalMinutes).toBe(30);
    expect(result.settings.adhkar.reminders).toBe(true);
    expect(result.settings.adhkar.morningTime).toBe("05:30");
    expect(result.settings.adhkar.eveningTime).toBe("18:00");
    expect(result.settings.tasbih.target).toBe(99);
    expect(result.settings.tasbih.selectedId).toBe(LEGACY_DHIKR_IDS[2]);

    expect(result.progress.tasbih.current[LEGACY_DHIKR_IDS[2]!]).toBe(5);
    expect(result.progress.tasbih.daily["2026-01-02"]).toBe(12);
    expect(result.progress.adhkar["2026-01-02"]?.morning?.["morning-01"]).toBe(1);
    expect(result.progress.adhkar["2026-01-02"]?.morning?.["morning-02"]).toBe(3);
    expect(result.progress.adhkar["2026-01-02"]?.evening?.["evening-01"]).toBe(2);
    expect(result.progress.migration?.backup).toMatchObject({ dhikrIndex: 2 });
  });

  it("falls back to today for invalid legacy dates", () => {
    const result = migrateLegacy({
      day: "not-a-date",
      todayTotal: 4,
      adhkar: { day: "also-bad", morning: { 0: 1 } },
    });
    const dayKeys = Object.keys(result.progress.tasbih.daily);
    expect(dayKeys).toHaveLength(1);
    expect(dayKeys[0]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Object.keys(result.progress.adhkar)[0]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
