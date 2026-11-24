import citiesJson from "@/data/cities.json";
import type { City } from "@/types/prayer";

export const CITIES = citiesJson as City[];

const cityById = new Map(CITIES.map((city) => [city.id, city]));

export function getCity(id: string | null): City | undefined {
  if (!id) return undefined;
  return cityById.get(id);
}

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u064b-\u0652\u0670]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .toLowerCase()
    .trim();
}

function haystack(city: City): string {
  return normalize(
    [
      city.name.en,
      city.name.fr,
      city.name.ar,
      city.country.en,
      city.country.fr,
      city.country.ar,
      city.id,
    ].join(" "),
  );
}

const searchIndex = CITIES.map((city) => ({
  city,
  haystack: haystack(city),
  names: [
    normalize(city.name.en),
    normalize(city.name.fr),
    normalize(city.name.ar),
  ],
}));

export function searchCities(query: string, limit = 8): City[] {
  const needle = normalize(query);
  if (needle.length === 0) return [];
  const matches: Array<{ city: City; rank: number; index: number }> = [];
  for (const entry of searchIndex) {
    const position = entry.haystack.indexOf(needle);
    if (position < 0) continue;
    const startsWithName = entry.names.some((name) => name.startsWith(needle));
    matches.push({
      city: entry.city,
      rank: startsWithName ? 0 : position === 0 ? 1 : 2,
      index: position,
    });
  }
  matches.sort(
    (a, b) =>
      a.rank - b.rank ||
      a.index - b.index ||
      a.city.name.en.localeCompare(b.city.name.en),
  );
  return matches.slice(0, Math.max(0, limit)).map((match) => match.city);
}

export function cityLabel(city: City, locale: "en" | "fr" | "ar"): string {
  return `${city.name[locale]} · ${city.country[locale]}`;
}
