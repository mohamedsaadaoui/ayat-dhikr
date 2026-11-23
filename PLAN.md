# Ayat & Dhikr — Product and Engineering Plan

Status: **Phase 0 proposal — awaiting approval before the refactor**
Target release: **2.0.0** (current: 1.2.0)
Repository: currently not a git repository; Phase 0 will run `git init` so each phase can be one commit.

---

## 1. Product north star

A calm, fast, fully offline Islamic daily companion for Arabic, French and English speakers
(Tunisia and the Maghreb first, then global):

- accurate prayer times with a live countdown and optional adhan;
- verified Quran and adhkar content, with sources and authenticity grades;
- a tasbih that respects the user's data and works for years;
- a beautiful, quiet new tab page;
- zero accounts, zero ads, zero tracking, zero network calls.

The product should feel like a well-bound pocket mushaf, not a dashboard.

---

## 2. Audit of the current extension (v1.2.0)

### 2.1 Bugs and correctness

| ID | Finding | Impact | Reference |
|----|---------|--------|-----------|
| B1 | Daily keys use `toISOString().slice(0,10)` (UTC date). | Tasbih totals and adhkar progress reset at 01:00 in Tunisia, not local midnight. | `popup.js:2` |
| B2 | Popup shows a persisted random verse; new tab shows a date-based verse. | The two surfaces can show different "verse of the day". | `popup.js:14-19,98-100`, `newtab.js:10-14` |
| B3 | New tab "Another verse" offset is in memory only. | Every new tab resets the chosen verse. | `newtab.js:3,51` |
| B4 | At target, the counter resets to 0 and immediately increments to 1. | Surprising; the user loses the completed count. | `popup.js:112-116` |
| B5 | No undo. | One accidental click cannot be corrected. | `popup.js:112-119` |
| B6 | Only preset targets 33/99/100/0 exist. | Custom targets impossible; a stored custom value makes the select blank. | `popup.js:26`, `popup.html:35` |
| B7 | Adhkar reset uses `state.adhkar[state.tab]`. | If ever invoked while `tab === "home"`, it writes a bogus `home` key. | `popup.js:131` |
| B8 | Daily reset happens only when the popup opens; no midnight timer. | A popup left open across midnight shows stale totals. | `popup.js:94-97` |
| B9 | Adhkar alarms use `periodInMinutes: 1440`. | They drift by one hour across DST changes and after clock changes. | `data.js:69-74` |
| B10 | Background does not listen to `chrome.storage.onChanged`. | Changing settings outside the popup leaves alarms stale. | `background.js:28-34` |
| B11 | Alarm restoration runs only on startup/install. | A settings change or a missed reschedule can leave alarms wrong. | `background.js:28-34` |
| B12 | Notification clicks do nothing. | Users cannot jump to the relevant page. | `background.js:6-24` |
| B13 | No prayer times, no badge. | The highest-value feature is absent. | `manifest.json`, `background.js` |
| B14 | Stored values are trusted without validation. | A corrupt/out-of-range `dhikrIndex` crashes rendering (`DHIKR[undefined]`). | `popup.js:22`, `popup.js:94` |
| B15 | `chrome.storage.local.get(null)` merges every key into state. | Unknown keys leak into app state; no schema boundary. | `popup.js:94` |
| B16 | Wallpaper is inserted with `innerHTML`. | Safe today (fixed constants) but a future content injection risk and a lint blocker. | `newtab.js:28` |
| B17 | No storage schema version or migration. | The rewrite would silently lose `dhikrIndex`, `count`, `adhkar`, `wallTheme`, etc. | all storage calls |
| B18 | No options page. | All settings are cramped into the popup. | `manifest.json` |
| B19 | Hard-coded English UI, no RTL layout. | Not usable for the primary Arabic audience. | `popup.html`, `newtab.html`, `popup.js` |
| B20 | Dark-only popup, no `color-scheme`. | Ignores system light mode. | `popup.css` |
| B21 | Arabic relies on system fonts ("Amiri", "Noto Naskh Arabic", ...). | Many systems have none; Quran text falls back to poor shaping. | `popup.css:15`, `newtab.css:9` |
| B22 | Content is small and unverified: 12 verses, 8 dhikr, 2 adhkar sets. | Not a credible daily companion; no French, no transliteration, no sources/grades. | `data.js:2-59` |
| B23 | Quranic text was typed manually. | Cannot guarantee Uthmani accuracy; violates the content rule. | `data.js:2-14,30-33` |
| B24 | No source references or authenticity grades. | Users cannot verify what they recite. | `data.js` |
| B25 | No content validation. | Duplicates, empty fields and altered Quran text can ship. | none |
| B26 | No Quran reader, search, bookmarks or last-read position. | Missing a core requested feature. | none |
| B27 | No streaks, history, stats, export/import. | No long-term retention or data portability. | none |
| B28 | Hijri date is fixed to `islamic-umalqura`, no offset, English-only. | Moon-sighting differences cannot be respected. | `newtab.js:22` |
| B29 | No package/build/tests/CI. | Not reproducible, not reviewable, no safety net. | none |
| B30 | `notifications` is a required install permission. | Install warning even for users who never enable reminders. | `manifest.json:6-10` |
| B31 | Manifest lacks `options_ui`, `default_locale`, 32px icon, explicit CSP. | Store-readiness and i18n gaps. | `manifest.json` |
| B32 | Incomplete ARIA tabs, no live count announcements, small swatch targets. | Accessibility gaps. | `popup.html:8-12`, `newtab.css:25` |
| B33 | Wallpaper SVG is rebuilt every 10 minutes, restarting star animations. | Unnecessary repaint and motion. | `newtab.js:28,61` |
| B34 | Notification text mixes Arabic and English with a newline. | Inconsistent language and platform rendering. | `background.js:10,23` |
| B35 | No quiet hours. | Interval reminders can fire at night. | `background.js` |
| B36 | Data and scheduling logic are mixed in `data.js`. | The service worker imports all content and UI helpers. | `data.js:61-75` |
| B37 | `wallpaper.js` mixes browser globals and CommonJS `module.exports`. | Awkward testing and module boundaries. | `wallpaper.js:111` |
| B38 | CSS uses physical `left/right` and a fixed 340px popup. | RTL bugs and no shared design system for options. | `popup.css:17,60,66` |
| B39 | Duplicate `.remind` rule and hard-coded `color-scheme: dark`. | Maintenance and theming debt. | `popup.css:40,53,56` |
| B40 | New tab does not listen to storage changes. | Theme/language/widget changes need a reload. | `newtab.js:54-57` |
| B41 | `aria-live` on the whole verse section. | Screen readers may announce too much on updates. | `newtab.html:20` |
| B42 | No city search, coordinates or timezone handling. | Prayer times cannot be added correctly. | none |

