import {
  CalculationMethod,
  Coordinates,
  HighLatitudeRule as AdhanHighLatitudeRule,
  Madhab as AdhanMadhab,
  PolarCircleResolution,
  PrayerTimes,
  type CalculationParameters,
} from "adhan";
import type { MessageKey } from "@/core/i18n";
import type { HighLatitudeRule, PrayerName } from "@/types/settings";
import {
  NOTIFIABLE_PRAYERS,
  PRAYER_METHOD_IDS,
  PRAYER_NAMES,
  type NextPrayer,
  type PrayerComputeInput,
  type PrayerCoordinates,
  type PrayerMethodId,
  type PrayerSchedule,
  type PrayerSettings,
} from "@/types/prayer";
import {
  addDaysToParts,
  formatTime,
  getDateParts,
  isValidTimeZone,
  type DateParts,
} from "./dates";

export const PRAYER_LABEL_KEYS: Record<PrayerName, MessageKey> = {
  fajr: "prayer.fajr",
  sunrise: "prayer.sunrise",
  dhuhr: "prayer.dhuhr",
  asr: "prayer.asr",
  maghrib: "prayer.maghrib",
  isha: "prayer.isha",
};

export const PRAYER_METHOD_LABEL_KEYS: Record<PrayerMethodId, MessageKey> = {
  tunisia: "prayer.method.tunisia",
  mwl: "prayer.method.mwl",
  egyptian: "prayer.method.egyptian",
  karachi: "prayer.method.karachi",
  ummAlQura: "prayer.method.ummAlQura",
  dubai: "prayer.method.dubai",
  qatar: "prayer.method.qatar",
  kuwait: "prayer.method.kuwait",
  moonsightingCommittee: "prayer.method.moonsightingCommittee",
  northAmerica: "prayer.method.northAmerica",
  turkey: "prayer.method.turkey",
  tehran: "prayer.method.tehran",
  other: "prayer.method.other",
};

const METHOD_FACTORIES: Record<PrayerMethodId, () => CalculationParameters> = {
  tunisia: () => {
    const params = CalculationMethod.Other();
    params.fajrAngle = 18;
    params.ishaAngle = 18;
    return params;
  },
  mwl: () => CalculationMethod.MuslimWorldLeague(),
  egyptian: () => CalculationMethod.Egyptian(),
  karachi: () => CalculationMethod.Karachi(),
  ummAlQura: () => CalculationMethod.UmmAlQura(),
  dubai: () => CalculationMethod.Dubai(),
  qatar: () => CalculationMethod.Qatar(),
  kuwait: () => CalculationMethod.Kuwait(),
  moonsightingCommittee: () => CalculationMethod.MoonsightingCommittee(),
  northAmerica: () => CalculationMethod.NorthAmerica(),
  turkey: () => CalculationMethod.Turkey(),
  tehran: () => CalculationMethod.Tehran(),
  other: () => CalculationMethod.MuslimWorldLeague(),
};

export function isPrayerMethodId(value: string): value is PrayerMethodId {
  return (PRAYER_METHOD_IDS as readonly string[]).includes(value);
}

function resolveMethod(value: string): PrayerMethodId {
  return isPrayerMethodId(value) ? value : "tunisia";
}

function resolveHighLatitude(
  rule: HighLatitudeRule,
  coords: Coordinates,
): "middleofthenight" | "seventhofthenight" | "twilightangle" {
  if (rule === "middle") return AdhanHighLatitudeRule.MiddleOfTheNight;
  if (rule === "seventh") return AdhanHighLatitudeRule.SeventhOfTheNight;
  if (rule === "angle") return AdhanHighLatitudeRule.TwilightAngle;
  return AdhanHighLatitudeRule.recommended(coords);
}

export function createCalculationParameters(
  input: PrayerComputeInput,
): CalculationParameters {
  const params = METHOD_FACTORIES[resolveMethod(input.method)]();
  const coords = new Coordinates(input.coords.latitude, input.coords.longitude);
  params.madhab =
    input.madhab === "hanafi" ? AdhanMadhab.Hanafi : AdhanMadhab.Shafi;
  params.highLatitudeRule = resolveHighLatitude(input.highLatitudeRule, coords);
  params.polarCircleResolution = PolarCircleResolution.AqrabBalad;
  params.adjustments = { ...input.adjustments };
  return params;
}

function validDate(value: Date): Date | null {
  return Number.isFinite(value.getTime()) ? value : null;
}

