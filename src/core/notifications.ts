import dhikrData from "@/data/dhikr.json";
import type { DhikrData } from "@/types/content";
import type { PrayerName, Settings } from "@/types/settings";
import { formatTime, isQuietHours, systemTimeZone } from "./dates";
import { initI18n, intlLocale, t } from "./i18n";
import { PRAYER_LABEL_KEYS } from "./prayer";

const dhikr = dhikrData as DhikrData;

export const NOTIFICATION_PREFIX = "ayat:";
export const CHIME_MESSAGE = "ayat:play-chime";

export type PrayerNotificationKind = "prayer" | "before";

function iconUrl(): string {
  return chrome.runtime.getURL("icons/icon128.png");
}

function settingsTimeZone(settings: Settings): string {
  return settings.prayer.timezone || systemTimeZone();
}

export async function hasNotificationsPermission(): Promise<boolean> {
  try {
    return await chrome.permissions.contains({ permissions: ["notifications"] });
  } catch {
    return false;
  }
}

export async function requestNotificationsPermission(): Promise<boolean> {
  try {
    return await chrome.permissions.request({ permissions: ["notifications"] });
  } catch {
    return false;
  }
}

export async function hasAudioPermission(): Promise<boolean> {
  try {
    return await chrome.permissions.contains({ permissions: ["offscreen"] });
  } catch {
    return false;
  }
}

export async function requestAudioPermission(): Promise<boolean> {
  try {
    return await chrome.permissions.request({ permissions: ["offscreen"] });
  } catch {
    return false;
  }
}

export async function playAdhanChime(volume: number): Promise<boolean> {
  if (!(await hasAudioPermission())) return false;
  try {
    const hasDocument =
      typeof chrome.offscreen?.hasDocument === "function"
        ? await chrome.offscreen.hasDocument()
        : false;
    if (!hasDocument) {
      await chrome.offscreen.createDocument({
        url: chrome.runtime.getURL("offscreen.html"),
        reasons: [chrome.offscreen.Reason.AUDIO_PLAYBACK],
        justification: "Play the prayer chime when a prayer time arrives.",
      });
    }
    await chrome.runtime.sendMessage({ type: CHIME_MESSAGE, volume });
    return true;
  } catch (error) {
    console.error("Unable to play the prayer chime", error);
    return false;
  }
}

export async function showPrayerNotification(
  settings: Settings,
  prayer: PrayerName,
  at: Date,
  kind: PrayerNotificationKind = "prayer",
): Promise<void> {
  if (!(await hasNotificationsPermission())) return;
  initI18n(settings.locale);
  const label = t(PRAYER_LABEL_KEYS[prayer]);
  const time = formatTime(at, intlLocale(), settingsTimeZone(settings));
  const isBefore = kind === "before";
  const willChime =
    !isBefore &&
    settings.prayer.notifications.adhan &&
    (await hasAudioPermission());
  const id = `${NOTIFICATION_PREFIX}${isBefore ? "prayer-before" : "prayer"}:${prayer}:${at.getTime()}`;
  const title = isBefore
    ? t("notify.prePrayerTitle", {
        name: label,
        minutes: settings.prayer.notifications.beforeMinutes,
      })
    : t("notify.prayerTitle", { name: label, time });
  const message = isBefore
    ? t("notify.prePrayerBody", { name: label })
    : t("notify.prayerBody", { name: label });

  try {
    await chrome.notifications.create(id, {
      type: "basic",
      iconUrl: iconUrl(),
      title,
      message,
      priority: 2,
      silent: isBefore
        ? settings.prayer.notifications.silentPre
        : willChime,
    });
  } catch (error) {
    console.error("Unable to show the prayer notification", error);
    return;
  }

  if (!isBefore && settings.prayer.notifications.adhan) {
    await playAdhanChime(settings.prayer.notifications.volume / 100);
  }
}

export async function showAdhkarNotification(
  settings: Settings,
  set: "morning" | "evening",
): Promise<void> {
  if (!(await hasNotificationsPermission())) return;
  initI18n(settings.locale);
  const title =
    set === "morning" ? t("notify.morningTitle") : t("notify.eveningTitle");
  const message =
    set === "morning" ? t("notify.morningBody") : t("notify.eveningBody");
  try {
    await chrome.notifications.create(
      `${NOTIFICATION_PREFIX}adhkar:${set}`,
      {
        type: "basic",
        iconUrl: iconUrl(),
        title,
        message,
        priority: 1,
      },
    );
  } catch (error) {
    console.error("Unable to show the adhkar notification", error);
  }
}

export async function showDhikrNotification(
  settings: Settings,
  now: Date = new Date(),
): Promise<void> {
  if (!(await hasNotificationsPermission())) return;
  if (
    settings.quietHours.enabled &&
    isQuietHours(
      now,
      settings.quietHours.start,
      settings.quietHours.end,
      settingsTimeZone(settings),
    )
  ) {
    return;
  }
  initI18n(settings.locale);
  const items = dhikr.items;
  const item = items[Math.floor(Math.random() * items.length)] ?? items[0];
  if (!item) return;
  try {
    await chrome.notifications.create(
      `${NOTIFICATION_PREFIX}dhikr:${now.getTime()}`,
      {
        type: "basic",
        iconUrl: iconUrl(),
        title: t("notify.reminderTitle"),
        message: t("notify.reminderBody", {
          arabic: item.arabic,
          transliteration: item.transliteration,
        }),
        priority: 1,
      },
    );
  } catch (error) {
    console.error("Unable to show the dhikr notification", error);
  }
}

export function notificationTarget(id: string): string | null {
  if (id.startsWith(`${NOTIFICATION_PREFIX}adhkar`)) return "popup.html#adhkar";
  if (id.startsWith(`${NOTIFICATION_PREFIX}prayer`)) return "popup.html#home";
  if (id.startsWith(`${NOTIFICATION_PREFIX}dhikr`)) return "popup.html#home";
  return null;
}

export async function handleNotificationClick(id: string): Promise<void> {
  const target = notificationTarget(id);
  if (!target) return;
  try {
    await chrome.notifications.clear(id);
    await chrome.tabs.create({ url: chrome.runtime.getURL(target) });
  } catch (error) {
    console.error("Unable to open the notification target", error);
  }
}
