import { refreshBadge } from "@/core/badge";
import { handleNotificationClick } from "@/core/notifications";
import { handleAlarm, syncAlarms } from "@/core/reminders";
import {
  ensureMigrated,
  getState,
  PROGRESS_KEY,
  SETTINGS_KEY,
} from "@/core/storage";

async function refreshSchedule(): Promise<void> {
  const { settings } = await getState();
  await syncAlarms(settings);
}

async function initialize(): Promise<void> {
  try {
    await ensureMigrated();
    await refreshSchedule();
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

chrome.alarms.onAlarm.addListener((alarm) => {
  void (async () => {
    try {
      const { settings } = await getState();
      await handleAlarm(alarm.name, settings);
      await refreshBadge();
    } catch (error) {
      console.error("Failed to handle alarm", error);
    }
  })();
});

chrome.notifications.onClicked.addListener((notificationId) => {
  void handleNotificationClick(notificationId);
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local") return;
  if (SETTINGS_KEY in changes) {
    void (async () => {
      try {
        await refreshSchedule();
        await refreshBadge();
      } catch (error) {
        console.error("Failed to resync alarms", error);
      }
    })();
  } else if (PROGRESS_KEY in changes) {
    void refreshBadge();
  }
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