const scheduleCache = new Map<string, PrayerSchedule>();

function cacheKey(input: PrayerComputeInput, parts: DateParts): string {
  return [
    parts.year,
    parts.month,
    parts.day,
    input.coords.latitude,
    input.coords.longitude,
    input.timezone,
    resolveMethod(input.method),
    input.madhab,
    input.highLatitudeRule,
    ...PRAYER_NAMES.map((name) => input.adjustments[name]),
  ].join("|");
}

function dayKey(parts: DateParts): string {
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

export function computeScheduleForParts(
  input: PrayerComputeInput,
  parts: DateParts,
): PrayerSchedule {
  const key = cacheKey(input, parts);
  const cached = scheduleCache.get(key);
  if (cached) return cached;

  const params = createCalculationParameters(input);
  const anchor = new Date(parts.year, parts.month - 1, parts.day, 12, 0, 0);
  const prayerTimes = new PrayerTimes(
    new Coordinates(input.coords.latitude, input.coords.longitude),
    anchor,
    params,
  );

  const schedule: PrayerSchedule = {
    dateKey: dayKey(parts),
    timezone: input.timezone,
    coords: { ...input.coords },
    times: {
      fajr: validDate(prayerTimes.fajr),
      sunrise: validDate(prayerTimes.sunrise),
      dhuhr: validDate(prayerTimes.dhuhr),
      asr: validDate(prayerTimes.asr),
      maghrib: validDate(prayerTimes.maghrib),
      isha: validDate(prayerTimes.isha),
    },
  };

  if (scheduleCache.size > 40) scheduleCache.clear();
  scheduleCache.set(key, schedule);
  return schedule;
}

export function computePrayerSchedule(
  input: PrayerComputeInput,
  date: Date = new Date(),
): PrayerSchedule {
  return computeScheduleForParts(
    input,
    getDateParts(date, input.timezone),
  );
}

function findNextInSchedule(
  schedule: PrayerSchedule,
  now: Date,
  tomorrow: boolean,
): NextPrayer | null {
  let best: NextPrayer | null = null;
  for (const name of NOTIFIABLE_PRAYERS) {
    const at = schedule.times[name];
    if (!at || at.getTime() <= now.getTime()) continue;
    if (!best || at.getTime() < best.at.getTime()) {
      best = { name, at, tomorrow };
    }
  }
  return best;
}

export function getNextPrayer(
  input: PrayerComputeInput,
  now: Date = new Date(),
): NextPrayer | null {
  const today = computePrayerSchedule(input, now);
  const next = findNextInSchedule(today, now, false);
  if (next) return next;

  const tomorrowParts = addDaysToParts(getDateParts(now, input.timezone), 1);
  const tomorrow = computeScheduleForParts(input, tomorrowParts);
  return findNextInSchedule(tomorrow, now, true);
}

export function scheduleEntries(
  schedule: PrayerSchedule,
): Array<{ name: PrayerName; at: Date }> {
  const entries: Array<{ name: PrayerName; at: Date }> = [];
  for (const name of PRAYER_NAMES) {
    const at = schedule.times[name];
    if (at) entries.push({ name, at });
  }
  return entries;
}

export function formatPrayerTime(
  date: Date,
  locale: string,
  timeZone: string,
): string {
  return formatTime(date, locale, timeZone);
}

export function toPrayerComputeInput(
  prayer: PrayerSettings,
): PrayerComputeInput | null {
  if (!prayer.coords) return null;
  if (!prayer.timezone || !isValidTimeZone(prayer.timezone)) return null;
  return {
    coords: { ...prayer.coords },
    timezone: prayer.timezone,
    method: prayer.method,
    madhab: prayer.madhab,
    highLatitudeRule: prayer.highLatitudeRule,
    adjustments: { ...prayer.adjustments },
  };
}

export function hasPrayerLocation(prayer: PrayerSettings): boolean {
  return toPrayerComputeInput(prayer) !== null;
}

export function isPrayerCoordinates(value: unknown): value is PrayerCoordinates {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as { latitude?: unknown; longitude?: unknown };
  return (
    typeof candidate.latitude === "number" &&
    typeof candidate.longitude === "number" &&
    Number.isFinite(candidate.latitude) &&
    Number.isFinite(candidate.longitude) &&
    candidate.latitude >= -90 &&
    candidate.latitude <= 90 &&
    candidate.longitude >= -180 &&
    candidate.longitude <= 180
  );
}