### 2.2 Edge cases to handle explicitly

- Local midnight rollover while a page is open.
- DST spring-forward gaps and fall-back duplicates (e.g. 02:30 does not exist).
- Travel and timezone changes; city timezone differs from system timezone.
- Service worker suspension; alarms must be re-derived from storage, never from memory.
- Browser restart/update; stale alarms must be cleared and rebuilt.
- Corrupt or legacy storage; unknown keys; quota errors.
- Notification permission denied or revoked; offscreen permission denied.
- Audio autoplay policy when playing adhan from an offscreen document.
- Polar latitudes where Fajr/Isha may be undefined.
- Hijri date variance and moon sighting (offset setting).
- Font load failure; Arabic fallback shaping.
- Reduced motion, keyboard-only use, screen readers, RTL.
- Malformed export/import files; oversized imports.
- Large Quran data and search performance.
- Uninstall: local data disappears; export must be easy and discoverable.

### 2.3 Technical debt summary

- No modules, no types, no build, no lockfile, no tests.
- Globals (`VERSES`, `DHIKR`, `ADHKAR`, `THEMES`) shared through classic scripts.
- Content in code; no validation or provenance.
- Scheduling logic in both popup and background; no single source of truth.
- No design tokens, no shared components, no options surface.
- No documentation of decisions, sources, licenses or privacy.

