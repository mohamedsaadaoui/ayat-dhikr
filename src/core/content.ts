import adhkarJson from "@/data/adhkar.json";
import dhikrJson from "@/data/dhikr.json";
import versesJson from "@/data/verses.json";
import type {
  AdhkarData,
  AdhkarItem,
  AdhkarSet,
  AdhkarSetId,
  DhikrData,
  DhikrItem,
  Verse,
} from "@/types/content";
import { localDayKey } from "./dates";

const verses = versesJson as Verse[];
const dhikr = dhikrJson as DhikrData;
const adhkar = adhkarJson as AdhkarData;

if (verses.length === 0) throw new Error("No verses available");
if (dhikr.items.length === 0) throw new Error("No dhikr available");
if (adhkar.morning.items.length === 0 || adhkar.evening.items.length === 0) {
  throw new Error("No adhkar available");
}

export function hashString(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash;
}

export function getVerseOfDay(dateKey: string = localDayKey(), offset = 0): Verse {
  const base = hashString(dateKey);
  const index = (base + Math.max(0, Math.floor(offset))) % verses.length;
  return verses[index] ?? verses[0]!;
}

export function getRandomVerse(excludeId?: string): Verse {
  if (verses.length === 1) return verses[0]!;
  let candidate = verses[Math.floor(Math.random() * verses.length)] ?? verses[0]!;
  if (excludeId && candidate.id === excludeId) {
    const currentIndex = verses.findIndex((verse) => verse.id === candidate.id);
    candidate = verses[(currentIndex + 1) % verses.length] ?? candidate;
  }
  return candidate;
}

export function getVerseById(id: string): Verse | undefined {
  return verses.find((verse) => verse.id === id);
}

export function getDhikrItems(): readonly DhikrItem[] {
  return dhikr.items;
}

export function getDhikrById(id: string): DhikrItem | undefined {
  return dhikr.items.find((item) => item.id === id);
}

export function getDhikrIndex(id: string): number {
  const index = dhikr.items.findIndex((item) => item.id === id);
  return index < 0 ? 0 : index;
}

export function getAdhkarSet(set: AdhkarSetId): AdhkarSet {
  return adhkar[set];
}

export function getAdhkarItem(set: AdhkarSetId, id: string): AdhkarItem | undefined {
  return adhkar[set].items.find((item) => item.id === id);
}

export function getAdhkarTotals(set: AdhkarSetId): { items: number; repetitions: number } {
  return adhkar[set].items.reduce(
    (totals, item) => ({
      items: totals.items + 1,
      repetitions: totals.repetitions + item.count,
    }),
    { items: 0, repetitions: 0 },
  );
}
