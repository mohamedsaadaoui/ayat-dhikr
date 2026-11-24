import type { PrayerName, Settings } from "@/types/settings";
import {
  addDaysToParts,
  getDateParts,
  isValidTimeZone,
  nextOccurrence,
  systemTimeZone,
} from "./dates";
import {
  showAdhkarNotification,
  showDhikrNotification,
  showPrayerNotification,
  type PrayerNotificationKind,
} from "./notifications";
import { NOTIFIABLE_PRAYERS } from "@/types/prayer";
import { computeScheduleForParts, toPrayerComputeInput } from "./prayer";

export const ALARM_PREFIX = "ayat:";
export const BADGE_TICK_ALARM = `${ALARM_PREFIX}badge-tick`;
export const DAILY_REFRESH_ALARM = `${ALARM_PREFIX}daily-refresh`;
export const TIMEZONE_CHECK_ALARM = `${ALARM_PREFIX}timezone-check`;
export const DHIKR_INTERVAL_ALARM = `${ALARM_PREFIX}dhikr-interval`;
export const ADHKAR_MORNING_ALARM = `${ALARM_PREFIX}adhkar:morning`;
export const ADHKAR_EVENING_ALARM = `${ALARM_PREFIX}adhkar:evening`;

const PRAYER_DAYS = 7;

export interface PlannedAlarm {
  name: string;
  when?: number;
  periodInMinutes?: number;
}

interface ParsedPrayerAlarm {
  kind: PrayerNotificationKind;
  prayer: PrayerName;
  at: Date;
}

function settingsTimeZone(settings: Settings): string {
  const timezone = settings.prayer.timezone;
  return timezone && isValidTimeZone(timezone) ? timezone : systemTimeZone();
}

function isPrayerName(value: string): value is PrayerName {
  return NOTIFIABLE_PRAYERS.includes(value as PrayerName);
}

export function prayerAlarmName(
  dateKey: string,
  prayer: PrayerName,
  at: Date,
): string {
  return `${ALARM_PREFIX}prayer:${dateKey}:${prayer}:${at.getTime()}`;
}

export function prePrayerAlarmName(
  dateKey: string,
  prayer: PrayerName,
  at: Date,
): string {
  return `${ALARM_PREFIX}prayer-before:${dateKey}:${prayer}:${at.getTime()}`;
}

export function parsePrayerAlarm(name: string): ParsedPrayerAlarm | null {
  const parts = name.split(":");
  if (parts.length !== 5 || parts[0] !== "ayat") return null;
  const kind =
    parts[1] === "prayer"
      ? "prayer"
      : parts[1] === "prayer-before"
        ? "before"
        : null;
  if (!kind) return null;
  const prayer = parts[3];
  const timestamp = Number(parts[4]);
  if (!isPrayerName(prayer) || !Number.isFinite(timestamp)) return null;
  return { kind, prayer, at: new Date(timestamp) };
}

export function buildReminderPlan(
  settings: Settings,
  now: Date = new Date(),
): PlannedAlarm[] {
  const plan = new Map<string, PlannedAlarm>();
  const timeZone = settingsTimeZone(settings);
  const nowMs = now.getTime();

  const add = (alarm: PlannedAlarm): void => {
    plan.set(alarm.name, alarm);
  };

  add({
    name: DAILY_REFRESH_ALARM,
    when: nextOccurrence("00:05", timeZone, now).getTime(),
  });

  if (settings.adhkar.reminders) {
    add({
      name: ADHKAR_MORNING_ALARM,
      when: nextOccurrence(settings.adhkar.morningTime, timeZone, now).getTime(),
    });
    add({
      name: ADHKAR_EVENING_ALARM,
      when: nextOccurrence(settings.adhkar.eveningTime, timeZone, now).getTime(),
    });
  }

  if (settings.reminders.enabled) {
    add({
      name: DHIKR_INTERVAL_ALARM,
      periodInMinutes: Math.max(1, settings.reminders.intervalMinutes),
    });
  }

  const input = settings.prayer.enabled
    ? toPrayerComputeInput(settings.prayer)
    : null;
  if (!input) return sortPlan(plan);

  const baseParts = getDateParts(now, input.timezone);
  for (let offset = 0; offset < PRAYER_DAYS; offset += 1) {
    const schedule = computeScheduleForParts(
      input,
      addDaysToParts(baseParts, offset),
    );
    for (const prayer of NOTIFIABLE_PRAYERS) {
      const at = schedule.times[prayer];
      if (!at) continue;
      if (settings.prayer.notifications.enabled) {
        if (at.getTime() > nowMs + 1000) {
          add({
            name: prayerAlarmName(schedule.dateKey, prayer, at),
            when: at.getTime(),
          });
        }
        const beforeMinutes = settings.prayer.notifications.beforeMinutes;
        if (beforeMinutes > 0) {
          const preAt = at.getTime() - beforeMinutes * 60_000;
          if (preAt > nowMs + 1000) {
            add({
              name: prePrayerAlarmName(schedule.dateKey, prayer, at),
              when: preAt,
            });
          }
        }
      }
    }
  }

  if (settings.prayer.badge) {
    add({ name: BADGE_TICK_ALARM, periodInMinutes: 1 });
  }
  add({ name: TIMEZONE_CHECK_ALARM, periodInMinutes: 6 * 60 });

  return sortPlan(plan);
}

function sortPlan(plan: Map<string, PlannedAlarm>): PlannedAlarm[] {
  return [...plan.values()].sort((a, b) => {
    const aTime = a.when ?? Number.MAX_SAFE_INTEGER;
    const bTime = b.when ?? Number.MAX_SAFE_INTEGER;
    return aTime - bTime;
  });
}

export async function syncAlarms(
  settings: Settings,
  now: Date = new Date(),
): Promise<void> {
  const existing = await chrome.alarms.getAll();
  await Promise.all(
    existing
      .filter((alarm) => alarm.name.startsWith(ALARM_PREFIX))
      .map((alarm) => chrome.alarms.clear(alarm.name)),
  );

  for (const alarm of buildReminderPlan(settings, now)) {
    if (alarm.when !== undefined) {
      if (alarm.when <= now.getTime()) continue;
      await chrome.alarms.create(alarm.name, { when: alarm.when });
    } else if (alarm.periodInMinutes !== undefined) {
      await chrome.alarms.create(alarm.name, {
        delayInMinutes: alarm.periodInMinutes,
        periodInMinutes: alarm.periodInMinutes,
      });
    }
  }
}

export async function handleAlarm(
  alarmName: string,
  settings: Settings,
  now: Date = new Date(),
): Promise<void> {
  if (alarmName === BADGE_TICK_ALARM) return;

  if (alarmName === DAILY_REFRESH_ALARM || alarmName === TIMEZONE_CHECK_ALARM) {
    await syncAlarms(settings, now);
    return;
  }

  if (alarmName === ADHKAR_MORNING_ALARM) {
    await showAdhkarNotification(settings, "morning");
    await syncAlarms(settings, now);
    return;
  }

  if (alarmName === ADHKAR_EVENING_ALARM) {
    await showAdhkarNotification(settings, "evening");
    await syncAlarms(settings, now);
    return;
  }

  if (alarmName === DHIKR_INTERVAL_ALARM) {
    await showDhikrNotification(settings, now);
    return;
  }

  const prayerAlarm = parsePrayerAlarm(alarmName);
  if (prayerAlarm) {
    await showPrayerNotification(
      settings,
      prayerAlarm.prayer,
      prayerAlarm.at,
      prayerAlarm.kind,
    );
  }
}
