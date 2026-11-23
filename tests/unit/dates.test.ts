import { describe, expect, it } from "vitest";
import {
  formatDurationShort,
  hijriDateString,
  hijriParts,
  isQuietHours,
  localDayKey,
  nextOccurrence,
  parseDayKey,
  splitDuration,
  zonedTimeToUtc,
} from "@/core/dates";

describe("dates", () => {
  it("creates local day keys in a timezone", () => {
    const date = new Date("2026-01-02T23:30:00.000Z");
    expect(localDayKey(date, "UTC")).toBe("2026-01-02");
    expect(localDayKey(date, "Europe/Paris")).toBe("2026-01-03");
    expect(parseDayKey("2026-01-02")).toEqual({ year: 2026, month: 1, day: 2 });
    expect(parseDayKey("02-01-2026")).toBeNull();
  });

  it("converts zoned wall time to UTC", () => {
    const utc = zonedTimeToUtc(2026, 1, 2, 9, 30, "UTC");
    expect(utc.toISOString()).toBe("2026-01-02T09:30:00.000Z");
  });

  it("finds the next occurrence of a time", () => {
    const next = nextOccurrence(
      "09:30",
      "UTC",
      new Date("2026-01-02T10:00:00.000Z"),
    );
    expect(next.toISOString()).toBe("2026-01-03T09:30:00.000Z");
    const later = nextOccurrence(
      "11:00",
      "UTC",
      new Date("2026-01-02T10:00:00.000Z"),
    );
    expect(later.toISOString()).toBe("2026-01-02T11:00:00.000Z");
  });

  it("formats durations", () => {
    expect(splitDuration(3_725_000)).toEqual({
      hours: 1,
      minutes: 2,
      seconds: 5,
      totalMinutes: 62,
    });
    expect(formatDurationShort(3_725_000, "en")).toBe("1h 2m");
    expect(formatDurationShort(65_000, "en")).toBe("1m 05s");
    expect(formatDurationShort(500, "en")).toBe("<1m");
    expect(formatDurationShort(3_725_000, "ar")).toBe("1س 2د");
  });

  it("handles quiet hours across midnight", () => {
    expect(
      isQuietHours(new Date("2026-01-02T23:00:00.000Z"), "22:00", "06:00", "UTC"),
    ).toBe(true);
    expect(
      isQuietHours(new Date("2026-01-02T05:30:00.000Z"), "22:00", "06:00", "UTC"),
    ).toBe(true);
    expect(
      isQuietHours(new Date("2026-01-02T12:00:00.000Z"), "22:00", "06:00", "UTC"),
    ).toBe(false);
  });

  it("formats hijri dates", () => {
    const parts = hijriParts(new Date("2026-01-02T12:00:00.000Z"), 0, "UTC");
    expect(parts.year).toBeGreaterThan(1400);
    expect(parts.month).toBeGreaterThanOrEqual(1);
    expect(parts.month).toBeLessThanOrEqual(12);
    expect(parts.day).toBeGreaterThanOrEqual(1);
    expect(parts.day).toBeLessThanOrEqual(30);
    expect(
      hijriDateString(new Date("2026-01-02T12:00:00.000Z"), 0, "en", "UTC"),
    ).toMatch(/2026|1447|1448/);
  });
});