---

## 3. Decisions chosen (defaults, documented so work can continue)

| Area | Decision | Why |
|------|----------|-----|
| Stack | **Vite + TypeScript**, no UI framework | Type-safe prayer/storage/migration logic, bundling for the ESM `adhan` package, multi-page output, lazy chunks, reproducible `dist/`. Vanilla DOM keeps the popup fast. |
| Build output | `npm run build` → `dist/` loadable unpacked; `npm run zip` for the store | Explicit, reproducible, CI-friendly. |
| Storage | `chrome.storage.local` only, split into `settings` and `progress`, both `schemaVersion: 2` | Small writes, typed access, versioned migration. No `storage.sync` (privacy and size). |
| i18n | Custom typed layer for UI + `chrome.i18n`/`_locales` for manifest strings | `chrome.i18n` alone is too limited for rich UI and content; custom layer gives RTL and manual override. |
| Permissions | Required: `storage`, `alarms`. Optional: `notifications`, `offscreen`. No host permissions. | Zero install warnings by default; ask for notifications/audio only when enabled. |
| Geolocation | **Not included by default.** Offline city search + manual latitude/longitude. | Chrome forbids `geolocation` in `optional_permissions`; it would be an install-time "Detect your physical location" warning. This conflicts with the minimal-permission rule, so the default build stays permission-clean. A build flag can add it later if you decide the warning is acceptable. |
| Prayer library | `adhan` 4.x (MIT), bundled | Well-known, offline, precise, no network. |
| Tunisia method | Custom `Tunisia` preset: Fajr 18°, Isha 18°, Shafi Asr, angle-based high-latitude rule | Tunisian Ministry of Religious Affairs convention as published by Salahtimes/IslamicFinder. MWL 18/17 remains the fallback for other regions. |
| Timezones | IANA timezone per city; display with `Intl`; prayer instants are absolute | Correct DST and travel behavior. |
| Adhan audio | CC0 recording "Beautiful adhan.ogg" by Adam-synagda (Wikimedia Commons), documented in `CREDITS.md`; synthesized chime fallback | Clear license that allows bundling. Playback via an offscreen document, opt-in. |
| Quran text | Tanzil Uthmani v1.1, verbatim, CC BY 3.0, checksum-verified | Verified source; changing the text is forbidden and will be enforced by a validator. |
| Quran translations | Pickthall (English) and Hamidullah (French) via Tanzil, unmodified, non-commercial use, attributed | Tanzil's terms allow non-commercial use with attribution; the extension is free, ad-free and account-free. |
| Adhkar content | Hisn al-Muslim categories; Arabic + transliteration + EN/FR meanings; source and grade for each item | Requested scope. Any item that cannot be verified is left out and listed in `TODO-CONTENT.md`. |
| Arabic font | Amiri (SIL OFL), bundled locally, `font-display: swap` | High-quality Quranic/Arabic shaping; license allows bundling. |
| Theme | Dark by default; light option; follow system unless overridden | Calm default, respect user preference. |
| New tab | Procedural SVG wallpaper, 4 existing themes + seasonal/Ramadan variants; default widgets: prayer + verse | Keep the boldness in wallpaper + verse; everything else quiet. |
| Versioning | Semver; this rewrite is **2.0.0** | Breaking storage/layout changes. |
| Git | `git init` in Phase 0; one commit per phase | Requested workflow. |

---

## 4. Target architecture

### 4.1 Directory layout

