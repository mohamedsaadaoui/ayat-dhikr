import "@/styles/popup.css";
import type { AdhkarSetId } from "@/types/content";
import type { DeepPartial, Settings } from "@/types/settings";
import {
  adhkarDone,
  incrementAdhkar,
  itemCount,
  resetAdhkarSet,
} from "@/core/adhkar";
import {
  getAdhkarSet,
  getDhikrById,
  getDhikrItems,
  getVerseOfDay,
} from "@/core/content";
import { formatNumber, el, qs } from "@/core/dom";
import { formatDurationShort, localDayKey } from "@/core/dates";
import {
  getLocale,
  initI18n,
  intlLocale,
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
  saveSettings,
  subscribe,
  updateProgress,
  type AppState,
} from "@/core/storage";
import {
  currentCount,
  dailyTotal,
  decrement,
  increment,
  progressRatio,
  resetCurrent,
  TASBIH_TARGETS,
} from "@/core/tasbih";
import {
  applyColorMode,
  applyWallpaper,
  WALLPAPER_LABELS,
  WALLPAPERS,
} from "@/core/wallpaper";
import { icon } from "@/ui/icons";
import {
  brandBlock,
  brandMark,
  iconButton,
  progressBar,
  renderBoot,
  renderError,
  settingRow,
  switchControl,
} from "@/ui/shared";

type TabId = "home" | "adhkar" | "settings";

const root = qs<HTMLDivElement>("#popup-root");
let state: AppState | null = null;
let activeTab: TabId = "home";
let adhkarSet: AdhkarSetId = "morning";
let popupVerseOffset = 0;
let countdownTarget = 0;
let audioContext: AudioContext | null = null;
let toastTimer: number | undefined;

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

function toast(message: string): void {
  let node = document.querySelector<HTMLDivElement>(".toast");
  if (!node) {
    node = el("div", { className: "toast", attrs: { role: "status" } });
    document.body.appendChild(node);
  }
  node.textContent = message;
  node.classList.add("is-visible");
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => node?.classList.remove("is-visible"), 2200);
}

function playClick(): void {
  if (!state?.settings.tasbih.sound) return;
  try {
    audioContext ??= new AudioContext();
    if (audioContext.state === "suspended") void audioContext.resume();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const now = audioContext.currentTime;
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(880, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.035, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.1);
  } catch {
    // Audio is optional.
  }
}

function vibrate(): void {
  if (!state?.settings.tasbih.vibrate) return;
  if (typeof navigator.vibrate === "function") navigator.vibrate(10);
}

function selectControl(
  value: string,
  options: Array<{ value: string; label: string }>,
  label: string,
  onChange: (value: string) => void,
): HTMLSelectElement {
  const select = el("select", {
    className: "select",
    attrs: { "aria-label": label },
  });
  for (const item of options) {
    const option = el("option", {
      text: item.label,
      attrs: { value: item.value },
    });
    option.selected = item.value === value;
    select.appendChild(option);
  }
  select.addEventListener("change", () => onChange(select.value));
  return select;
}

function timeInput(
  value: string,
  label: string,
  onChange: (value: string) => void,
): HTMLInputElement {
  const input = el("input", {
    className: "input",
    attrs: { type: "time", value, "aria-label": label },
  });
  input.value = value;
  input.addEventListener("change", () => onChange(input.value));
  return input;
}

function buildHeader(): HTMLElement {
  return el("header", { className: "popup-header" }, [
    brandMark(),
    el("div", { className: "grow" }, [brandBlock(t("app.tagline"))]),
    iconButton("settings", t("common.settings"), () => {
      activeTab = "settings";
      render();
    }),
  ]);
}

function buildTabs(): HTMLElement {
  const tabs: Array<{ id: TabId; label: string }> = [
    { id: "home", label: t("tabs.home") },
    { id: "adhkar", label: t("tabs.adhkar") },
    { id: "settings", label: t("tabs.settings") },
  ];
  return el(
    "nav",
    {
      className: "popup-tabs",
      attrs: { role: "tablist", "aria-label": t("app.name") },
    },
    tabs.map((tab) =>
      el("button", {
        className: "tab",
        text: tab.label,
        attrs: {
          type: "button",
          role: "tab",
          "aria-selected": String(activeTab === tab.id),
          "aria-controls": "popup-main",
        },
        on: {
          click: () => {
            activeTab = tab.id;
            render();
          },
        },
      }),
    ),
  );
}

