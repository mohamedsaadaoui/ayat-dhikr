import type { LocalizedText } from "./settings";

export interface Verse {
  id: string;
  surah: number | null;
  ayah: number | null;
  arabic: string;
  translations: {
    en: string;
    fr: string;
  };
  reference: string;
  legacy?: boolean;
}

export interface DhikrItem {
  id: string;
  arabic: string;
  transliteration: string;
  translations: {
    en: string;
    fr: string;
  };
  defaultTarget: number;
  legacy?: boolean;
}

export interface DhikrData {
  items: DhikrItem[];
}

export interface AdhkarItem {
  id: string;
  legacyIndex: number;
  arabic: string;
  transliteration: string;
  translations: {
    en: string;
    fr: string;
  };
  count: number;
  legacy?: boolean;
}

export interface AdhkarSet {
  id: string;
  title: LocalizedText;
  items: AdhkarItem[];
}

export interface AdhkarData {
  morning: AdhkarSet;
  evening: AdhkarSet;
}

export type AdhkarSetId = keyof AdhkarData;
