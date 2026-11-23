import type { Progress } from "@/types/progress";
import type { Settings } from "@/types/settings";
import { localDayKey } from "./dates";

export const TASBIH_TARGETS = [33, 99, 100, 1000] as const;

export interface IncrementResult {
  progress: Progress;
  count: number;
  reached: boolean;
}

export function clampTarget(value: number): number {
  if (!Number.isFinite(value)) return 33;
  const rounded = Math.round(value);
  if (rounded <= 0) return 0;
  return Math.min(100000, rounded);
}

export function getSelectedDhikrId(settings: Settings): string {
  return settings.tasbih.selectedId;
}

export function currentCount(progress: Progress, id: string): number {
  return Math.max(0, Math.round(progress.tasbih.current[id] ?? 0));
}

export function dailyTotal(
  progress: Progress,
  dateKey: string = localDayKey(),
): number {
  const value = progress.tasbih.daily[dateKey] ?? 0;
  return Math.max(0, Math.round(value));
}

export function allTimeTotal(progress: Progress): number {
  return Object.values(progress.tasbih.daily).reduce(
    (total, value) => total + Math.max(0, Math.round(value)),
    0,
  );
}

export function increment(
  progress: Progress,
  id: string,
  target: number,
  dateKey: string = localDayKey(),
): IncrementResult {
  const limit = clampTarget(target);
  const count = currentCount(progress, id);
  if (limit > 0 && count >= limit) {
    return { progress, count, reached: true };
  }
  const nextCount = count + 1;
  const nextTotal = dailyTotal(progress, dateKey) + 1;
  return {
    progress: {
      ...progress,
      tasbih: {
        current: { ...progress.tasbih.current, [id]: nextCount },
        daily: { ...progress.tasbih.daily, [dateKey]: nextTotal },
      },
    },
    count: nextCount,
    reached: limit > 0 && nextCount >= limit,
  };
}

export function decrement(
  progress: Progress,
  id: string,
  dateKey: string = localDayKey(),
): Progress {
  const count = currentCount(progress, id);
  if (count === 0) return progress;
  const total = dailyTotal(progress, dateKey);
  return {
    ...progress,
    tasbih: {
      current: { ...progress.tasbih.current, [id]: count - 1 },
      daily: { ...progress.tasbih.daily, [dateKey]: Math.max(0, total - 1) },
    },
  };
}

export function resetCurrent(progress: Progress, id: string): Progress {
  if (currentCount(progress, id) === 0) return progress;
  return {
    ...progress,
    tasbih: {
      ...progress.tasbih,
      current: { ...progress.tasbih.current, [id]: 0 },
    },
  };
}

export function progressRatio(count: number, target: number): number {
  const limit = clampTarget(target);
  if (limit <= 0) return 0;
  return Math.min(1, Math.max(0, count / limit));
}
