import "@/styles/newtab.css";
import type { Verse } from "@/types/content";
import type { Settings } from "@/types/settings";
import { adhkarSummary } from "@/core/adhkar";
import { getRandomVerse, getVerseOfDay } from "@/core/content";
import { formatDate, formatDurationShort, hijriDateString, localDayKey } from "@/core/dates";
import { el, formatNumber, qs } from "@/core/dom";
import {
  getLocale,
  initI18n,
  intlLocale,
  localizedText,
  t,
} from "@/core/i18n";
import {
  computePrayerSchedule,
  formatPrayerTime,
  getNextPrayer,
  PRAYER_LABEL_KEYS,
  scheduleEntries,
  toPrayerComputeInput,
} from "@/core/prayer";
import {
  getState,
  subscribe,
  updateProgress,
  type AppState,
} from "@/core/storage";
import { dailyTotal } from "@/core/tasbih";
import { applyColorMode, applyWallpaper } from "@/core/wallpaper";
import { icon } from "@/ui/icons";
import {
  brandBlock,
  brandMark,
  iconButton,
  progressBar,
  renderBoot,
  renderError,
} from "@/ui/shared";

const root = qs<HTMLDivElement>("#newtab-root");
let state: AppState | null = null;
let randomVerse: Verse | null = null;
let countdownTarget = 0;

function appVersion(): string {
  try {
    return chrome.runtime.getManifest().version;
  } catch {
    return "2.0.0";
  }
}

function translation(translations: { en: string; fr: string }): string {
  const locale = getLocale();
  if (locale === "ar") return "";
  return translations[locale] || translations.en;
}

function applyAppearance(settings: Settings): void {
  applyWallpaper(settings.theme.wallpaper);
  applyColorMode(settings.theme.mode);
}

function openPopup(tab?: string): void {
  const fallback = (): void => {
    try {
      const url = `${chrome.runtime.getURL("popup.html")}${tab ? `#${tab}` : ""}`;
      void chrome.tabs.create({ url });
    } catch {
      window.open(chrome.runtime.getURL("popup.html"), "_blank");
    }
  };
  const action = chrome.action as unknown as {
    openPopup?: () => Promise<void>;
  };
  if (typeof action.openPopup === "function") {
    void action.openPopup().catch(fallback);
    return;
  }
  fallback();
}

function currentVerse(): Verse {
  if (!state) return getVerseOfDay();
  if (state.settings.newtab.verseMode === "random") {
    randomVerse ??= getRandomVerse();
    return randomVerse;
  }
  return getVerseOfDay(localDayKey(), state.progress.newtab.verseOffset);
}

function header(): HTMLElement {
  if (!state) return el("header");
  const now = new Date();
  const locale = intlLocale();
  return el("header", { className: "newtab-top" }, [
    el("div", { className: "newtab-brand" }, [
      brandMark(),
      el("div", {}, [brandBlock(t("app.tagline"))]),
    ]),
    el("div", { className: "row" }, [
      el("div", { className: "newtab-date" }, [
        el("p", {
          className: "hijri",
          text: hijriDateString(now, state.settings.hijri.offsetDays, locale),
        }),
        el("p", {
          className: "gregorian",
          text: formatDate(now, locale),
        }),
      ]),
      iconButton("settings", t("common.settings"), () => {
        try {
          chrome.runtime.openOptionsPage();
        } catch {
          window.location.href = chrome.runtime.getURL("options.html");
        }
      }),
    ]),
  ]);
}

function hero(): HTMLElement {
  const verse = currentVerse();
  const translated = translation(verse.translations);
  return el("section", { className: "card newtab-hero fade-in" }, [
    el("p", { className: "eyebrow", text: t("verse.title") }),
    el("p", {
      className: "arabic newtab-verse",
      text: verse.arabic,
      attrs: { lang: "ar", dir: "rtl" },
    }),
    translated
      ? el("p", { className: "newtab-translation", text: translated })
      : null,
    el("p", { className: "verse-reference", text: verse.reference }),
    el("div", { className: "newtab-actions" }, [
      el(
        "button",
        {
          className: "btn btn--primary",
          attrs: { type: "button" },
          on: { click: () => void nextVerse() },
        },
        [icon("arrow-right", 16), t("newtab.anotherVerse")],
      ),
      el(
        "button",
        {
          className: "btn",
          attrs: { type: "button" },
          on: { click: () => openPopup("home") },
        },
        [icon("book", 16), t("newtab.tasbih")],
      ),
    ]),
  ]);
}

