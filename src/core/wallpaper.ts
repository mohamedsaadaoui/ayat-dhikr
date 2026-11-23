import type { MessageKey } from "./i18n";
import type { ThemeMode } from "@/types/settings";

export const WALLPAPERS = ["auto", "dawn", "day", "dusk", "night", "emerald"] as const;
export type Wallpaper = (typeof WALLPAPERS)[number];
export type ResolvedWallpaper = Exclude<Wallpaper, "auto">;

export const WALLPAPER_LABELS: Record<Wallpaper, MessageKey> = {
  auto: "theme.auto",
  dawn: "theme.dawn",
  day: "theme.day",
  dusk: "theme.dusk",
  night: "theme.night",
  emerald: "theme.emerald",
};

export function isWallpaper(value: unknown): value is Wallpaper {
  return typeof value === "string" && (WALLPAPERS as readonly string[]).includes(value);
}

export function resolveWallpaper(
  choice: string,
  date: Date = new Date(),
): ResolvedWallpaper {
  if (choice !== "auto" && isWallpaper(choice)) return choice as ResolvedWallpaper;
  const hour = date.getHours();
  if (hour >= 5 && hour < 8) return "dawn";
  if (hour >= 8 && hour < 17) return "day";
  if (hour >= 17 && hour < 20) return "dusk";
  return "night";
}

export function applyWallpaper(
  choice: string,
  date: Date = new Date(),
): ResolvedWallpaper {
  const resolved = resolveWallpaper(choice, date);
  if (typeof document !== "undefined") {
    document.documentElement.dataset.wallpaper = resolved;
  }
  return resolved;
}

export function applyColorMode(
  mode: ThemeMode,
  prefersDark: boolean = typeof window !== "undefined" &&
    typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-color-scheme: dark)").matches
    : false,
): "light" | "dark" {
  const dark = mode === "dark" || (mode === "auto" && prefersDark);
  if (typeof document !== "undefined") {
    document.documentElement.dataset.mode = dark ? "dark" : "light";
  }
  return dark ? "dark" : "light";
}

export function watchColorMode(
  mode: ThemeMode,
  onChange: (resolved: "light" | "dark") => void,
): () => void {
  onChange(applyColorMode(mode));
  if (
    mode !== "auto" ||
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return () => undefined;
  }
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const listener = (): void => onChange(applyColorMode(mode, media.matches));
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

export function watchWallpaper(
  choice: string,
  onChange: (resolved: ResolvedWallpaper) => void,
  intervalMs = 60_000,
): () => void {
  onChange(applyWallpaper(choice));
  if (choice !== "auto") return () => undefined;
  const timer = setInterval(() => onChange(applyWallpaper(choice)), intervalMs);
  return () => clearInterval(timer);
}
