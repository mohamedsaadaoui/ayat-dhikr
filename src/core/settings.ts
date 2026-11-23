import type {
  CustomDhikr,
  DeepPartial,
  HighLatitudeRule,
  Locale,
  Madhab,
  PrayerName,
  ResolvedLocale,
  Settings,
  ThemeMode,
  TranslationLocale,
  VerseMode,
} from "@/types/settings";

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export const DEFAULT_SETTINGS: Settings = {
  schemaVersion: 2,
  locale: "auto",
  theme: {
    mode: "auto",
    wallpaper: "auto",
    schedule: {
      dawn: "dawn",
      day: "emerald",
      dusk: "dusk",
      night: "night",
    },
  },
  prayer: {
    enabled: false,
    cityId: null,
    coords: null,
    timezone: null,
    method: "tunisia",
    madhab: "shafi",
    highLatitudeRule: "recommended",
    adjustments: {
      fajr: 0,
      sunrise: 0,
      dhuhr: 0,
      asr: 0,
      maghrib: 0,
      isha: 0,
    },
    notifications: {
      enabled: false,
      beforeMinutes: 10,
      adhan: false,
      volume: 80,
      silentPre: true,
    },
    badge: true,
    showOnNewTab: true,
  },
  adhkar: {
    reminders: false,
    morningTime: "06:00",
    eveningTime: "17:30",
  },
  reminders: {
    enabled: false,
    intervalMinutes: 60,
  },
  quietHours: {
    enabled: false,
    start: "22:00",
    end: "06:00",
  },
  tasbih: {
    selectedId: "subhanallah",
    target: 33,
    sound: false,
    vibrate: true,
    custom: [],
  },
  newtab: {
    widgets: {
      prayer: true,
      verse: true,
      adhkar: true,
      tasbih: true,
    },
    verseMode: "daily",
  },
  hijri: {
    offsetDays: 0,
  },
  ramadan: {
    mode: "auto",
  },
  quran: {
    translation: "en",
    fontSize: 28,
  },
};

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function asNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function asInteger(value: unknown, fallback: number, min: number, max: number): number {
  return Math.round(asNumber(value, fallback, min, max));
}

function asEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function asTime(value: unknown, fallback: string): string {
  return typeof value === "string" && TIME_PATTERN.test(value) ? value : fallback;
}

function asRecord(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

function asNullableCoords(
  value: unknown,
): { latitude: number; longitude: number } | null {
  if (!isRecord(value)) return null;
  const latitude = value.latitude;
  const longitude = value.longitude;
  if (typeof latitude !== "number" || typeof longitude !== "number") return null;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;
  return { latitude, longitude };
}

function sanitizeCustomDhikr(value: unknown): CustomDhikr[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: CustomDhikr[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) continue;
    const id = asString(entry.id, "").trim();
    const arabic = asString(entry.arabic, "").trim();
    if (!id || !arabic || seen.has(id)) continue;
    seen.add(id);
    const translations = asRecord(entry.translations);
    result.push({
      id,
      arabic,
      transliteration: asString(entry.transliteration, "").trim(),
      translations: {
        en: asString(translations.en, "").trim(),
        fr: asString(translations.fr, "").trim(),
      },
      target: asInteger(entry.target, 33, 0, 9999),
    });
  }
  return result.slice(0, 50);
}

function sanitizeAdjustments(value: unknown): Record<PrayerName, number> {
  const raw = asRecord(value);
  const names: PrayerName[] = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];
  return names.reduce(
    (acc, name) => {
      acc[name] = asInteger(raw[name], 0, -30, 30);
      return acc;
    },
    {} as Record<PrayerName, number>,
  );
}