function prayerWidget(): HTMLElement {
  if (!state) return el("section");
  const settings = state.settings;
  const input = toPrayerComputeInput(settings.prayer);
  if (!settings.prayer.enabled || !input) {
    return el("section", { className: "card widget fade-in" }, [
      el("div", { className: "widget-head" }, [
        el("span", { text: t("newtab.nextPrayer") }),
        icon("bell", 16),
      ]),
      el("p", { className: "widget-value", text: t("prayer.off") }),
      el("p", { className: "widget-note", text: t("prayer.disabledNote") }),
      el(
        "button",
        {
          className: "widget-link",
          attrs: { type: "button" },
          on: { click: () => openPopup("settings") },
        },
        [t("common.settings")],
      ),
    ]);
  }

  const now = new Date();
  const schedule = computePrayerSchedule(input, now);
  const next = getNextPrayer(input, now);
  const rows = scheduleEntries(schedule).map(({ name, at }) =>
    el("div", {
      className: `prayer-line ${next?.name === name ? "is-next" : ""}`.trim(),
    }, [
      el("span", { className: "prayer-line__name", text: t(PRAYER_LABEL_KEYS[name]) }),
      el("span", {
        className: "prayer-line__time",
        text: formatPrayerTime(at, intlLocale(), input.timezone),
      }),
    ]),
  );

  return el("section", { className: "card widget prayer-widget fade-in" }, [
    el("div", { className: "widget-head" }, [
      el("span", { text: t("newtab.nextPrayer") }),
      icon("bell", 16),
    ]),
    next
      ? el("p", {
          className: "widget-value",
          text: t(PRAYER_LABEL_KEYS[next.name]),
        })
      : null,
    next
      ? el("p", { className: "widget-note prayer-widget__meta" }, [
          el("span", {
            text: formatPrayerTime(next.at, intlLocale(), input.timezone),
          }),
          el("span", {
            className: "prayer-countdown",
            text: t("prayer.in", {
              duration: formatDurationShort(
                next.at.getTime() - now.getTime(),
                intlLocale(),
              ),
            }),
            attrs: {
              "data-countdown": String(next.at.getTime()),
              "aria-live": "polite",
            },
          }),
        ])
      : null,
    el("div", { className: "prayer-lines" }, rows),
  ]);
}

function updateCountdowns(): void {
  const nodes = document.querySelectorAll<HTMLElement>("[data-countdown]");
  if (nodes.length === 0) return;
  const now = Date.now();
  for (const node of nodes) {
    const target = Number(node.dataset.countdown ?? "0");
    const remaining = target - now;
    if (remaining <= 0) {
      if (target !== countdownTarget) {
        countdownTarget = target;
        render();
      }
      continue;
    }
    node.textContent = t("prayer.in", {
      duration: formatDurationShort(remaining, intlLocale()),
    });
  }
}

function adhkarWidget(): HTMLElement {
  if (!state) return el("section");
  const summary = adhkarSummary(state.progress);
  const bar = progressBar();
  bar.set(summary.total > 0 ? summary.done / summary.total : 0);
  return el("section", { className: "card widget fade-in" }, [
    el("div", { className: "widget-head" }, [
      el("span", { text: t("newtab.adhkarProgress") }),
      icon("check", 16),
    ]),
    el("p", {
      className: "widget-value",
      text: `${formatNumber(summary.done, intlLocale())} / ${formatNumber(summary.total, intlLocale())}`,
    }),
    bar.root,
    el("p", {
      className: "widget-note",
      text: localizedText({
        en: "Keep your morning and evening remembrance close.",
        fr: "Gardez vos invocations du matin et du soir à portée.",
        ar: "اجعل أذكار الصباح والمساء قريبة منك.",
      }),
    }),
    el(
      "button",
      {
        className: "widget-link",
        attrs: { type: "button" },
        on: { click: () => openPopup("adhkar") },
      },
      [t("common.openSettings"), icon("arrow-right", 14)],
    ),
  ]);
}