```
ayat-dhikr/
  package.json
  package-lock.json
  tsconfig.json
  vite.config.ts
  vitest.config.ts
  playwright.config.ts
  eslint.config.js
  .prettierrc
  .nvmrc
  .github/workflows/ci.yml
  public/
    manifest.json
    _locales/{en,fr,ar}/messages.json
    icons/{icon16,icon32,icon48,icon128}.png
    fonts/{Amiri-Regular.woff2,Amiri-Bold.woff2,OFL.txt}
    audio/adhan.ogg
    content/
      adhkar/*.json
      quran/{surahs.json,quran-uthmani.json,quran-en.json,quran-fr.json,CHECKSUMS.txt}
      verses.json
      cities.json
      occasions.json
      dhikr.json
  src/
    popup.html
    newtab.html
    options.html
    offscreen.html
    pages/
      popup/main.ts
      newtab/main.ts
      options/main.ts
      offscreen/main.ts
    background/index.ts
    core/
      storage.ts
      settings.ts
      migration.ts
      dates.ts
      prayer.ts
      geo.ts
      i18n.ts
      content.ts
      adhkar.ts
      tasbih.ts
      quran.ts
      reminders.ts
      notifications.ts
      badge.ts
      dom.ts
      events.ts
    ui/
      tabs.ts
      switch.ts
      toast.ts
      dialog.ts
      icons.ts
      tokens.css
      base.css
      components.css
    locales/{en,fr,ar}.json
    types/{settings.ts,progress.ts,content.ts}
  scripts/
    validate-content.mjs
    fetch-quran.mjs
    make-icons.mjs
    check-dist.mjs
    zip.mjs
  tests/
    unit/*.test.ts
    e2e/*.spec.ts
  PLAN.md
  TODO-CONTENT.md
  CREDITS.md
  PRIVACY.md
  CHANGELOG.md
  README.md
  dist/ (gitignored)
```

### 4.2 Build and module boundaries

- Vite root is `src`; `public/` is copied verbatim to `dist/`.
- HTML entries: `popup.html`, `newtab.html`, `options.html`, `offscreen.html`.
- Background is a separate Rollup entry emitted as a stable `background.js`, declared as
  `"background": { "service_worker": "background.js", "type": "module" }`.
- Content JSON lives in `public/content/` and is fetched with
  `chrome.runtime.getURL(...)` only when needed. No host permission, no network.
- The background must **not** import adhkar/Quran content. It only imports settings, prayer,
  dates, reminders, notifications and badge logic. This keeps service-worker startup small.
- Pages import shared core modules; the popup lazy-loads adhkar and Quran data only when
  the corresponding tab is opened.
- `npm run build` = content validation + `tsc --noEmit` + Vite build.
- `npm run dev` = Vite watch build (reload the unpacked extension in Chrome).
- `npm run zip` = store-ready zip of `dist/`.

### 4.3 Storage schema (v2)

Two keys: `settings` and `progress`. Both carry `schemaVersion: 2`.

```ts
type Locale = "auto" | "en" | "fr" | "ar";
type PrayerName = "fajr" | "sunrise" | "dhuhr" | "asr" | "maghrib" | "isha";

interface Settings {
  schemaVersion: 2;
  locale: Locale;
  theme: {
    mode: "auto" | "light" | "dark";
    wallpaper: "auto" | string;
    schedule: { dawn: string; day: string; dusk: string; night: string };
  };
  prayer: {
    enabled: boolean;
    cityId: string | null;
    coords: { latitude: number; longitude: number } | null;
    timezone: string | null;
    method: string;
    madhab: "shafi" | "hanafi";
    highLatitudeRule: "recommended" | "middle" | "seventh" | "angle";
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
  reminders: { enabled: boolean; intervalMinutes: number };
  quietHours: { enabled: boolean; start: string; end: string };
  tasbih: {
    selectedId: string;
    target: number;
    sound: boolean;
    vibrate: boolean;
    custom: CustomDhikr[];
  };
  newtab: {
    widgets: { prayer: boolean; verse: boolean; adhkar: boolean; tasbih: boolean };
    verseMode: "daily" | "random";
  };
  hijri: { offsetDays: number };
  ramadan: { mode: "auto" | "on" | "off" };
  quran: { translation: "en" | "fr"; fontSize: number };
}

interface Progress {
  schemaVersion: 2;
  tasbih: {
    current: Record<string, number>;
    daily: Record<string, number>; // YYYY-MM-DD -> total, pruned to 365 days
  };
  adhkar: Record<string, Record<string, Record<string, number>>>; // date -> set -> itemId -> count
  quran: {
    lastRead: { surah: number; ayah: number } | null;
    bookmarks: { surah: number; ayah: number; createdAt: string }[];
  };
  streaks: { current: number; best: number; lastDate: string | null };
  migration: { from: 1; at: string; backup?: unknown };
}
```

