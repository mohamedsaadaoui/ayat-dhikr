import { describe, expect, it } from "vitest";
import {
  DEFAULT_PROGRESS,
  pruneProgress,
  sanitizeProgress,
  withAdhkarCount,
} from "@/core/progress";

describe("progress", () => {
  it("returns defaults for invalid input", () => {
    expect(sanitizeProgress(null)).toEqual(DEFAULT_PROGRESS);
  });

  it("sanitizes counts and ignores invalid date keys", () => {
    const progress = sanitizeProgress({
      tasbih: {
        current: { subhanallah: 3.4, bad: -2, text: "7" },
        daily: { "2026-01-02": 12, nope: 5 },
      },
      adhkar: {
        "2026-01-02": { morning: { "morning-01": 2, bad: -1 } },
        bad: { morning: { x: 1 } },
      },
      newtab: { verseDate: "2026-01-02", verseOffset: -5 },
      streaks: { current: 4, best: 9, lastDate: "2026-01-02" },
    });

    expect(progress.tasbih.current).toEqual({ subhanallah: 3, bad: 0, text: 0 });
    expect(progress.tasbih.daily).toEqual({ "2026-01-02": 12 });
    expect(progress.adhkar).toEqual({
      "2026-01-02": { morning: { "morning-01": 2, bad: 0 } },
    });
    expect(progress.newtab.verseOffset).toBe(0);
    expect(progress.streaks).toEqual({
      current: 4,
      best: 9,
      lastDate: "2026-01-02",
    });
  });

  it("keeps migration metadata", () => {
    const progress = sanitizeProgress({
      migration: { at: "2026-01-01T00:00:00.000Z", backup: { count: 3 } },
    });
    expect(progress.migration?.from).toBe(1);
    expect(progress.migration?.at).toBe("2026-01-01T00:00:00.000Z");
    expect(progress.migration?.backup).toEqual({ count: 3 });
  });

  it("prunes old daily records", () => {
    const daily: Record<string, number> = {};
    const adhkar: Record<string, Record<string, Record<string, number>>> = {};
    for (let index = 0; index < 400; index += 1) {
      const day = new Date(Date.UTC(2025, 0, 1 + index)).toISOString().slice(0, 10);
      daily[day] = index;
      adhkar[day] = { morning: { item: index } };
    }

    const pruned = pruneProgress({
      ...DEFAULT_PROGRESS,
      tasbih: { current: {}, daily },
      adhkar,
    });

    expect(Object.keys(pruned.tasbih.daily)).toHaveLength(365);
    expect(Object.keys(pruned.adhkar)).toHaveLength(60);
    expect(pruned.tasbih.daily["2026-01-01"]).toBeDefined();
  });

  it("updates an adhkar count immutably", () => {
    const base = sanitizeProgress(DEFAULT_PROGRESS);
    const next = withAdhkarCount(base, "2026-01-02", "morning", "morning-01", 4);
    expect(next).not.toBe(base);
    expect(base.adhkar).toEqual({});
    expect(next.adhkar["2026-01-02"]?.morning?.["morning-01"]).toBe(4);
  });
});
