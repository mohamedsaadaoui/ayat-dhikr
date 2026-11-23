import type { Progress, QuranBookmark } from "@/types/progress";
import { isRecord } from "./settings";

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const DEFAULT_PROGRESS: Progress = {
  schemaVersion: 2,
  tasbih: {
    current: {},
    daily: {},
  },
  adhkar: {},
  newtab: {
    verseDate: null,
    verseOffset: 0,
  },
  quran: {
    lastRead: null,
    bookmarks: [],
  },
  streaks: {
    current: 0,
    best: 0,
    lastDate: null,
  },
};

function asNonNegativeInteger(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value));
}

function sanitizeCountRecord(value: unknown): Record<string, number> {
  if (!isRecord(value)) return {};
  const result: Record<string, number> = {};
  for (const [key, count] of Object.entries(value)) {
    if (!key) continue;
    result[key] = asNonNegativeInteger(count);
  }
  return result;
}

function sanitizeDateCountRecord(value: unknown): Record<string, number> {
  if (!isRecord(value)) return {};
  const result: Record<string, number> = {};
  for (const [key, count] of Object.entries(value)) {
    if (!DATE_KEY_PATTERN.test(key)) continue;
    result[key] = asNonNegativeInteger(count);
  }
  return result;
}

function asDateKey(value: unknown): string | null {
  return typeof value === "string" && DATE_KEY_PATTERN.test(value) ? value : null;
}

function sanitizeAdhkar(value: unknown): Record<string, Record<string, Record<string, number>>> {
  if (!isRecord(value)) return {};
  const result: Record<string, Record<string, Record<string, number>>> = {};
  for (const [date, sets] of Object.entries(value)) {
    if (!DATE_KEY_PATTERN.test(date) || !isRecord(sets)) continue;
    const sanitizedSets: Record<string, Record<string, number>> = {};
    for (const [setId, items] of Object.entries(sets)) {
      if (!setId || !isRecord(items)) continue;
      sanitizedSets[setId] = sanitizeCountRecord(items);
    }
    result[date] = sanitizedSets;
  }
  return result;
}

function sanitizeLastRead(value: unknown): { surah: number; ayah: number } | null {
  if (!isRecord(value)) return null;
  const surah = asNonNegativeInteger(value.surah);
  const ayah = asNonNegativeInteger(value.ayah);
  if (surah < 1 || surah > 114 || ayah < 1 || ayah > 286) return null;
  return { surah, ayah };
}

function sanitizeBookmarks(value: unknown): QuranBookmark[] {
  if (!Array.isArray(value)) return [];
  const result: QuranBookmark[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) continue;
    const surah = asNonNegativeInteger(entry.surah);
    const ayah = asNonNegativeInteger(entry.ayah);
    if (surah < 1 || surah > 114 || ayah < 1 || ayah > 286) continue;
    result.push({
      surah,
      ayah,
      createdAt: typeof entry.createdAt === "string" ? entry.createdAt : "",
    });
    if (result.length >= 500) break;
  }
  return result;
}

function pruneDateRecord<T>(record: Record<string, T>, keep: number): Record<string, T> {
  const datedKeys = Object.keys(record)
    .filter((key) => DATE_KEY_PATTERN.test(key))
    .sort();
  if (datedKeys.length <= keep) return record;
  const keepSet = new Set(datedKeys.slice(-keep));
  const result: Record<string, T> = {};
  for (const key of Object.keys(record)) {
    if (DATE_KEY_PATTERN.test(key) && !keepSet.has(key)) continue;
    result[key] = record[key] as T;
  }
  return result;
}

export function pruneProgress(progress: Progress): Progress {
  return {
    ...progress,
    tasbih: {
      ...progress.tasbih,
      daily: pruneDateRecord(progress.tasbih.daily, 365),
    },
    adhkar: pruneDateRecord(progress.adhkar, 60),
  };
}

export function sanitizeProgress(input: unknown): Progress {
  const raw = isRecord(input) ? input : {};
  const tasbih = isRecord(raw.tasbih) ? raw.tasbih : {};
  const newtab = isRecord(raw.newtab) ? raw.newtab : {};
  const quran = isRecord(raw.quran) ? raw.quran : {};
  const streaks = isRecord(raw.streaks) ? raw.streaks : {};
  const migration = isRecord(raw.migration) ? raw.migration : undefined;

  const progress: Progress = {
    schemaVersion: 2,
    tasbih: {
      current: sanitizeCountRecord(tasbih.current),
      daily: sanitizeDateCountRecord(tasbih.daily),
    },
    adhkar: sanitizeAdhkar(raw.adhkar),
    newtab: {
      verseDate: asDateKey(newtab.verseDate),
      verseOffset: asNonNegativeInteger(newtab.verseOffset),
    },
    quran: {
      lastRead: sanitizeLastRead(quran.lastRead),
      bookmarks: sanitizeBookmarks(quran.bookmarks),
    },
    streaks: {
      current: asNonNegativeInteger(streaks.current),
      best: asNonNegativeInteger(streaks.best),
      lastDate: asDateKey(streaks.lastDate),
    },
  };

  if (migration) {
    progress.migration = {
      from: 1,
      at: typeof migration.at === "string" ? migration.at : new Date().toISOString(),
      backup: migration.backup,
    };
  }

  return pruneProgress(progress);
}

export function todayTasbihTotal(progress: Progress, dateKey: string): number {
  return progress.tasbih.daily[dateKey] ?? 0;
}

export function adhkarCount(
  progress: Progress,
  dateKey: string,
  setId: string,
  itemId: string,
): number {
  return progress.adhkar[dateKey]?.[setId]?.[itemId] ?? 0;
}

export function withAdhkarCount(
  progress: Progress,
  dateKey: string,
  setId: string,
  itemId: string,
  count: number,
): Progress {
  const next = sanitizeProgress(progress);
  const date = { ...(next.adhkar[dateKey] ?? {}) };
  const set = { ...(date[setId] ?? {}) };
  set[itemId] = Math.max(0, Math.round(count));
  date[setId] = set;
  next.adhkar[dateKey] = date;
  return pruneProgress(next);
}
