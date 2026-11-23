import { dailyTotal } from "@/core/tasbih";
import { ensureMigrated, getProgress, PROGRESS_KEY } from "@/core/storage";

const BADGE_COLOR = "#0f766e";

async function refreshBadge(): Promise<void> {
  try {
    const progress = await getProgress();
    const total = dailyTotal(progress);
    await chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOR });
    await chrome.action.setBadgeText({
      text: total > 0 ? (total > 999 ? "999+" : String(total)) : "",
    });
  } catch (error) {
    console.error("Failed to refresh badge", error);
  }
}

async function initialize(): Promise<void> {
  try {
    await ensureMigrated();
    await refreshBadge();
  } catch (error) {
    console.error("Failed to initialize background", error);
  }
}

chrome.runtime.onInstalled.addListener(() => {
  void initialize();
});

chrome.runtime.onStartup.addListener(() => {
  void initialize();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local") return;
  if (PROGRESS_KEY in changes) void refreshBadge();
});

chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
  if (
    typeof message === "object" &&
    message !== null &&
    "type" in message &&
    (message as { type?: unknown }).type === "refresh-badge"
  ) {
    void refreshBadge().then(() => sendResponse({ ok: true }));
    return true;
  }
  return false;
});

void initialize();