- Daily keys are **local calendar dates** (`YYYY-MM-DD`) computed with `Intl`, never UTC.
- History is pruned to 365 days; adhkar progress to 60 days.
- All reads go through typed getters with defaults and validation. Unknown keys are ignored
  and preserved only in the migration backup.

### 4.4 Migration v1 → v2

Runs idempotently from the storage layer in every context, with a backup. Mapping:

| Legacy key | New location |
|------------|--------------|
| `dhikrIndex` | `progress.tasbih.current` under the mapped dhikr id |
| `count` | `progress.tasbih.current[mappedId]` |
| `target` | `settings.tasbih.target` |
| `day` + `todayTotal` | `progress.tasbih.daily[day]` |
| `adhkar` (`{day, morning, evening}`) | `progress.adhkar[day]` with index→id mapping |
| `wallTheme` | `settings.theme.wallpaper` |
| `remindOn` + `interval` | `settings.reminders` |
| `adhkarOn` + `morningTime` + `eveningTime` | `settings.adhkar` |
| `verseIndex` | `progress.migration.backup.verseIndex` (not reused; the new bank is different) |
| `tab` | discarded (UI state) |

- The original values are copied into `progress.migration.backup` before old keys are removed.
- If any write fails, old keys are kept and migration is retried later.
- Unit tests cover fresh install, partial legacy data, corrupt values, and double migration.

### 4.5 Permissions

```json
"permissions": ["storage", "alarms"],
"optional_permissions": ["notifications", "offscreen"]
```

- `notifications` is requested from a user gesture when the user first enables prayer or
  adhkar reminders. Existing users with reminders enabled see a one-time "Enable notifications"
  banner after migration.
- `offscreen` is requested when the user enables the adhan sound. If denied, the extension
  falls back to the normal notification sound.
- No `host_permissions`, no `optional_host_permissions`, no `tabs`, no `scripting`.
- No remote requests. `fetch` is used only for `chrome.runtime.getURL("content/...")`.

### 4.6 Prayer times

- `adhan` 4.x, MIT, bundled. Custom `Tunisia` preset (18/18, Shafi, angle-based high latitude).
- Other presets: MWL, Egyptian, Karachi, Umm al-Qura, Dubai, Qatar, Kuwait, Moonsighting
  Committee, North America, Turkey, Tehran, Other.
- Asr madhab: Shafi default, Hanafi option.
- Per-prayer minute adjustments (−30…+30).
- City search from a bundled offline list (all 24 Tunisian governorates plus major Maghreb,
  European and global cities). Manual latitude/longitude entry. No geolocation by default.
- City timezone (IANA) used for display; absolute instants used for countdowns and alarms.
- Next prayer logic handles after-Isha → tomorrow's Fajr and before-Fajr → today's Fajr.
- Badge text: `"<1m"`, `"42m"`, `"1h"`; updated once per minute. Popup/new tab update every
  second from the cached schedule.
- Alarms:
  - `prayer-<date>-<name>` and `prayer-before-<date>-<name>` for the next 7 days;
  - `adhkar-morning` / `adhkar-evening` scheduled with absolute `when` and rescheduled on fire;
  - `remind` for interval dhikr reminders;
  - `badge-tick` every minute while prayer is enabled;
  - `daily-refresh` at local 00:05 to rebuild the next day;
  - `timezone-check` every 6 hours plus on startup/install/page message.
- All alarms are rebuilt on install, startup, settings change, prayer fire, daily refresh,
  timezone change and permission change. Stale `prayer-*` alarms are cleared first.
