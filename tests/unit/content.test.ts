import { describe, expect, it } from "vitest";
import {
  getAdhkarItem,
  getAdhkarSet,
  getAdhkarTotals,
  getDhikrById,
  getDhikrIndex,
  getDhikrItems,
  getRandomVerse,
  getVerseById,
  getVerseOfDay,
  hashString,
} from "@/core/content";

describe("content", () => {
  it("selects a stable verse of the day", () => {
    const first = getVerseOfDay("2026-01-02");
    const second = getVerseOfDay("2026-01-02");
    const next = getVerseOfDay("2026-01-02", 1);
    expect(first.id).toBe(second.id);
    expect(next.id).not.toBe(first.id);
    expect(getVerseById(first.id)?.id).toBe(first.id);
  });

  it("hashes deterministically", () => {
    expect(hashString("abc")).toBe(hashString("abc"));
    expect(hashString("abc")).not.toBe(hashString("abd"));
  });

  it("returns a different random verse when excluding one", () => {
    const first = getRandomVerse();
    const second = getRandomVerse(first.id);
    expect(second.id).not.toBe(first.id);
  });

  it("exposes dhikr and adhkar content", () => {
    const items = getDhikrItems();
    expect(items.length).toBeGreaterThan(0);
    const first = items[0]!;
    expect(getDhikrById(first.id)?.id).toBe(first.id);
    expect(getDhikrIndex(first.id)).toBe(0);
    expect(getDhikrIndex("missing")).toBe(0);

    const morning = getAdhkarSet("morning");
    expect(morning.items.length).toBeGreaterThan(0);
    expect(getAdhkarItem("morning", morning.items[0]!.id)?.id).toBe(
      morning.items[0]!.id,
    );
    const totals = getAdhkarTotals("morning");
    expect(totals.items).toBe(morning.items.length);
    expect(totals.repetitions).toBeGreaterThan(0);
  });
});
