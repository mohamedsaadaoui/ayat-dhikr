import adhkarData from "@/data/adhkar.json";
import type { AdhkarData } from "@/types/content";
import type { Progress } from "@/types/progress";
import type { Settings } from "@/types/settings";
import { DEFAULT_PROGRESS, sanitizeProgress } from "./progress";
import { DEFAULT_SETTINGS, isRecord, sanitizeSettings } from "./settings";
import { localDayKey, parseDayKey } from "./dates";

export const LEGACY_KEYS = [
  "dhikrIndex",
  "count",
  "target",
  "day",
  "todayTotal",
  "remindOn",
  "interval",
  "verseIndex",
  "tab",
  "adhkarOn",
  "morningTime",
  "eveningTime",
  "adhkar",
  "wallTheme",
] as const;

export const LEGACY_DHIKR_IDS = [
  "subhanallah",
  "alhamdulillah",
  "allahuakbar",
  "tahlil",
  "istighfar",
  "hawqala",
  "subhanallah-bihamdih",
  "salawat",
] as const;

export interface MigrationResult {
  settings: Settings;
  progress: Progress;
  legacyKeys: string[];
  migrated: boolean;
}

function asNumber(value: unknown, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function legacyAdhkarMap(data: AdhkarData, set: "morning" | "evening"): Map<number, string> {
  return new Map(data[set].items.map((item) => [item.legacyIndex, item.id]));
}

function convertLegacyCounts(
  value: unknown,
  mapping: Map<number, string>,
): Record<string, number> {
  if (!isRecord(value)) return {};
  const result: Record<string, number> = {};
  for (const [rawIndex, rawCount] of Object.entries(value)) {
    const index = Number(rawIndex);
    const id = mapping.get(index);
    if (!id) continue;
    const count = asNumber(rawCount, 0);
    if (count > 0) result[id] = Math.round(count);
  }
  return result;
}

export function migrateLegacy(all: Record<string, unknown>): MigrationResult {
  const presentLegacyKeys = LEGACY_KEYS.filter((key) => key in all);
  const legacyBackup: Record<string, unknown> = {};
  for (const key of presentLegacyKeys) legacyBackup[key] = all[key];

  const dhikrIndex = Math.max(
    0,
    Math.min(
      LEGACY_DHIKR_IDS.length - 1,
      Math.floor(asNumber(all.dhikrIndex, 0)),
    ),
  );
  const selectedId = LEGACY_DHIKR_IDS[dhikrIndex] ?? DEFAULT_SETTINGS.tasbih.selectedId;

  const settings = sanitizeSettings({
    ...DEFAULT_SETTINGS,
    theme: {
      ...DEFAULT_SETTINGS.theme,
      wallpaper: asString(all.wallTheme) ?? DEFAULT_SETTINGS.theme.wallpaper,
    },
    reminders: {
      enabled: asBoolean(all.remindOn, false),
      intervalMinutes: asNumber(all.interval, DEFAULT_SETTINGS.reminders.intervalMinutes),
    },
    adhkar: {
      reminders: asBoolean(all.adhkarOn, false),
      morningTime: asString(all.morningTime) ?? DEFAULT_SETTINGS.adhkar.morningTime,
      eveningTime: asString(all.eveningTime) ?? DEFAULT_SETTINGS.adhkar.eveningTime,
    },
    tasbih: {
      ...DEFAULT_SETTINGS.tasbih,
      selectedId,
      target: asNumber(all.target, DEFAULT_SETTINGS.tasbih.target),
    },
  });

  const legacyDay = asString(all.day);
  const day = legacyDay && parseDayKey(legacyDay) ? legacyDay : localDayKey();
  const legacyAdhkar = isRecord(all.adhkar) ? all.adhkar : null;
  const adhkarDay = asString(legacyAdhkar?.day);
  const adhkarDate = adhkarDay && parseDayKey(adhkarDay) ? adhkarDay : day;

  const progress: Progress = sanitizeProgress({
    ...DEFAULT_PROGRESS,
    tasbih: {
      current: {
        [selectedId]: Math.max(0, Math.round(asNumber(all.count, 0))),
      },
      daily: {
        [day]: Math.max(0, Math.round(asNumber(all.todayTotal, 0))),
      },
    },
    adhkar: legacyAdhkar
      ? {
          [adhkarDate]: {
            morning: convertLegacyCounts(
              legacyAdhkar.morning,
              legacyAdhkarMap(adhkarData as AdhkarData, "morning"),
            ),
            evening: convertLegacyCounts(
              legacyAdhkar.evening,
              legacyAdhkarMap(adhkarData as AdhkarData, "evening"),
            ),
          },
        }
      : {},
    migration: {
      from: 1,
      at: new Date().toISOString(),
      backup: legacyBackup,
    },
  });

  return {
    settings,
    progress,
    legacyKeys: presentLegacyKeys,
    migrated: presentLegacyKeys.length > 0,
  };
}