function buildFooter(): HTMLElement {
  const progress = state?.progress;
  const total = progress ? dailyTotal(progress) : 0;
  return el("footer", { className: "popup-footer" }, [
    el("span", {
      text: `${formatNumber(total, intlLocale())} ${t("common.today").toLowerCase()}`,
    }),
    el("span", { text: `v${appVersion()}` }),
  ]);
}

function verseCard(): HTMLElement {
  const verse = getVerseOfDay(localDayKey(), popupVerseOffset);
  const translated = translation(verse.translations);
  return el("section", { className: "card verse-card fade-in" }, [
    el("p", { className: "eyebrow", text: t("verse.title") }),
    el("p", {
      className: "arabic",
      text: verse.arabic,
      attrs: { lang: "ar", dir: "rtl" },
    }),
    translated
      ? el("p", { className: "verse-translation", text: translated })
      : null,
    el("p", { className: "verse-reference", text: verse.reference }),
    el(
      "button",
      {
        className: "btn btn--sm",
        attrs: { type: "button" },
        on: {
          click: () => {
            popupVerseOffset += 1;
            render();
          },
        },
      },
      [icon("arrow-right", 14), t("verse.another")],
    ),
  ]);
}

function tasbihCard(): HTMLElement {
  if (!state) return el("div");
  const dhikr =
    getDhikrById(state.settings.tasbih.selectedId) ?? getDhikrItems()[0]!;
  const count = currentCount(state.progress, dhikr.id);
  const target = state.settings.tasbih.target;
  const ratio = progressRatio(count, target);
  const reached = target > 0 && count >= target;
  const ring = el("button", {
    className: "tasbih-ring",
    attrs: {
      type: "button",
      "aria-label": `${t("tasbih.countLabel")}: ${dhikr.transliteration}`,
    },
    on: { click: () => void handleIncrement(dhikr.id) },
  });
  ring.style.setProperty("--progress", String(Math.round(ratio * 100)));
  ring.appendChild(
    el("span", { className: "tasbih-ring-content" }, [
      el("span", {
        className: "tasbih-count",
        text: formatNumber(count, intlLocale()),
        attrs: { "aria-live": "polite" },
      }),
      el("span", {
        className: "tasbih-target",
        text:
          target > 0
            ? `/ ${formatNumber(target, intlLocale())}`
            : t("tasbih.noLimit"),
      }),
      reached
        ? el("span", { className: "tasbih-reached", text: t("tasbih.targetReached") })
        : null,
    ]),
  );

  const dhikrOptions = getDhikrItems().map((item) => ({
    value: item.id,
    label: item.transliteration,
  }));
  const targetOptions = [
    ...TASBIH_TARGETS.map((value) => ({
      value: String(value),
      label: formatNumber(value, intlLocale()),
    })),
    { value: "0", label: t("tasbih.noLimit") },
  ];

  return el("section", { className: "card tasbih-card fade-in" }, [
    el("div", { className: "tasbih-dhikr" }, [
      el("p", {
        className: "arabic",
        text: dhikr.arabic,
        attrs: { lang: "ar", dir: "rtl" },
      }),
      el("p", { className: "translit", text: dhikr.transliteration }),
    ]),
    ring,
    el("div", { className: "tasbih-today" }, [
      el("span", { text: t("tasbih.today") }),
      el("strong", {
        text: formatNumber(dailyTotal(state.progress), intlLocale()),
      }),
    ]),
    el("div", { className: "select-row" }, [
      selectControl(
        dhikr.id,
        dhikrOptions,
        t("tasbih.choose"),
        (value) => void persist({ tasbih: { selectedId: value } }),
      ),
      selectControl(
        String(target),
        targetOptions,
        t("tasbih.target"),
        (value) => void persist({ tasbih: { target: Number(value) } }),
      ),
    ]),
    el("div", { className: "tasbih-controls" }, [
      el(
        "button",
        {
          className: "btn",
          attrs: { type: "button" },
          on: { click: () => void handleUndo(dhikr.id) },
        },
        [icon("undo", 15), t("tasbih.undo")],
      ),
      el(
        "button",
        {
          className: "btn",
          attrs: { type: "button" },
          on: { click: () => void handleReset(dhikr.id) },
        },
        [icon("reset", 15), t("tasbih.reset")],
      ),
    ]),
  ]);
}