export function sanitizeSettings(input: unknown): Settings {
  const raw = asRecord(input);
  const theme = asRecord(raw.theme);
  const schedule = asRecord(theme.schedule);
  const prayer = asRecord(raw.prayer);
  const notifications = asRecord(prayer.notifications);
  const adhkar = asRecord(raw.adhkar);
  const reminders = asRecord(raw.reminders);
  const quietHours = asRecord(raw.quietHours);
  const tasbih = asRecord(raw.tasbih);
  const newtab = asRecord(raw.newtab);
  const widgets = asRecord(newtab.widgets);
  const hijri = asRecord(raw.hijri);
  const ramadan = asRecord(raw.ramadan);
  const quran = asRecord(raw.quran);

  return {
    schemaVersion: 2,
    locale: asEnum<Locale>(raw.locale, ["auto", "en", "fr", "ar"], "auto"),
    theme: {
      mode: asEnum<ThemeMode>(theme.mode, ["auto", "light", "dark"], "auto"),
      wallpaper: asString(theme.wallpaper, "auto"),
      schedule: {
        dawn: asString(schedule.dawn, "dawn"),
        day: asString(schedule.day, "emerald"),
        dusk: asString(schedule.dusk, "dusk"),
        night: asString(schedule.night, "night"),
      },
    },
    prayer: {
      enabled: asBoolean(prayer.enabled, false),
      cityId: asNullableString(prayer.cityId),
      coords: asNullableCoords(prayer.coords),
      timezone: asNullableString(prayer.timezone),
      method: asString(prayer.method, "tunisia"),
      madhab: asEnum<Madhab>(prayer.madhab, ["shafi", "hanafi"], "shafi"),
      highLatitudeRule: asEnum<HighLatitudeRule>(
        prayer.highLatitudeRule,
        ["recommended", "middle", "seventh", "angle"],
        "recommended",
      ),
      adjustments: sanitizeAdjustments(prayer.adjustments),
      notifications: {
        enabled: asBoolean(notifications.enabled, false),
        beforeMinutes: asInteger(notifications.beforeMinutes, 10, 0, 60),
        adhan: asBoolean(notifications.adhan, false),
        volume: asInteger(notifications.volume, 80, 0, 100),
        silentPre: asBoolean(notifications.silentPre, true),
      },
      badge: asBoolean(prayer.badge, true),
      showOnNewTab: asBoolean(prayer.showOnNewTab, true),
    },
    adhkar: {
      reminders: asBoolean(adhkar.reminders, false),
      morningTime: asTime(adhkar.morningTime, "06:00"),
      eveningTime: asTime(adhkar.eveningTime, "17:30"),
    },
    reminders: {
      enabled: asBoolean(reminders.enabled, false),
      intervalMinutes: asInteger(reminders.intervalMinutes, 60, 5, 1440),
    },
    quietHours: {
      enabled: asBoolean(quietHours.enabled, false),
      start: asTime(quietHours.start, "22:00"),
      end: asTime(quietHours.end, "06:00"),
    },
    tasbih: {
      selectedId: asString(tasbih.selectedId, "subhanallah"),
      target: asInteger(tasbih.target, 33, 0, 9999),
      sound: asBoolean(tasbih.sound, false),
      vibrate: asBoolean(tasbih.vibrate, true),
      custom: sanitizeCustomDhikr(tasbih.custom),
    },
    newtab: {
      widgets: {
        prayer: asBoolean(widgets.prayer, true),
        verse: asBoolean(widgets.verse, true),
        adhkar: asBoolean(widgets.adhkar, true),
        tasbih: asBoolean(widgets.tasbih, true),
      },
      verseMode: asEnum<VerseMode>(newtab.verseMode, ["daily", "random"], "daily"),
    },
    hijri: {
      offsetDays: asInteger(hijri.offsetDays, 0, -3, 3),
    },
    ramadan: {
      mode: asEnum(ramadan.mode, ["auto", "on", "off"], "auto"),
    },
    quran: {
      translation: asEnum<TranslationLocale>(quran.translation, ["en", "fr"], "en"),
      fontSize: asInteger(quran.fontSize, 28, 18, 48),
    },
  };
}

export function deepMerge<T>(base: T, patch: DeepPartial<T>): T {
  if (patch === undefined) return base;
  if (Array.isArray(base) || Array.isArray(patch)) {
    return patch as T;
  }
  if (isRecord(base) && isRecord(patch)) {
    const result: Record<string, unknown> = { ...base };
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined) continue;
      result[key] = deepMerge(result[key], value as DeepPartial<unknown>);
    }
    return result as T;
  }
  return patch as T;
}

export function mergeSettings(current: Settings, patch: DeepPartial<Settings>): Settings {
  return sanitizeSettings(deepMerge(current, patch));
}

export function resolveLocale(locale: Locale, browserLanguage: string): ResolvedLocale {
  if (locale !== "auto") return locale;
  const normalized = browserLanguage.toLowerCase();
  if (normalized.startsWith("ar")) return "ar";
  if (normalized.startsWith("fr")) return "fr";
  return "en";
}

export function resolveThemeMode(
  mode: ThemeMode,
  prefersLight: boolean,
): "light" | "dark" {
  if (mode === "light") return "light";
  if (mode === "dark") return "dark";
  return prefersLight ? "light" : "dark";
}
