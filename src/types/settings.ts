export type Locale = "auto" | "en" | "fr" | "ar";
export type ResolvedLocale = "en" | "fr" | "ar";
export type ThemeMode = "auto" | "light" | "dark";
export type VerseMode = "daily" | "random";
export type RamadanMode = "auto" | "on" | "off";
export type TranslationLocale = "en" | "fr";

export type PrayerName = "fajr" | "sunrise" | "dhuhr" | "asr" | "maghrib" | "isha";
export type Madhab = "shafi" | "hanafi";
export type HighLatitudeRule = "recommended" | "middle" | "seventh" | "angle";

export interface LocalizedText {
  ar: string;
  en: string;
  fr: string;
}

export interface CustomDhikr {
  id: string;
  arabic: string;
  transliteration: string;
  translations: {
    en: string;
    fr: string;
  };
  target: number;
}

export interface Settings {
  schemaVersion: 2;
  locale: Locale;
  theme: {
    mode: ThemeMode;
    wallpaper: "auto" | string;
    schedule: {
      dawn: string;
      day: string;
      dusk: string;
      night: string;
    };
  };
  prayer: {
    enabled: boolean;
    cityId: string | null;
    coords: { latitude: number; longitude: number } | null;
    timezone: string | null;
    method: string;
    madhab: Madhab;
    highLatitudeRule: HighLatitudeRule;
    adjustments: Record<PrayerName, number>;
    notifications: {
      enabled: boolean;
      beforeMinutes: number;
      adhan: boolean;
      volume: number;
      silentPre: boolean;
    };
    badge: boolean;
    showOnNewTab: boolean;
  };
  adhkar: {
    reminders: boolean;
    morningTime: string;
    eveningTime: string;
  };
  reminders: {
    enabled: boolean;
    intervalMinutes: number;
  };
  quietHours: {
    enabled: boolean;
    start: string;
    end: string;
  };
  tasbih: {
    selectedId: string;
    target: number;
    sound: boolean;
    vibrate: boolean;
    custom: CustomDhikr[];
  };
  newtab: {
    widgets: {
      prayer: boolean;
      verse: boolean;
      adhkar: boolean;
      tasbih: boolean;
    };
    verseMode: VerseMode;
  };
  hijri: {
    offsetDays: number;
  };
  ramadan: {
    mode: RamadanMode;
  };
  quran: {
    translation: TranslationLocale;
    fontSize: number;
  };
}

export type DeepPartial<T> = T extends readonly unknown[]
  ? T
  : T extends object
    ? { [K in keyof T]?: DeepPartial<T[K]> }
    : T;