- Notifications include prayer name, localized time, city, and an optional pre-prayer reminder.
- Adhan playback uses an offscreen document (`AUDIO_PLAYBACK`), volume setting, and is
  disabled by default. If playback is blocked by autoplay policy, the notification sound
  remains the fallback and the UI explains it.
- DST, travel and service-worker suspension are covered by unit tests and absolute-time
  scheduling.

### 4.7 Content pipeline and provenance

- **Quran:** download Tanzil Uthmani v1.1, verify SHA-256, convert to JSON, never edit the text.
  A validator compares every verse-bank and adhkar Quranic quotation against the bundled
  Uthmani text and fails the build on any difference.
- **Translations:** Pickthall (EN) and Hamidullah (FR) from Tanzil, unmodified, with the
  required attribution and non-commercial notice. The extension is free and ad-free.
- **Verse bank:** 200+ curated references grouped by theme (patience, gratitude, trust,
  forgiveness, hope, mercy, etc.). Arabic and translations are pulled from the verified
  data files; only the selection and themes are ours.
- **Adhkar:** JSON per category. Required fields:
  `id`, `arabic` (full tashkeel), `transliteration`, `translations.en`, `translations.fr`,
  `count`, `source` (Quran ref or hadith collection/number), `grade` (for hadith).
  Categories: morning, evening, after-prayer, before-sleep, waking-up, travel, food
  (before/after), home entry/exit, plus a small distress/forgiveness set.
- **Validation script:** required fields, types, positive counts, duplicate ids and duplicate
  normalized Arabic, valid Quran references, valid surah/ayah counts, non-empty translations,
  no placeholders, no HTML/script, city coordinate/timezone sanity, verse-bank size, and
  Quran text integrity.
- **TODO-CONTENT.md:** every item that cannot be verified, every translation that needs
  scholarly review, and every source that needs a human check. Unverified content is not
  shipped.
- **CREDITS.md:** Tanzil text and translations, Amiri font (OFL), adhan (MIT), adhan audio
  (CC0), city data source, hadith reference links, and any other asset.

### 4.8 Internationalization and RTL

- Locales: English, French, Arabic. Auto-detect from `chrome.i18n.getUILanguage()`; manual
  override in settings. Fallback: English.
- UI strings in typed JSON dictionaries with parameter interpolation.
- Content strings carry `{ ar, en, fr }`; Arabic is the source and is never translated.
- `<html lang dir>` is set on every page; Arabic UI uses RTL.
- CSS uses logical properties (`margin-inline-start`, `padding-inline`, `inset-inline`,
  `text-align: start/end`). Arabic text blocks explicitly use `dir="rtl" lang="ar"`.
- Dates/times use `Intl` with `ar-TN`, `fr` and `en`; Hijri uses `islamic-umalqura` plus a
  user offset (−3…+3 days). A note explains that moon sighting varies.
- Manifest name/description use `_locales`; store descriptions are provided in all three
  languages.

### 4.9 Design system

- Tokens for color, spacing, radii, type, shadows, focus rings; dark and light palettes.
- Popup: calm cards, clear hierarchy, one accent (gold/green), 360px width, keyboard-first.
- Options: sectioned form, immediate save with a "Saved" status, inline validation.
- New tab: one bold composition (wallpaper + verse), quiet widgets, subtle veil for contrast.
- Amiri for Arabic; system UI for Latin. No remote fonts.
- Focus-visible rings, 44px minimum touch targets in interactive lists, reduced-motion support.
- New tab widgets: next prayer, verse of the day, adhkar progress, tasbih. Defaults: prayer
  and verse on; adhkar and tasbih off. User toggles in options.

### 4.10 Performance budgets

- New tab first paint < 200 ms on a mid-range laptop: minimal HTML, local CSS, immediate
  clock paint, CSS gradient fallback for the wallpaper, SVG built once and cached per theme.
- Popup opens instantly: shell renders before storage resolves; no Quran/adhan data loaded
  until needed.
- Quran data lazy-loaded on reader/search; parsed once and cached in memory.
- Background stays small; no content imports; badge updates once per minute, not per second.
- Wallpaper animation only when `prefers-reduced-motion` is not set.

