import { beforeEach, describe, expect, it, vi } from "vitest";
import { increment } from "@/core/tasbih";

interface Change {
  oldValue?: unknown;
  newValue?: unknown;
}

type Listener = (changes: Record<string, Change>, areaName: string) => void;

function installChrome(initial: Record<string, unknown> = {}) {
  const data: Record<string, unknown> = { ...initial };
  const listeners = new Set<Listener>();

  const emit = (changes: Record<string, Change>): void => {
    for (const listener of listeners) listener(changes, "local");
  };

  const local = {
    get(
      keys: string[] | null,
      callback: (items: Record<string, unknown>) => void,
    ): void {
      const result: Record<string, unknown> = {};
      if (keys === null) {
        Object.assign(result, data);
      } else {
        for (const key of keys) {
          if (key in data) result[key] = data[key];
        }
      }
      queueMicrotask(() => callback(result));
    },
    set(items: Record<string, unknown>, callback?: () => void): void {
      const changes: Record<string, Change> = {};
      for (const [key, value] of Object.entries(items)) {
        changes[key] = { oldValue: data[key], newValue: value };
        data[key] = value;
      }
      queueMicrotask(() => {
        callback?.();
        emit(changes);
      });
    },
    remove(keys: string[], callback?: () => void): void {
      const changes: Record<string, Change> = {};
      for (const key of keys) {
        if (!(key in data)) continue;
        changes[key] = { oldValue: data[key], newValue: undefined };
        delete data[key];
      }
      queueMicrotask(() => {
        callback?.();
        emit(changes);
      });
    },
  };

  const onChanged = {
    addListener(listener: Listener): void {
      listeners.add(listener);
    },
    removeListener(listener: Listener): void {
      listeners.delete(listener);
    },
  };

  (globalThis as { chrome?: unknown }).chrome = {
    storage: { local, onChanged },
    runtime: { lastError: undefined },
  };

  return { data, listeners };
}

async function loadStorage() {
  return import("@/core/storage");
}

describe("storage", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("migrates legacy keys and removes them", async () => {
    const { data } = installChrome({
      dhikrIndex: 2,
      count: 5,
      target: 33,
      day: "2026-01-02",
      todayTotal: 7,
      wallTheme: "night",
    });
    const storage = await loadStorage();
    const state = await storage.getState();

    expect(state.settings.theme.wallpaper).toBe("night");
    expect(state.progress.tasbih.current.allahuakbar).toBe(5);
    expect(state.progress.tasbih.daily["2026-01-02"]).toBe(7);
    expect(data.dhikrIndex).toBeUndefined();
    expect(data.settings).toBeDefined();
    expect(data.progress).toBeDefined();
  });

  it("saves settings and progress", async () => {
    const { data } = installChrome();
    const storage = await loadStorage();
    await storage.ensureMigrated();

    const settings = await storage.saveSettings({ theme: { mode: "dark" } });
    expect(settings.theme.mode).toBe("dark");
    expect((data.settings as { theme: { mode: string } }).theme.mode).toBe("dark");

    const progress = await storage.updateProgress((current) =>
      increment(current, "subhanallah", 0, "2026-01-02").progress,
    );
    expect(progress.tasbih.current.subhanallah).toBe(1);
    expect(
      (data.progress as { tasbih: { current: Record<string, number> } }).tasbih
        .current.subhanallah,
    ).toBe(1);
  });

  it("serializes concurrent progress updates", async () => {
    installChrome();
    const storage = await loadStorage();
    await storage.ensureMigrated();

    await Promise.all(
      Array.from({ length: 10 }, () =>
        storage.updateProgress((current) =>
          increment(current, "subhanallah", 0, "2026-01-02").progress,
        ),
      ),
    );

    const state = await storage.getState();
    expect(state.progress.tasbih.current.subhanallah).toBe(10);
    expect(state.progress.tasbih.daily["2026-01-02"]).toBe(10);
  });

  it("notifies subscribers and unsubscribes", async () => {
    installChrome();
    const storage = await loadStorage();
    await storage.ensureMigrated();

    const seen: number[] = [];
    const unsubscribe = storage.subscribe((state) => {
      seen.push(state.progress.tasbih.current.subhanallah ?? 0);
    });

    await storage.updateProgress((current) =>
      increment(current, "subhanallah", 0, "2026-01-02").progress,
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(seen.at(-1)).toBe(1);

    unsubscribe();
    await storage.updateProgress((current) =>
      increment(current, "subhanallah", 0, "2026-01-02").progress,
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(seen.at(-1)).toBe(1);
  });
});
