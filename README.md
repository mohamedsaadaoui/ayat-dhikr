# Ayat & Dhikr

> A calm, fully offline Islamic companion for your new tab — Quran verses, morning and evening adhkar, a tasbih counter, and prayer times in English, French and Arabic.

![Manifest V3](https://img.shields.io/badge/manifest-v3-0f766e)
![Offline first](https://img.shields.io/badge/offline-first-0f766e)
![Languages](https://img.shields.io/badge/languages-EN%20%C2%B7%20FR%20%C2%B7%20AR-0f766e)
![Chrome](https://img.shields.io/badge/Chrome-116%2B-0f766e)

Ayat & Dhikr replaces the browser new tab with a quiet daily companion: a verse of the day, the next prayer with a live countdown, your adhkar progress, and your tasbih total. Everything runs locally — no accounts, no ads, no tracking, and no network calls.

## Screenshots

<p align="center">
  <img src="docs/screenshots/newtab-light.png" width="49%" alt="New tab — light theme">
  <img src="docs/screenshots/newtab-dark.png" width="49%" alt="New tab — dark theme">
</p>

<p align="center">
  <img src="docs/screenshots/popup-home.png" width="220" alt="Popup — home, prayer and verse of the day">
  &nbsp;&nbsp;
  <img src="docs/screenshots/popup-adhkar.png" width="220" alt="Popup — morning adhkar with progress">
</p>

<p align="center">
  <img src="docs/screenshots/options.png" width="720" alt="Settings page">
</p>

## Features

### New tab

- Verse of the day, in Arabic with an English/French translation and reference.
- Next prayer with a live countdown and today's six prayer times.
- Adhkar progress and tasbih total for the day.
- Hijri and Gregorian dates, with a configurable Hijri offset.
- Five wallpapers (dawn, day, dusk, night, emerald), automatic by time of day.
- Light, dark and follow-system themes.

### Prayer times

- Accurate offline calculations powered by [`adhan`](https://github.com/batoulapps/adhan-js).
- City picker or manual coordinates with time zone.
- 12 calculation methods, Shafi/Hanafi Asr, and high-latitude rules.
- Per-prayer minute adjustments and a live preview.
- Optional notifications, pre-prayer reminders, adhan chime and volume.
- Countdown badge on the toolbar icon, optional new-tab widget.

### Adhkar

- Morning and evening sets with per-item counters.
- Daily completion progress and a one-tap "Start over".
- Morning and evening reminder times.

### Tasbih

- Multiple dhikr presets with a circular tap counter.
- Targets (33, 99, 100 or no limit) and custom dhikr.
- Undo, reset, daily totals, click sound and vibration.

### Settings & privacy

- Language: automatic, English, Français, العربية (with RTL support).
- Theme, wallpaper, Hijri offset, and new-tab widget toggles.
- Verse selection (daily or random), reminders and quiet hours.
- 100% offline: all data lives in `chrome.storage.local` on the device.

## Languages

| Language | Interface | Quran translation |
| -------- | --------- | ----------------- |
| English  | ✅        | ✅                |
| Français | ✅        | ✅                |
| العربية  | ✅ (RTL)  | —                 |

## Install (unpacked)

Build the extension, then load it as an unpacked extension:

```bash
npm install
npm run build
```

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select the generated `dist/` folder.
4. Open a new tab to see Ayat & Dhikr.

> The unpacked build also works in Microsoft Edge (`edge://extensions`). Branded Chrome builds ignore the `--load-extension` command-line flag, so load it through the extensions page.

## Development

```bash
npm install
npm run dev        # rebuild dist/ on every change
npm test           # run the Vitest suite
npm run lint       # ESLint
npm run typecheck  # TypeScript, no emit
npm run build      # validate content + typecheck + production build
npm run check      # lint + typecheck + tests + build
```

While `npm run dev` is running, reload the extension from `chrome://extensions` after each rebuild.

## Tech stack

- **Manifest V3** extension: service worker, offscreen document, new tab override, popup and options pages.
- **TypeScript** + **Vite** (vanilla DOM, no UI framework).
- **[adhan](https://github.com/batoulapps/adhan-js)** for prayer time calculations.
- **Vitest** for tests, **ESLint** + **Prettier** for code quality.
- Fully client-side, with data bundled at build time.

## Project structure

```
src/
  background/   service worker: alarms, notifications, badge
  core/         storage, settings, prayer, adhkar, tasbih, dates, i18n, wallpaper
  data/         verses, adhkar, dhikr presets and cities
  locales/      English, French and Arabic strings
  pages/        new tab, popup, options and offscreen entry points
  styles/       base and per-page styles
  ui/           shared UI primitives and icons
public/         manifest.json, icons and _locales
scripts/        content validation
tests/          unit tests
docs/           screenshots used in this README
```

## Privacy

Ayat & Dhikr is offline by design. The extension requests only `storage` and `alarms`, plus optional `notifications` and `offscreen` permissions when you enable reminders or the adhan. Your settings and progress never leave your device.

## Roadmap

See [`PLAN.md`](PLAN.md) for the product and engineering plan behind v2.0.0.

## Acknowledgements

- Prayer time calculations by [adhan-js](https://github.com/batoulapps/adhan-js).
- Built for Arabic, French and English speakers, with a focus on Tunisia and the Maghreb.
