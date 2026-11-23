import { describe, expect, it } from "vitest";
import { sanitizeProgress } from "@/core/progress";
import {
  allTimeTotal,
  clampTarget,
  currentCount,
  dailyTotal,
  decrement,
  increment,
  progressRatio,
  resetCurrent,
} from "@/core/tasbih";

describe("tasbih", () => {
  it("clamps targets", () => {
    expect(clampTarget(33)).toBe(33);
    expect(clampTarget(-1)).toBe(0);
    expect(clampTarget(1.6)).toBe(2);
    expect(clampTarget(Number.NaN)).toBe(33);
    expect(clampTarget(1_000_000)).toBe(100_000);
  });

  it("increments and tracks the daily total", () => {
    const base = sanitizeProgress({});
    const first = increment(base, "subhanallah", 33, "2026-01-02");
    expect(first.count).toBe(1);
    expect(first.reached).toBe(false);
    expect(currentCount(first.progress, "subhanallah")).toBe(1);
    expect(dailyTotal(first.progress, "2026-01-02")).toBe(1);

    const second = increment(first.progress, "subhanallah", 33, "2026-01-02");
    expect(second.count).toBe(2);
    expect(allTimeTotal(second.progress)).toBe(2);
  });

  it("stops at the target", () => {
    let progress = sanitizeProgress({});
    for (let index = 0; index < 3; index += 1) {
      progress = increment(progress, "subhanallah", 3, "2026-01-02").progress;
    }
    const blocked = increment(progress, "subhanallah", 3, "2026-01-02");
    expect(blocked.progress).toBe(progress);
    expect(blocked.reached).toBe(true);
    expect(currentCount(blocked.progress, "subhanallah")).toBe(3);
    expect(progressRatio(3, 3)).toBe(1);
  });

  it("supports no limit targets", () => {
    let progress = sanitizeProgress({});
    for (let index = 0; index < 120; index += 1) {
      progress = increment(progress, "subhanallah", 0, "2026-01-02").progress;
    }
    expect(currentCount(progress, "subhanallah")).toBe(120);
    expect(progressRatio(120, 0)).toBe(0);
  });

  it("decrements and resets", () => {
    let progress = increment(
      sanitizeProgress({}),
      "subhanallah",
      33,
      "2026-01-02",
    ).progress;
    progress = increment(progress, "subhanallah", 33, "2026-01-02").progress;
    progress = decrement(progress, "subhanallah", "2026-01-02");
    expect(currentCount(progress, "subhanallah")).toBe(1);
    expect(dailyTotal(progress, "2026-01-02")).toBe(1);
    progress = resetCurrent(progress, "subhanallah");
    expect(currentCount(progress, "subhanallah")).toBe(0);
    expect(dailyTotal(progress, "2026-01-02")).toBe(1);
  });
});
