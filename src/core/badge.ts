import type { Progress } from "@/types/progress";
import type { Settings } from "@/types/settings";
import { badgeCountdown, localDayKey } from "./dates";
import { getNextPrayer, toPrayerComputeInput } from "./prayer";
import { getState } from "./storage";
import { dailyTotal } from "./tasbih";

export const TASBIH_BADGE_COLOR = "#0f766e";
export const PRAYER_BADGE_COLOR = "#b45309";

export interface BadgeState {
  text: string;
  color: string;
}

export function computeBadge(
  settings: Settings,
  progress: Progress,
  now: Date = new Date(),
): BadgeState {
  if (settings.prayer.enabled && settings.prayer.badge) {
    const input = toPrayerComputeInput(settings.prayer);
    if (input) {
      const next = getNextPrayer(input, now);
      if (next) {
        return {
          text: badgeCountdown(next.at.getTime() - now.getTime()),
          color: PRAYER_BADGE_COLOR,
        };
      }
    }
  }

  const total = dailyTotal(progress, localDayKey(now));
  return {
    text: total > 0 ? (total > 999 ? "999+" : String(total)) : "",
    color: TASBIH_BADGE_COLOR,
  };
}

export async function refreshBadge(now: Date = new Date()): Promise<void> {
  try {
    const state = await getState();
    const badge = computeBadge(state.settings, state.progress, now);
    await chrome.action.setBadgeBackgroundColor({ color: badge.color });
    await chrome.action.setBadgeText({ text: badge.text });
  } catch (error) {
    console.error("Failed to refresh badge", error);
  }
}
