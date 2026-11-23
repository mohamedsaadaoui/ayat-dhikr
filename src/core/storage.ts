import type { DeepPartial, Settings } from "@/types/settings";
import type { Progress } from "@/types/progress";
import { migrateLegacy } from "./migration";
import { pruneProgress, sanitizeProgress } from "./progress";
import { deepMerge, isRecord, mergeSettings, sanitizeSettings } from "./settings";

export const SETTINGS_KEY = "settings";
export const PROGRESS_KEY = "progress";

export interface AppState {
  settings: Settings;
  progress: Progress;
}

let migrationPromise: Promise<void> | null = null;
let progressQueue: Promise<unknown> = Promise.resolve();

function enqueueProgress<T>(task: () => Promise<T>): Promise<T> {
  const run = progressQueue.then(task, task);
  progressQueue = run.catch(() => undefined);
  return run;
}

function getLocal(keys: string[] | null): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(keys, (items) => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }
      resolve(items as Record<string, unknown>);
    });
  });
}

function setLocal(items: Record<string, unknown>): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set(items, () => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message));
      else resolve();
    });
  });
}

function removeLocal(keys: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.remove(keys, () => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message));
      else resolve();
    });
  });
}

function isVersion2(value: unknown): boolean {
  return isRecord(value) && value.schemaVersion === 2;
}

async function migrateIfNeeded(): Promise<void> {
  const all = await getLocal(null);
  const settingsRaw = all[SETTINGS_KEY];
  const progressRaw = all[PROGRESS_KEY];

  if (isVersion2(settingsRaw) && isVersion2(progressRaw)) return;

  const migrated = migrateLegacy(all);
  const settings = isVersion2(settingsRaw)
    ? sanitizeSettings(settingsRaw)
    : migrated.settings;
  const progress = isVersion2(progressRaw)
    ? sanitizeProgress(progressRaw)
    : migrated.progress;

  await setLocal({
    [SETTINGS_KEY]: settings,
    [PROGRESS_KEY]: progress,
  });
  if (migrated.legacyKeys.length > 0) {
    await removeLocal([...migrated.legacyKeys]);
  }
}

export function ensureMigrated(): Promise<void> {
  if (!migrationPromise) {
    migrationPromise = migrateIfNeeded().catch((error: unknown) => {
      migrationPromise = null;
      throw error;
    });
  }
  return migrationPromise;
}

export async function getState(): Promise<AppState> {
  await ensureMigrated();
  const all = await getLocal([SETTINGS_KEY, PROGRESS_KEY]);
  return {
    settings: sanitizeSettings(all[SETTINGS_KEY]),
    progress: sanitizeProgress(all[PROGRESS_KEY]),
  };
}

export async function getSettings(): Promise<Settings> {
  return (await getState()).settings;
}

export async function getProgress(): Promise<Progress> {
  return (await getState()).progress;
}

export async function saveSettings(patch: DeepPartial<Settings>): Promise<Settings> {
  const current = await getSettings();
  const next = mergeSettings(current, patch);
  await setLocal({ [SETTINGS_KEY]: next });
  return next;
}

export function saveProgress(patch: DeepPartial<Progress>): Promise<Progress> {
  return enqueueProgress(async () => {
    const current = await getProgress();
    const next = pruneProgress(sanitizeProgress(deepMerge(current, patch)));
    await setLocal({ [PROGRESS_KEY]: next });
    return next;
  });
}

export function updateProgress(
  mutator: (current: Progress) => Progress,
): Promise<Progress> {
  return enqueueProgress(async () => {
    const current = await getProgress();
    const next = pruneProgress(sanitizeProgress(mutator(current)));
    await setLocal({ [PROGRESS_KEY]: next });
    return next;
  });
}

export function subscribe(listener: (state: AppState) => void): () => void {
  const handler = (
    changes: Record<string, chrome.storage.StorageChange>,
    areaName: string,
  ): void => {
    if (areaName !== "local") return;
    if (!(SETTINGS_KEY in changes) && !(PROGRESS_KEY in changes)) return;
    void getState()
      .then(listener)
      .catch((error: unknown) => console.error("Failed to read storage", error));
  };
  chrome.storage.onChanged.addListener(handler);
  return () => chrome.storage.onChanged.removeListener(handler);
}
