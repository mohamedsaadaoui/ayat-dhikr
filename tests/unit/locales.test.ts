import { describe, expect, it } from "vitest";
import ar from "@/locales/ar.json";
import en from "@/locales/en.json";
import fr from "@/locales/fr.json";

function keysOf(value: Record<string, string>): string[] {
  return Object.keys(value).sort();
}

describe("locale dictionaries", () => {
  it("have exactly the same keys", () => {
    const base = keysOf(en);
    expect(keysOf(fr)).toEqual(base);
    expect(keysOf(ar)).toEqual(base);
  });

  it("have no empty values", () => {
    for (const dictionary of [en, fr, ar]) {
      for (const [key, value] of Object.entries(dictionary)) {
        expect(value.trim(), key).not.toBe("");
      }
    }
  });

  it("keep interpolation placeholders aligned", () => {
    for (const key of Object.keys(en)) {
      const placeholders = (value: string): string[] =>
        [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]!).sort();
      const expected = placeholders(en[key as keyof typeof en]);
      expect(placeholders(fr[key as keyof typeof fr]), key).toEqual(expected);
      expect(placeholders(ar[key as keyof typeof ar]), key).toEqual(expected);
    }
  });
});
