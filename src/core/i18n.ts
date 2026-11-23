import ar from "@/locales/ar.json";
import en from "@/locales/en.json";
import fr from "@/locales/fr.json";
import type { Locale, LocalizedText, ResolvedLocale } from "@/types/settings";
import { resolveLocale } from "./settings";

export type MessageKey = keyof typeof en;
type Dictionary = Record<MessageKey, string>;

const dictionaries: Record<ResolvedLocale, Dictionary> = {
  en,
  fr,
  ar,
};

let currentLocale: ResolvedLocale = "en";

export function detectBrowserLanguage(): string {
  try {
    if (typeof chrome !== "undefined" && chrome.i18n?.getUILanguage) {
      return chrome.i18n.getUILanguage();
    }
  } catch {
    // Fall through to navigator.
  }
  if (typeof navigator !== "undefined" && navigator.language) {
    return navigator.language;
  }
  return "en";
}

export function initI18n(
  locale: Locale,
  browserLanguage: string = detectBrowserLanguage(),
): ResolvedLocale {
  currentLocale = resolveLocale(locale, browserLanguage);
  applyDocumentLocale();
  return currentLocale;
}

export function setI18nLocale(locale: ResolvedLocale): void {
  currentLocale = locale;
  applyDocumentLocale();
}

export function getLocale(): ResolvedLocale {
  return currentLocale;
}

export function isRtl(): boolean {
  return currentLocale === "ar";
}

export function getDirection(): "rtl" | "ltr" {
  return isRtl() ? "rtl" : "ltr";
}

export function intlLocale(): string {
  if (currentLocale === "ar") return "ar-TN";
  if (currentLocale === "fr") return "fr-FR";
  return "en-US";
}

export function applyDocumentLocale(): void {
  if (typeof document === "undefined") return;
  document.documentElement.lang = currentLocale;
  document.documentElement.dir = getDirection();
}

export function t(
  key: MessageKey,
  params?: Record<string, string | number>,
): string {
  const dictionary = dictionaries[currentLocale] ?? dictionaries.en;
  const template = dictionary[key] ?? dictionaries.en[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : String(value);
  });
}

export function localizedText(
  value: LocalizedText,
  locale: ResolvedLocale = currentLocale,
): string {
  return value[locale] || value.en || value.ar;
}