function prayerCard(): HTMLElement | null {
  if (!state) return null;
  const settings = state.settings;
  if (!settings.prayer.enabled) return null;
  const input = toPrayerComputeInput(settings.prayer);
  if (!input) {
    return el("section", { className: "card prayer-card fade-in" }, [
      el("p", { className: "eyebrow", text: t("prayer.next") }),
      el("p", { className: "hint", text: t("prayer.notSet") }),
    ]);
  }

  const now = new Date();
  const schedule = computePrayerSchedule(input, now);
  const next = getNextPrayer(input, now);
  const rows = scheduleEntries(schedule).map(({ name, at }) =>
    el("div", {
      className: `prayer-mini ${next?.name === name ? "is-next" : ""}`.trim(),
    }, [
      el("span", { className: "prayer-mini__name", text: t(PRAYER_LABEL_KEYS[name]) }),
      el("span", {
        className: "prayer-mini__time",
        text: formatPrayerTime(at, intlLocale(), input.timezone),
      }),
    ]),
  );

  return el("section", { className: "card prayer-card fade-in" }, [
    el("div", { className: "prayer-card__head" }, [
      el("p", { className: "eyebrow", text: t("prayer.next") }),
      next
        ? el("p", {
            className: "prayer-card__name",
            text: t(PRAYER_LABEL_KEYS[next.name]),
          })
        : null,
      next
        ? el("p", { className: "prayer-card__meta" }, [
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
    ]),
    el("div", { className: "prayer-mini-grid" }, rows),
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

function renderHome(main: HTMLElement): void {
  const prayer = prayerCard();
  main.replaceChildren(
    ...(prayer
      ? [prayer, verseCard(), tasbihCard()]
      : [verseCard(), tasbihCard()]),
  );
}

function renderAdhkar(main: HTMLElement): void {
  if (!state) return;
  const set = getAdhkarSet(adhkarSet);
  const done = adhkarDone(state.progress, adhkarSet);
  const total = set.items.length;
  const progress = progressBar();
  progress.set(total > 0 ? done / total : 0);

  const segment = el(
    "div",
    {
      className: "adhkar-segment",
      attrs: { role: "tablist", "aria-label": t("tabs.adhkar") },
    },
    [
      { id: "morning" as const, label: t("adhkar.morning") },
      { id: "evening" as const, label: t("adhkar.evening") },
    ].map((item) =>
      el("button", {
        text: item.label,
        attrs: {
          type: "button",
          role: "tab",
          "aria-selected": String(adhkarSet === item.id),
        },
        on: {
          click: () => {
            adhkarSet = item.id;
            render();
          },
        },
      }),
    ),
  );

  const head = el("div", { className: "adhkar-head" }, [
    segment,
    el("div", { className: "adhkar-progress" }, [
      progress.root,
      el("span", {
        text: `${formatNumber(done, intlLocale())} / ${formatNumber(total, intlLocale())}`,
      }),
    ]),
    el("div", { className: "row row--between" }, [
      el("p", {
        className: "small muted",
        text: t("adhkar.progress", { done, total }),
      }),
      el(
        "button",
        {
          className: "btn btn--sm btn--ghost",
          attrs: { type: "button" },
          on: { click: () => void handleResetAdhkar() },
        },
        [icon("reset", 14), t("adhkar.startOver")],
      ),
    ]),
  ]);

  const list = el(
    "div",
    { className: "adhkar-list" },
    set.items.map((item) => {
      const count = itemCount(state!.progress, adhkarSet, item.id);
      const complete = count >= item.count;
      const text = translation(item.translations);
      return el(
        "button",
        {
          className: `adhkar-item${complete ? " is-done" : ""}`,
          attrs: {
            type: "button",
            "aria-label": t("adhkar.itemLabel", {
              text: item.transliteration || item.arabic,
              count,
              target: item.count,
            }),
          },
          on: { click: () => void handleAdhkar(item.id) },
        },
        [
          el("p", {
            className: "arabic",
            text: item.arabic,
            attrs: { lang: "ar", dir: "rtl" },
          }),
          text ? el("p", { className: "small muted", text }) : null,
          el("div", { className: "adhkar-item-foot" }, [
            el("span", {
              className: "adhkar-count",
              text: t("adhkar.count", { count, target: item.count }),
            }),
            complete
              ? el("span", { className: "adhkar-check" }, [
                  icon("check", 14),
                  t("adhkar.done"),
                ])
              : null,
          ]),
        ],
      );
    }),
  );

  main.replaceChildren(head, list);
}

function renderSettings(main: HTMLElement): void {
  if (!state) return;
  const settings = state.settings;
  const languageOptions = [
    { value: "auto", label: t("settings.languageAuto") },
    { value: "en", label: "English" },
    { value: "fr", label: "Français" },
    { value: "ar", label: "العربية" },
  ];
  const themeOptions = [
    { value: "auto", label: t("settings.themeAuto") },
    { value: "light", label: t("settings.themeLight") },
    { value: "dark", label: t("settings.themeDark") },
  ];
  const wallpaperOptions = WALLPAPERS.map((value) => ({
    value,
    label: t(WALLPAPER_LABELS[value]),
  }));
  const targetOptions = [
    ...TASBIH_TARGETS.map((value) => ({
      value: String(value),
      label: formatNumber(value, intlLocale()),
    })),
    { value: "0", label: t("tasbih.noLimit") },
  ];
  const intervalOptions = [15, 30, 45, 60, 90, 120].map((value) => ({
    value: String(value),
    label: t("reminders.everyMinutes", { minutes: value }),
  }));

  const general = el("div", { className: "settings-list" }, [
    settingRow(
      t("settings.language"),
      null,
      selectControl(settings.locale, languageOptions, t("settings.language"), (value) =>
        void persist({ locale: value as Settings["locale"] }),
      ),
    ),
    settingRow(
      t("settings.theme"),
      null,
      selectControl(settings.theme.mode, themeOptions, t("settings.theme"), (value) =>
        void persist({ theme: { mode: value as Settings["theme"]["mode"] } }),
      ),
    ),
    settingRow(
      t("settings.wallpaper"),
      null,
      selectControl(
        settings.theme.wallpaper,
        wallpaperOptions,
        t("settings.wallpaper"),
        (value) => void persist({ theme: { wallpaper: value } }),
      ),
    ),
  ]);

  const tasbih = el("div", { className: "settings-list" }, [
    settingRow(
      t("settings.target"),
      null,
      selectControl(
        String(settings.tasbih.target),
        targetOptions,
        t("settings.target"),
        (value) => void persist({ tasbih: { target: Number(value) } }),
      ),
    ),
    settingRow(
      t("settings.sound"),
      null,
      switchControl(settings.tasbih.sound, (checked) => {
        void persist({ tasbih: { sound: checked } });
      }, t("settings.sound")),
    ),
    settingRow(
      t("settings.vibrate"),
      null,
      switchControl(settings.tasbih.vibrate, (checked) => {
        void persist({ tasbih: { vibrate: checked } });
      }, t("settings.vibrate")),
    ),
  ]);

  const reminders = el("div", { className: "settings-list" }, [
    settingRow(
      t("reminders.dhikr"),
      null,
      switchControl(settings.reminders.enabled, (checked) => {
        void persist({ reminders: { enabled: checked } });
      }, t("reminders.dhikr")),
    ),
    settingRow(
      t("reminders.title"),
      null,
      selectControl(
        String(settings.reminders.intervalMinutes),
        intervalOptions,
        t("reminders.title"),
        (value) => void persist({ reminders: { intervalMinutes: Number(value) } }),
      ),
    ),
    settingRow(
      t("reminders.adhkar"),
      null,
      switchControl(settings.adhkar.reminders, (checked) => {
        void persist({ adhkar: { reminders: checked } });
      }, t("reminders.adhkar")),
    ),
  ]);

  const adhkarTimes = el("div", { className: "settings-list" }, [
    settingRow(
      t("reminders.morning"),
      null,
      timeInput(settings.adhkar.morningTime, t("reminders.morning"), (value) => {
        void persist({ adhkar: { morningTime: value } });
      }),
    ),
    settingRow(
      t("reminders.evening"),
      null,
      timeInput(settings.adhkar.eveningTime, t("reminders.evening"), (value) => {
        void persist({ adhkar: { eveningTime: value } });
      }),
    ),
  ]);

  const prayer = el("section", { className: "card stack", style: { padding: "16px" } }, [
    el("p", { className: "eyebrow", text: t("settings.prayer") }),
    el("div", { className: "settings-list" }, [
      settingRow(
        t("prayer.enable"),
        null,
        switchControl(settings.prayer.enabled, (checked) => {
          void persist({ prayer: { enabled: checked } });
        }, t("prayer.enable")),
      ),
    ]),
    el("p", { className: "hint", text: t("settings.prayerNote") }),
  ]);

  const allSettings = el(
    "button",
    {
      className: "btn btn--primary",
      attrs: { type: "button" },
      on: {
        click: () => {
          try {
            chrome.runtime.openOptionsPage();
          } catch {
            toast(t("common.error"));
          }
        },
      },
    },
    [icon("settings", 16), t("settings.openFull")],
  );

  main.replaceChildren(
    el("section", { className: "card stack", style: { padding: "16px" } }, [
      el("p", { className: "eyebrow", text: t("settings.general") }),
      general,
    ]),
    el("section", { className: "card stack", style: { padding: "16px" } }, [
      el("p", { className: "eyebrow", text: t("settings.tasbih") }),
      tasbih,
    ]),
    el("section", { className: "card stack", style: { padding: "16px" } }, [
      el("p", { className: "eyebrow", text: t("settings.reminders") }),
      reminders,
      adhkarTimes,
    ]),
    prayer,
    allSettings,
  );
}

function render(): void {
  if (!state) return;
  const main = el("main", {
    className: "popup-main",
    attrs: { id: "popup-main", role: "tabpanel" },
  });
  if (activeTab === "home") renderHome(main);
  else if (activeTab === "adhkar") renderAdhkar(main);
  else renderSettings(main);

  root.replaceChildren(
    el("div", { className: "popup-shell" }, [
      buildHeader(),
      buildTabs(),
      main,
      buildFooter(),
    ]),
  );
}

async function persist(patch: DeepPartial<Settings>): Promise<void> {
  if (!state) return;
  try {
    const next = await saveSettings(patch);
    state = { ...state, settings: next };
    initI18n(next.locale);
    applyAppearance(next);
    render();
  } catch (error) {
    console.error("Failed to save settings", error);
    toast(t("errors.storage"));
  }
}

async function handleIncrement(id: string): Promise<void> {
  if (!state) return;
  const target = state.settings.tasbih.target;
  const preview = increment(state.progress, id, target);
  if (preview.progress === state.progress) return;
  playClick();
  vibrate();
  try {
    const saved = await updateProgress((current) => increment(current, id, target).progress);
    state = { ...state, progress: saved };
    render();
  } catch (error) {
    console.error("Failed to update tasbih", error);
    toast(t("errors.storage"));
  }
}

async function handleUndo(id: string): Promise<void> {
  if (!state) return;
  try {
    const saved = await updateProgress((current) => decrement(current, id));
    state = { ...state, progress: saved };
    render();
  } catch (error) {
    console.error("Failed to undo", error);
    toast(t("errors.storage"));
  }
}

async function handleReset(id: string): Promise<void> {
  if (!state) return;
  try {
    const saved = await updateProgress((current) => resetCurrent(current, id));
    state = { ...state, progress: saved };
    render();
  } catch (error) {
    console.error("Failed to reset", error);
    toast(t("errors.storage"));
  }
}

async function handleAdhkar(itemId: string): Promise<void> {
  if (!state) return;
  try {
    const saved = await updateProgress((current) =>
      incrementAdhkar(current, adhkarSet, itemId),
    );
    state = { ...state, progress: saved };
    render();
  } catch (error) {
    console.error("Failed to update adhkar", error);
    toast(t("errors.storage"));
  }
}

async function handleResetAdhkar(): Promise<void> {
  if (!state) return;
  try {
    const saved = await updateProgress((current) =>
      resetAdhkarSet(current, adhkarSet),
    );
    state = { ...state, progress: saved };
    render();
  } catch (error) {
    console.error("Failed to reset adhkar", error);
    toast(t("errors.storage"));
  }
}

async function boot(): Promise<void> {
  renderBoot(root);
  try {
    const initial = await getState();
    state = initial;
    initI18n(initial.settings.locale);
    applyAppearance(initial.settings);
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
    console.error("Failed to boot popup", error);
    renderError(root, t("errors.content"));
  }
}

void boot();