### 4.11 Security and privacy

- Strict MV3 CSP: `script-src 'self'; object-src 'self';`. No inline scripts, no remote code,
  no `eval`, no `new Function`.
- No `innerHTML` with dynamic data; use `textContent`/`createElement`/`createElementNS`.
  Wallpaper SVG is built with DOM APIs or trusted static templates.
- No analytics, tracking, accounts, ads or remote requests. `fetch` only for bundled
  `chrome.runtime.getURL` files.
- Import/export JSON is validated and size-limited; no code execution.
- `PRIVACY.md` states clearly: all data stays on the device; optional notifications and
  audio are local; no geolocation permission in the default build.
- A `check-dist.mjs` script verifies manifest paths, absence of inline scripts, and absence
  of remote fetches before release.

### 4.12 Testing and CI

- **Unit (Vitest):** local day keys, DST gaps/overlaps, timezone conversion, next prayer,
  prayer method/adjustments, Hijri offset, streak/history math, tasbih undo/target,
  adhkar progress, migration v1→v2, import/export validation, search normalization,
  i18n fallback/RTL, wallpaper determinism, content schema/checksums.
- **E2E (Playwright):** load `dist/` as an unpacked extension; test popup, new tab, options,
  migration, language switch, prayer countdown, badge, notification permission flow,
  export/import, and absence of console/CSP errors.
- **CI:** `npm ci`, lint, typecheck, content validation, unit tests, build, Playwright E2E,
  upload `dist` artifact. Node 22 LTS on Ubuntu, with Playwright Chromium and xvfb.
- **Lint:** ESLint flat config + TypeScript strict + `eslint-plugin-no-unsanitized`; Prettier.
- Coverage target: 80% for `src/core` logic; not a hard gate initially.

---

## 5. Phase plan

### Phase 0 — Foundation (this phase)

1. Write this audit and plan.
2. `git init`; add `.gitignore`, `package.json`, lockfile, TypeScript, Vite, ESLint, Prettier,
   Vitest, Playwright scaffolding.
3. Create the module structure, storage schema/defaults, migration v1→v2, date helpers,
   i18n foundation, design tokens, safe DOM helpers.
4. Add `options.html` with a first settings shell; add quick settings to the popup.
5. Preserve the existing features (verse, tasbih, adhkar, reminders, wallpaper, clock, Hijri)
   while moving them onto the new foundation.
6. Add initial unit tests for migration, local dates and i18n.
7. Run lint, typecheck, tests and `npm run build`; inspect `dist/` against MV3 rules.

**Commit:** `feat: phase 0 foundation and storage migration`

### Phase 1 — Prayer times (highest value)

1. Add `adhan`, the Tunisia preset and other methods, madhab and per-prayer adjustments.
2. Add offline city search (all Tunisian governorates + Maghreb/world cities), manual
   coordinates and timezone handling.
3. Add prayer settings to options and quick settings to the popup.
4. Show next prayer + live countdown in popup, new tab and toolbar badge.
5. Add prayer alarms, pre-prayer notifications, optional adhan playback via offscreen,
   notification click handling, and rescheduling on startup/install/settings change.
6. Move `notifications` and `offscreen` to optional permissions with a permission UX.
7. Add DST/timezone/next-prayer unit tests and a prayer E2E test.

**Commit:** `feat: offline prayer times, countdown, badge and adhan`

### Phase 2 — Content depth and accuracy

1. Download Tanzil Uthmani v1.1, verify checksum, generate JSON; add Pickthall/Hamidullah
   translations with attribution.
2. Build the 200+ verse bank by theme; add the Quran reader (surah list, search, bookmarks,
   last-read) with lazy loading.
3. Replace the adhkar set with verified Hisn al-Muslim categories; add transliteration,
   EN/FR meanings, counts, sources and grades.
4. Add the content validator and wire it into build/CI.
5. Add `TODO-CONTENT.md` and `CREDITS.md`; leave out anything unverified.

