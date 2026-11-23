import "@/styles/options.css";
import type { DeepPartial, Settings } from "@/types/settings";
import { formatNumber, el, qs } from "@/core/dom";
import { initI18n, intlLocale, t } from "@/core/i18n";
import {
  getState,
  saveSettings,
  subscribe,
  type AppState,
} from "@/core/storage";
import { TASBIH_TARGETS } from "@/core/tasbih";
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
  noteCard,
  renderBoot,
  renderError,
  switchControl,
} from "@/ui/shared";

const root = qs<HTMLDivElement>("#options-root");
let state: AppState | null = null;
let statusNode: HTMLElement | null = null;

function appVersion(): string {
  try {
    return chrome.runtime.getManifest().version;
  } catch {
    return "2.0.0";
  }
}

function applyAppearance(settings: Settings): void {
  applyWallpaper(settings.theme.wallpaper);
  applyColorMode(settings.theme.mode);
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

function optionRow(
  label: string,
  hint: string | null,
  control: Node,
): HTMLDivElement {
  return el("div", { className: "option-row" }, [
    el("div", { className: "grow" }, [
      el("p", { className: "label", text: label }),
      hint ? el("p", { className: "hint", text: hint }) : null,
    ]),
    control,
  ]);
}

function optionSwitch(
  label: string,
  hint: string | null,
  checked: boolean,
  onChange: (checked: boolean) => void,
): HTMLDivElement {
  return optionRow(label, hint, switchControl(checked, onChange, label));
}

function timeField(
  label: string,
  value: string,
  onChange: (value: string) => void,
): HTMLDivElement {
  return el("div", { className: "time-field" }, [
    el("span", { className: "label", text: label }),
    timeInput(value, label, onChange),
  ]);
}

function section(
  title: string,
  subtitle: string | null,
  children: Node[],
): HTMLElement {
  return el("section", { className: "card options-section" }, [
    el("div", { className: "section-head" }, [
      el("div", {}, [
        el("h2", { className: "h2", text: title }),
        subtitle ? el("p", { className: "small", text: subtitle }) : null,
      ]),
    ]),
    ...children,
  ]);
}

function generalSection(settings: Settings): HTMLElement {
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
  const hijriOptions = [-2, -1, 0, 1, 2].map((value) => ({
    value: String(value),
    label: t("settings.days", {
      days: value > 0 ? `+${value}` : String(value),
    }),
  }));

  return section(t("settings.general"), t("app.tagline"), [
    el("div", { className: "option-grid" }, [
      optionRow(
        t("settings.language"),
        null,
        selectControl(settings.locale, languageOptions, t("settings.language"), (value) =>
          void persist({ locale: value as Settings["locale"] }),
        ),
      ),
      optionRow(
        t("settings.theme"),
        null,
        selectControl(settings.theme.mode, themeOptions, t("settings.theme"), (value) =>
          void persist({ theme: { mode: value as Settings["theme"]["mode"] } }),
        ),
      ),
      optionRow(
        t("settings.wallpaper"),
        t("settings.wallpaperAuto"),
        selectControl(
          settings.theme.wallpaper,
          wallpaperOptions,
          t("settings.wallpaper"),
          (value) => void persist({ theme: { wallpaper: value } }),
        ),
      ),
      optionRow(
        t("settings.hijriOffset"),
        null,
        selectControl(
          String(settings.hijri.offsetDays),
          hijriOptions,
          t("settings.hijriOffset"),
          (value) => void persist({ hijri: { offsetDays: Number(value) } }),
        ),
      ),
    ]),
  ]);
}

function newtabSection(settings: Settings): HTMLElement {
  const verseOptions = [
    { value: "daily", label: t("settings.verseDaily") },
    { value: "random", label: t("settings.verseRandom") },
  ];
  return section(t("settings.newtab"), t("settings.widgets"), [
    optionRow(
      t("settings.verseMode"),
      null,
      selectControl(
        settings.newtab.verseMode,
        verseOptions,
        t("settings.verseMode"),
        (value) =>
          void persist({
            newtab: { verseMode: value as Settings["newtab"]["verseMode"] },
          }),
      ),
    ),
    el("div", { className: "option-stack" }, [
      optionSwitch(
        t("settings.widgetPrayer"),
        t("settings.prayerNote"),
        settings.newtab.widgets.prayer,
        (checked) =>
          void persist({ newtab: { widgets: { prayer: checked } } }),
      ),
      optionSwitch(
        t("settings.widgetVerse"),
        null,
        settings.newtab.widgets.verse,
        (checked) => void persist({ newtab: { widgets: { verse: checked } } }),
      ),
      optionSwitch(
        t("settings.widgetAdhkar"),
        null,
        settings.newtab.widgets.adhkar,
        (checked) => void persist({ newtab: { widgets: { adhkar: checked } } }),
      ),
      optionSwitch(
        t("settings.widgetTasbih"),
        null,
        settings.newtab.widgets.tasbih,
        (checked) => void persist({ newtab: { widgets: { tasbih: checked } } }),
      ),
    ]),
  ]);
}

function reminderSection(settings: Settings): HTMLElement {
  const intervalOptions = [15, 30, 45, 60, 90, 120].map((value) => ({
    value: String(value),
    label: t("reminders.everyMinutes", { minutes: value }),
  }));
  return section(t("settings.reminders"), t("reminders.title"), [
    optionSwitch(
      t("reminders.dhikr"),
      t("settings.notificationNote"),
      settings.reminders.enabled,
      (checked) => void persist({ reminders: { enabled: checked } }),
    ),
    optionRow(
      t("reminders.title"),
      null,
      selectControl(
        String(settings.reminders.intervalMinutes),
        intervalOptions,
        t("reminders.title"),
        (value) =>
          void persist({ reminders: { intervalMinutes: Number(value) } }),
      ),
    ),
    optionSwitch(
      t("reminders.adhkar"),
      t("settings.notificationNote"),
      settings.adhkar.reminders,
      (checked) => void persist({ adhkar: { reminders: checked } }),
    ),
    el("div", { className: "time-grid" }, [
      timeField(t("reminders.morning"), settings.adhkar.morningTime, (value) =>
        void persist({ adhkar: { morningTime: value } }),
      ),
      timeField(t("reminders.evening"), settings.adhkar.eveningTime, (value) =>
        void persist({ adhkar: { eveningTime: value } }),
      ),
    ]),
    el("hr", { className: "divider" }),
    optionSwitch(
      t("settings.quietHours"),
      null,
      settings.quietHours.enabled,
      (checked) => void persist({ quietHours: { enabled: checked } }),
    ),
    el("div", { className: "time-grid" }, [
      timeField(t("settings.quietStart"), settings.quietHours.start, (value) =>
        void persist({ quietHours: { start: value } }),
      ),
      timeField(t("settings.quietEnd"), settings.quietHours.end, (value) =>
        void persist({ quietHours: { end: value } }),
      ),
    ]),
    noteCard(t("settings.notificationNote"), "bell"),
  ]);
}

function tasbihSection(settings: Settings): HTMLElement {
  const targetOptions = [
    ...TASBIH_TARGETS.map((value) => ({
      value: String(value),
      label: formatNumber(value, intlLocale()),
    })),
    { value: "0", label: t("tasbih.noLimit") },
  ];
  return section(t("settings.tasbih"), null, [
    el("div", { className: "option-grid" }, [
      optionRow(
        t("settings.target"),
        null,
        selectControl(
          String(settings.tasbih.target),
          targetOptions,
          t("settings.target"),
          (value) => void persist({ tasbih: { target: Number(value) } }),
        ),
      ),
    ]),
    el("div", { className: "option-stack" }, [
      optionSwitch(
        t("settings.sound"),
        null,
        settings.tasbih.sound,
        (checked) => void persist({ tasbih: { sound: checked } }),
      ),
      optionSwitch(
        t("settings.vibrate"),
        null,
        settings.tasbih.vibrate,
        (checked) => void persist({ tasbih: { vibrate: checked } }),
      ),
    ]),
  ]);
}

function prayerSection(): HTMLElement {
  return section(t("settings.prayer"), null, [
    noteCard(t("settings.prayerComing"), "bell"),
  ]);
}

function aboutSection(): HTMLElement {
  return section(t("settings.about"), null, [
    el("div", { className: "about-block" }, [
      el("p", { className: "body", text: t("settings.aboutText") }),
      el("p", { className: "body", text: t("settings.privacy") }),
      el("div", { className: "about-meta" }, [
        el("span", { text: `${t("app.name")} v${appVersion()}` }),
        el("span", { text: "Manifest V3" }),
        el("span", { text: "Offline-first" }),
      ]),
    ]),
  ]);
}

function saveBar(): HTMLElement {
  statusNode = el("span", {
    className: "save-status",
    text: t("settings.autosave"),
  });
  return el("div", { className: "save-bar" }, [
    statusNode,
    el("div", { className: "row" }, [
      el(
        "button",
        {
          className: "btn btn--ghost",
          attrs: { type: "button" },
          on: {
            click: () => {
              try {
                void chrome.tabs.create({
                  url: chrome.runtime.getURL("newtab.html"),
                });
              } catch {
                window.open(chrome.runtime.getURL("newtab.html"), "_blank");
              }
            },
          },
        },
        [icon("home", 16), t("settings.newtab")],
      ),
    ]),
  ]);
}

function render(): void {
  if (!state) return;
  const scroll = window.scrollY;
  const settings = state.settings;
  root.replaceChildren(
    el("div", { className: "options-shell" }, [
      el("header", { className: "options-header" }, [
        el("div", { className: "options-brand" }, [
          brandMark(),
          el("div", {}, [brandBlock(t("app.tagline"))]),
        ]),
        el("span", { className: "pill", text: `v${appVersion()}` }),
      ]),
      generalSection(settings),
      newtabSection(settings),
      reminderSection(settings),
      tasbihSection(settings),
      prayerSection(),
      aboutSection(),
      saveBar(),
    ]),
  );
  window.scrollTo(0, scroll);
}

function setStatus(message: string, saved: boolean): void {
  if (!statusNode) return;
  statusNode.textContent = message;
  statusNode.classList.toggle("is-saved", saved);
}

async function persist(patch: DeepPartial<Settings>): Promise<void> {
  if (!state) return;
  try {
    const next = await saveSettings(patch);
    state = { ...state, settings: next };
    initI18n(next.locale);
    applyAppearance(next);
    render();
    setStatus(t("settings.saved"), true);
  } catch (error) {
    console.error("Failed to save settings", error);
    setStatus(t("errors.storage"), false);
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
    render();
  } catch (error) {
    console.error("Failed to boot options", error);
    renderError(root, t("errors.content"));
  }
}

void boot();
