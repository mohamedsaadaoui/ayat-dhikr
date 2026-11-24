import type {
  HighLatitudeRule,
  Madhab,
  PrayerName,
  Settings,
} from "./settings";

export const PRAYER_METHOD_IDS = [
  "tunisia",
  "mwl",
  "egyptian",
  "karachi",
  "ummAlQura",
  "dubai",
  "qatar",
  "kuwait",
  "moonsightingCommittee",
  "northAmerica",
  "turkey",
  "tehran",
  "other",
] as const;

export type PrayerMethodId = (typeof PRAYER_METHOD_IDS)[number];

export const PRAYER_NAMES: readonly PrayerName[] = [
  "fajr",
  "sunrise",
  "dhuhr",
  "asr",
  "maghrib",
  "isha",
] as const;

export const NOTIFIABLE_PRAYERS: readonly PrayerName[] = [
  "fajr",
  "dhuhr",
  "asr",
  "maghrib",
  "isha",
] as const;

export interface CityNames {
  ar: string;
  en: string;
  fr: string;
}

export interface City {
  id: string;
  name: CityNames;
  country: CityNames;
  latitude: number;
  longitude: number;
  timezone: string;
}

export interface PrayerCoordinates {
  latitude: number;
  longitude: number;
}

export interface PrayerComputeInput {
  coords: PrayerCoordinates;
  timezone: string;
  method: string;
  madhab: Madhab;
  highLatitudeRule: HighLatitudeRule;
  adjustments: Record<PrayerName, number>;
}

export interface PrayerSchedule {
  dateKey: string;
  timezone: string;
  coords: PrayerCoordinates;
  times: Record<PrayerName, Date | null>;
}

export interface NextPrayer {
  name: PrayerName;
  at: Date;
  tomorrow: boolean;
}

export type PrayerSettings = Settings["prayer"];