**Commit:** `feat: verified Quran, verse bank and adhkar content`

### Phase 3 — Tasbih, progress, Ramadan

1. Custom dhikr, custom targets, undo, click sound, haptic-style animation, keyboard support.
2. Streaks, daily/weekly stats, accessible history chart; prune old data.
3. Ramadan mode: countdown, suhoor/iftar from computed prayer times, Hijri offset and major
   Islamic occasions.
4. Export/import all user data as versioned JSON with validation and backup.

**Commit:** `feat: tasbih progress, Ramadan mode and data portability`

### Phase 4 — New tab and design

1. Expand procedural themes; per-time-of-day mapping; seasonal/Ramadan variants.
2. Add toggleable widgets (prayer, verse, adhkar, tasbih) with calm defaults.
3. Bundle Amiri locally; add light/dark tokens for popup and options.
4. Optimize wallpaper rendering and first paint; measure < 200 ms.

**Commit:** `feat: new tab experience, themes and local Arabic font`

### Phase 5 — Internationalization and accessibility

1. Complete EN/FR/AR UI dictionaries; manifest `_locales`; manual override; RTL logical CSS.
2. ARIA tabs/panels, live regions, focus management, keyboard navigation, screen-reader labels.
3. WCAG AA contrast audit; reduced-motion support; touch target sizes.
4. Accessibility checks in E2E (axe) and manual keyboard pass.

**Commit:** `feat: full i18n, RTL and accessibility`

### Phase 6 — Quality, security, release

1. Complete unit + E2E suites; CI workflow; coverage for core logic.
2. Security audit: CSP, no innerHTML with dynamic data, no remote code, no tracking.
3. Performance audit: popup instant, new tab < 200 ms, lazy Quran loading.
4. New 16/32/48/128 icons; store descriptions in 3 languages; privacy policy; screenshot
   instructions; `CHANGELOG.md`; version 2.0.0; `npm run zip`.

**Commit:** `chore: release 2.0.0`

---

## 6. Manual checks I will ask you for after each phase

- **Content:** scholarly review of Arabic, transliteration, EN/FR meanings, counts, sources
  and grades. This is the highest-risk area and cannot be fully automated.
- **Licenses:** confirm Tanzil non-commercial use is acceptable for a free extension; confirm
  the CC0 adhan recording and Amiri OFL attribution.
- **Prayer method:** confirm the Tunisia 18°/18° preset and high-latitude rule against the
  official timetable you trust.
- **Geolocation:** confirm the default decision (no geolocation permission; city/manual
  coordinates only) or approve adding the install-time permission.
- **Store:** screenshots, descriptions, privacy policy hosting, and Chrome Web Store account.
- **Audio:** listen to the bundled adhan and confirm it is appropriate and audible.

---

## 7. Risks and mitigations

| Risk | Mitigation |
|------|------------|
| Unverified religious content | Source every item; validator; ship only verified content; `TODO-CONTENT.md` for review. |
| Quran text alteration | Tanzil checksum; validator compares every quotation to the bundled text. |
| Translation licensing | Use Tanzil's non-commercial terms; free, ad-free extension; attribution; document. |
| Adhan audio licensing | CC0 recording; `CREDITS.md`; synthesized fallback. |
| Geolocation platform limitation | Default no permission; offline city list; documented build flag. |
| Alarm drift / service-worker suspension | Absolute-time alarms; reschedule on every relevant event; tests. |
| New tab performance | CSS fallback, cached SVG, lazy data, measured budget. |
| Large Quran payload | Lazy load; parse once; no impact on popup/new tab. |
| Storage loss on uninstall | Prominent export; import validation; backup during migration. |
| Store review delays | Accurate descriptions, privacy policy, no remote code, clear permissions. |

---

## 8. Immediate next step

On approval, Phase 0 will start with `git init`, the build scaffold, the typed storage layer
and migration, and the options/popup shells. No content or prayer changes will be made until
the foundation is green (`lint`, `typecheck`, `test`, `build`).
