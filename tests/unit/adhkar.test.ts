import { describe, expect, it } from "vitest";
import {
  adhkarDone,
  adhkarSummary,
  incrementAdhkar,
  isItemDone,
  itemCount,
  resetAdhkarSet,
} from "@/core/adhkar";
import { getAdhkarSet } from "@/core/content";
import { sanitizeProgress } from "@/core/progress";

describe("adhkar progress", () => {
  const dateKey = "2026-01-02";

  it("increments an item up to its count", () => {
    const item = getAdhkarSet("morning").items[0]!;
    let progress = sanitizeProgress({});
    for (let index = 0; index < item.count; index += 1) {
      progress = incrementAdhkar(progress, "morning", item.id, dateKey);
    }
    expect(itemCount(progress, "morning", item.id, dateKey)).toBe(item.count);
    expect(isItemDone(progress, "morning", item.id, dateKey)).toBe(true);

    const blocked = incrementAdhkar(progress, "morning", item.id, dateKey);
    expect(blocked).toBe(progress);
  });

  it("counts completed items and both sets", () => {
    const morning = getAdhkarSet("morning").items[0]!;
    const evening = getAdhkarSet("evening").items[0]!;
    let progress = sanitizeProgress({});
    for (let index = 0; index < morning.count; index += 1) {
      progress = incrementAdhkar(progress, "morning", morning.id, dateKey);
    }
    for (let index = 0; index < evening.count; index += 1) {
      progress = incrementAdhkar(progress, "evening", evening.id, dateKey);
    }

    expect(adhkarDone(progress, "morning", dateKey)).toBe(1);
    expect(adhkarDone(progress, "evening", dateKey)).toBe(1);
    const summary = adhkarSummary(progress, dateKey);
    expect(summary.done).toBe(2);
    expect(summary.total).toBe(
      getAdhkarSet("morning").items.length + getAdhkarSet("evening").items.length,
    );
  });

  it("resets a set for the day", () => {
    const item = getAdhkarSet("morning").items[0]!;
    let progress = incrementAdhkar(
      sanitizeProgress({}),
      "morning",
      item.id,
      dateKey,
    );
    progress = resetAdhkarSet(progress, "morning", dateKey);
    expect(progress.adhkar[dateKey]?.morning).toBeUndefined();
  });
});
