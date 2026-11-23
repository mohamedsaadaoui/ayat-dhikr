import type { Progress } from "@/types/progress";
import type { AdhkarSetId } from "@/types/content";
import { localDayKey } from "./dates";
import { getAdhkarItem, getAdhkarSet, getAdhkarTotals } from "./content";

export type AdhkarCounts = Record<string, number>;

export function adhkarCounts(
  progress: Progress,
  set: AdhkarSetId,
  dateKey: string = localDayKey(),
): AdhkarCounts {
  const counts = progress.adhkar[dateKey]?.[set];
  return counts ? { ...counts } : {};
}

export function itemCount(
  progress: Progress,
  set: AdhkarSetId,
  itemId: string,
  dateKey: string = localDayKey(),
): number {
  const value = progress.adhkar[dateKey]?.[set]?.[itemId] ?? 0;
  return Math.max(0, Math.round(value));
}

export function isItemDone(
  progress: Progress,
  set: AdhkarSetId,
  itemId: string,
  dateKey: string = localDayKey(),
): boolean {
  const item = getAdhkarItem(set, itemId);
  if (!item) return false;
  return itemCount(progress, set, itemId, dateKey) >= item.count;
}

export function adhkarDone(
  progress: Progress,
  set: AdhkarSetId,
  dateKey: string = localDayKey(),
): number {
  return getAdhkarSet(set).items.reduce(
    (total, item) =>
      total + (itemCount(progress, set, item.id, dateKey) >= item.count ? 1 : 0),
    0,
  );
}

export function adhkarRepetitionsDone(
  progress: Progress,
  set: AdhkarSetId,
  dateKey: string = localDayKey(),
): number {
  return getAdhkarSet(set).items.reduce((total, item) => {
    const count = itemCount(progress, set, item.id, dateKey);
    return total + Math.min(count, item.count);
  }, 0);
}

export function adhkarSummary(
  progress: Progress,
  dateKey: string = localDayKey(),
): { done: number; total: number } {
  const morning = getAdhkarTotals("morning");
  const evening = getAdhkarTotals("evening");
  return {
    done:
      adhkarDone(progress, "morning", dateKey) +
      adhkarDone(progress, "evening", dateKey),
    total: morning.items + evening.items,
  };
}

export function isSetComplete(
  progress: Progress,
  set: AdhkarSetId,
  dateKey: string = localDayKey(),
): boolean {
  return adhkarDone(progress, set, dateKey) >= getAdhkarSet(set).items.length;
}

export function incrementAdhkar(
  progress: Progress,
  set: AdhkarSetId,
  itemId: string,
  dateKey: string = localDayKey(),
): Progress {
  const item = getAdhkarItem(set, itemId);
  if (!item) return progress;
  const current = itemCount(progress, set, itemId, dateKey);
  if (current >= item.count) return progress;
  const day = progress.adhkar[dateKey] ?? {};
  const counts = day[set] ?? {};
  return {
    ...progress,
    adhkar: {
      ...progress.adhkar,
      [dateKey]: {
        ...day,
        [set]: { ...counts, [itemId]: current + 1 },
      },
    },
  };
}

export function resetAdhkarSet(
  progress: Progress,
  set: AdhkarSetId,
  dateKey: string = localDayKey(),
): Progress {
  const day = progress.adhkar[dateKey];
  if (!day || !day[set]) return progress;
  const nextDay = { ...day };
  delete nextDay[set];
  return {
    ...progress,
    adhkar: { ...progress.adhkar, [dateKey]: nextDay },
  };
}