function tasbihWidget(): HTMLElement {
  if (!state) return el("section");
  return el("section", { className: "card widget fade-in" }, [
    el("div", { className: "widget-head" }, [
      el("span", { text: t("newtab.tasbih") }),
      icon("reset", 16),
    ]),
    el("p", {
      className: "widget-value",
      text: formatNumber(dailyTotal(state.progress), intlLocale()),
    }),
    el("p", { className: "widget-note", text: t("tasbih.today") }),
    el(
      "button",
      {
        className: "widget-link",
        attrs: { type: "button" },
        on: { click: () => openPopup("home") },
      },
      [t("common.openSettings"), icon("arrow-right", 14)],
    ),
  ]);
}

function widgets(): HTMLElement | null {
  if (!state) return null;
  const enabled = state.settings.newtab.widgets;
  const cards: HTMLElement[] = [];
  if (enabled.prayer && state.settings.prayer.showOnNewTab) {
    cards.push(prayerWidget());
  }
  if (enabled.adhkar) cards.push(adhkarWidget());
  if (enabled.tasbih) cards.push(tasbihWidget());
  if (cards.length === 0) return null;
  return el("section", { className: "newtab-widgets" }, cards);
}

function footer(): HTMLElement {
  return el("footer", { className: "newtab-footer" }, [
    el("span", { text: t("settings.privacy") }),
    el("div", { className: "row" }, [
      el("span", { text: t("app.name") }),
      el("span", { text: `v${appVersion()}` }),
    ]),
  ]);
}

function render(): void {
  if (!state) return;
  root.replaceChildren(
    el("div", { className: "newtab-shell" }, [
      header(),
      state.settings.newtab.widgets.verse ? hero() : null,
      widgets(),
      footer(),
    ]),
  );
}

async function nextVerse(): Promise<void> {
  if (!state) return;
  if (state.settings.newtab.verseMode === "random") {
    randomVerse = getRandomVerse(currentVerse().id);
    render();
    return;
  }
  const today = localDayKey();
  const nextOffset = state.progress.newtab.verseOffset + 1;
  try {
    const saved = await updateProgress((current) => ({
      ...current,
      newtab: {
        ...current.newtab,
        verseDate: today,
        verseOffset: nextOffset,
      },
    }));
    state = { ...state, progress: saved };
    render();
  } catch (error) {
    console.error("Failed to change verse", error);
  }
}

async function ensureDailyVerse(): Promise<void> {
  if (!state) return;
  if (state.settings.newtab.verseMode !== "daily") return;
  const today = localDayKey();
  if (state.progress.newtab.verseDate === today) return;
  try {
    const saved = await updateProgress((current) => ({
      ...current,
      newtab: {
        ...current.newtab,
        verseDate: today,
        verseOffset: 0,
      },
    }));
    state = { ...state, progress: saved };
  } catch (error) {
    console.error("Failed to reset daily verse", error);
  }
}

async function boot(): Promise<void> {
  renderBoot(root);
  try {
    const initial = await getState();
    state = initial;
    initI18n(initial.settings.locale);
    applyAppearance(initial.settings);
    await ensureDailyVerse();
    subscribe((next) => {
      state = next;
      initI18n(next.settings.locale);
      applyAppearance(next.settings);
      render();
    });
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", () => {
      if (state) applyColorMode(state.settings.theme.mode);
    });
    window.setInterval(() => {
      if (state) applyWallpaper(state.settings.theme.wallpaper);
    }, 60_000);
    window.setInterval(updateCountdowns, 1_000);
    render();
  } catch (error) {
    console.error("Failed to boot new tab", error);
    renderError(root, t("errors.content"));
  }
}

void boot();
