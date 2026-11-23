import { describe, expect, it } from "vitest";
import {
  isWallpaper,
  resolveWallpaper,
  WALLPAPER_LABELS,
  WALLPAPERS,
} from "@/core/wallpaper";

describe("wallpaper", () => {
  it("resolves automatic wallpaper by local hour", () => {
    expect(resolveWallpaper("auto", new Date(2026, 0, 1, 6))).toBe("dawn");
    expect(resolveWallpaper("auto", new Date(2026, 0, 1, 10))).toBe("day");
    expect(resolveWallpaper("auto", new Date(2026, 0, 1, 18))).toBe("dusk");
    expect(resolveWallpaper("auto", new Date(2026, 0, 1, 23))).toBe("night");
  });

  it("keeps explicit wallpapers", () => {
    expect(resolveWallpaper("emerald", new Date(2026, 0, 1, 23))).toBe("emerald");
    expect(resolveWallpaper("nope", new Date(2026, 0, 1, 23))).toBe("night");
    expect(isWallpaper("dawn")).toBe(true);
    expect(isWallpaper("nope")).toBe(false);
  });

  it("has labels for every wallpaper", () => {
    for (const wallpaper of WALLPAPERS) {
      expect(WALLPAPER_LABELS[wallpaper]).toBeTruthy();
    }
  });
});
