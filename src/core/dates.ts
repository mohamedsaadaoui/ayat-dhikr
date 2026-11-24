export interface DateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export interface HijriParts {
  year: number;
  month: number;
  day: number;
}

const DAY_MS = 86_400_000;
const partsFormatters = new Map<string, Intl.DateTimeFormat>();

export function isValidTimeZone(timeZone: string): boolean {
  if (!timeZone) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function systemTimeZone(): string {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return resolved && isValidTimeZone(resolved) ? resolved : "UTC";
  } catch {
    return "UTC";
  }
}

function partsFormatter(timeZone?: string): Intl.DateTimeFormat {
  const key = timeZone ?? "system";
  const existing = partsFormatters.get(key);
  if (existing) return existing;
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  partsFormatters.set(key, formatter);
  return formatter;
}

export function getDateParts(date: Date, timeZone?: string): DateParts {
  const values: Record<string, string> = {};
  for (const part of partsFormatter(timeZone).formatToParts(date)) {
    if (part.type !== "literal") values[part.type] = part.value;
  }
  let hour = Number(values.hour ?? "0");
  if (hour === 24) hour = 0;
  return {
    year: Number(values.year ?? "1970"),
    month: Number(values.month ?? "1"),
    day: Number(values.day ?? "1"),
    hour,
    minute: Number(values.minute ?? "0"),
    second: Number(values.second ?? "0"),
  };
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function localDayKey(date: Date = new Date(), timeZone?: string): string {
  const parts = getDateParts(date, timeZone);
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

export function parseDayKey(key: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

export function addDaysToParts(parts: DateParts, days: number): DateParts {
  const base = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days, 12, 0, 0));
  return {
    year: base.getUTCFullYear(),
    month: base.getUTCMonth() + 1,
    day: base.getUTCDate(),
    hour: 0,
    minute: 0,
    second: 0,
  };
}

function offsetAt(date: Date, timeZone: string): number {
  const parts = getDateParts(date, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  const base = Math.floor(date.getTime() / 1000) * 1000;
  return asUtc - base;
}

export function zonedTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
): Date {
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const firstOffset = offsetAt(new Date(utcGuess), timeZone);
  let timestamp = utcGuess - firstOffset;
  const secondOffset = offsetAt(new Date(timestamp), timeZone);
  if (secondOffset !== firstOffset) timestamp = utcGuess - secondOffset;
  return new Date(timestamp);
}

export function nextOccurrence(
  hhmm: string,
  timeZone: string,
  now: Date = new Date(),
): Date {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (!match) return new Date(now.getTime() + 60_000);
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const parts = getDateParts(now, timeZone);
  let candidate = zonedTimeToUtc(parts.year, parts.month, parts.day, hour, minute, timeZone);
  if (candidate.getTime() <= now.getTime()) {
    const tomorrow = addDaysToParts(parts, 1);
    candidate = zonedTimeToUtc(
      tomorrow.year,
      tomorrow.month,
      tomorrow.day,
      hour,
      minute,
      timeZone,
    );
  }
  return candidate;
}

export function formatTime(
  date: Date,
  locale: string,
  timeZone?: string,
  hour12 = false,
): string {
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12,
  }).format(date);
}

export function formatDate(
  date: Date,
  locale: string,
  timeZone?: string,
  options: Intl.DateTimeFormatOptions = {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  },
): string {
  return new Intl.DateTimeFormat(locale, { timeZone, ...options }).format(date);
}

export interface DurationParts {
  hours: number;
  minutes: number;
  seconds: number;
  totalMinutes: number;
}

export function splitDuration(milliseconds: number): DurationParts {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { hours, minutes, seconds, totalMinutes: Math.floor(totalSeconds / 60) };
}

const SHORT_UNITS: Record<string, { h: string; m: string; s: string; less: string }> = {
  en: { h: "h", m: "m", s: "s", less: "<1m" },
  fr: { h: "h", m: "min", s: "s", less: "<1min" },
  ar: { h: "س", m: "د", s: "ث", less: "أقل من دقيقة" },
};

export function formatDurationShort(milliseconds: number, locale: string): string {
  const units = SHORT_UNITS[locale] ?? SHORT_UNITS.en;
  const { hours, minutes, seconds } = splitDuration(milliseconds);
  if (hours > 0) return `${hours}${units.h} ${minutes}${units.m}`;
  if (minutes > 0) return `${minutes}${units.m} ${String(seconds).padStart(2, "0")}${units.s}`;
  if (seconds > 0) return `${seconds}${units.s}`;
  return units.less;
}

export function badgeCountdown(milliseconds: number): string {
  const { totalMinutes } = splitDuration(milliseconds);
  if (totalMinutes < 1) return "<1m";
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes > 0 ? `${hours}h${minutes}` : `${hours}h`;
}

function parseHijriParts(date: Date, offsetDays: number, timeZone?: string): HijriParts {
  const shifted = new Date(date.getTime() + offsetDays * DAY_MS);
  const formatter = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  });
  const values: Record<string, string> = {};
  for (const part of formatter.formatToParts(shifted)) {
    if (part.type !== "literal") values[part.type] = part.value;
  }
  return {
    year: Number((values.year ?? "0").replace(/[^\d]/g, "")),
    month: Number((values.month ?? "0").replace(/[^\d]/g, "")),
    day: Number((values.day ?? "0").replace(/[^\d]/g, "")),
  };
}

export function hijriParts(
  date: Date = new Date(),
  offsetDays = 0,
  timeZone?: string,
): HijriParts {
  return parseHijriParts(date, offsetDays, timeZone);
}

export function hijriDateString(
  date: Date,
  offsetDays: number,
  locale: string,
  timeZone?: string,
): string {
  const shifted = new Date(date.getTime() + offsetDays * DAY_MS);
  return new Intl.DateTimeFormat(`${locale}-u-ca-islamic-umalqura`, {
    timeZone,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(shifted);
}

export function isRamadan(
  date: Date = new Date(),
  offsetDays = 0,
  timeZone?: string,
): boolean {
  return hijriParts(date, offsetDays, timeZone).month === 9;
}

function minutesOfDay(hhmm: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function isQuietHours(
  now: Date,
  start: string,
  end: string,
  timeZone?: string,
): boolean {
  const startMinutes = minutesOfDay(start);
  const endMinutes = minutesOfDay(end);
  if (startMinutes === null || endMinutes === null) return false;
  const parts = getDateParts(now, timeZone);
  const current = parts.hour * 60 + parts.minute;
  if (startMinutes === endMinutes) return false;
  if (startMinutes < endMinutes) return current >= startMinutes && current < endMinutes;
  return current >= startMinutes || current < endMinutes;
}
