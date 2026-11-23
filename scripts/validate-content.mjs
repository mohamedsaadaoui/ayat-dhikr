import { readFile } from "node:fs/promises";

const errors = [];
const warnings = [];

async function readJson(relativePath) {
  const url = new URL(relativePath, import.meta.url);
  const text = await readFile(url, "utf8");
  try {
    return JSON.parse(text);
  } catch (error) {
    errors.push(`${relativePath}: invalid JSON (${error.message})`);
    return null;
  }
}

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireString(value, label, { allowEmpty = false, warning = false } = {}) {
  if (typeof value !== "string" || (!allowEmpty && value.trim() === "")) {
    const target = warning ? warnings : errors;
    target.push(`${label}: expected a non-empty string`);
    return false;
  }
  return true;
}

function requireNumber(value, label, { min = 0, integer = false } = {}) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    errors.push(`${label}: expected a finite number`);
    return false;
  }
  if (integer && !Number.isInteger(value)) {
    errors.push(`${label}: expected an integer`);
    return false;
  }
  if (value < min) {
    errors.push(`${label}: expected a value >= ${min}`);
    return false;
  }
  return true;
}

function checkTranslations(value, label, { warning = false } = {}) {
  if (!isRecord(value)) {
    errors.push(`${label}: missing translations object`);
    return;
  }
  requireString(value.en, `${label}.en`, { warning });
  requireString(value.fr, `${label}.fr`, { warning: true });
}

function checkUniqueIds(items, label) {
  const seen = new Set();
  for (const [index, item] of items.entries()) {
    if (!isRecord(item)) {
      errors.push(`${label}[${index}]: expected an object`);
      continue;
    }
    const id = item.id;
    if (!requireString(id, `${label}[${index}].id`)) continue;
    if (seen.has(id)) errors.push(`${label}[${index}].id: duplicate "${id}"`);
    seen.add(id);
  }
}

const verses = await readJson("../src/data/verses.json");
if (Array.isArray(verses)) {
  if (verses.length === 0) errors.push("verses: expected at least one verse");
  checkUniqueIds(verses, "verses");
  verses.forEach((verse, index) => {
    const label = `verses[${index}]`;
    if (!isRecord(verse)) {
      errors.push(`${label}: expected an object`);
      return;
    }
    if (verse.surah !== null && !requireNumber(verse.surah, `${label}.surah`, { min: 1, integer: true })) {
      // already reported
    }
    if (verse.ayah !== null && !requireNumber(verse.ayah, `${label}.ayah`, { min: 1, integer: true })) {
      // already reported
    }
    requireString(verse.arabic, `${label}.arabic`);
    requireString(verse.reference, `${label}.reference`);
    checkTranslations(verse.translations, `${label}.translations`);
  });
} else if (verses !== null) {
  errors.push("verses: expected an array");
}

const dhikr = await readJson("../src/data/dhikr.json");
if (isRecord(dhikr) && Array.isArray(dhikr.items)) {
  if (dhikr.items.length === 0) errors.push("dhikr.items: expected at least one item");
  checkUniqueIds(dhikr.items, "dhikr.items");
  dhikr.items.forEach((item, index) => {
    const label = `dhikr.items[${index}]`;
    if (!isRecord(item)) {
      errors.push(`${label}: expected an object`);
      return;
    }
    requireString(item.arabic, `${label}.arabic`);
    requireString(item.transliteration, `${label}.transliteration`, { warning: true });
    requireNumber(item.defaultTarget, `${label}.defaultTarget`, { min: 1, integer: true });
    checkTranslations(item.translations, `${label}.translations`, { warning: true });
  });
} else if (dhikr !== null) {
  errors.push("dhikr: expected an object with an items array");
}

const adhkar = await readJson("../src/data/adhkar.json");
if (isRecord(adhkar)) {
  for (const setId of ["morning", "evening"]) {
    const set = adhkar[setId];
    const label = `adhkar.${setId}`;
    if (!isRecord(set)) {
      errors.push(`${label}: expected an object`);
      continue;
    }
    requireString(set.id, `${label}.id`);
    if (isRecord(set.title)) {
      for (const locale of ["ar", "en", "fr"]) {
        requireString(set.title[locale], `${label}.title.${locale}`, {
          warning: locale === "fr",
        });
      }
    } else {
      errors.push(`${label}.title: expected an object`);
    }
    if (!Array.isArray(set.items) || set.items.length === 0) {
      errors.push(`${label}.items: expected a non-empty array`);
      continue;
    }
    checkUniqueIds(set.items, `${label}.items`);
    const legacyIndexes = new Set();
    set.items.forEach((item, index) => {
      const itemLabel = `${label}.items[${index}]`;
      if (!isRecord(item)) {
        errors.push(`${itemLabel}: expected an object`);
        return;
      }
      requireNumber(item.legacyIndex, `${itemLabel}.legacyIndex`, {
        min: 0,
        integer: true,
      });
      if (legacyIndexes.has(item.legacyIndex)) {
        errors.push(`${itemLabel}.legacyIndex: duplicate "${item.legacyIndex}"`);
      }
      legacyIndexes.add(item.legacyIndex);
      requireString(item.arabic, `${itemLabel}.arabic`);
      requireString(item.transliteration, `${itemLabel}.transliteration`, {
        warning: true,
      });
      requireNumber(item.count, `${itemLabel}.count`, { min: 1, integer: true });
      checkTranslations(item.translations, `${itemLabel}.translations`);
    });
  }
} else if (adhkar !== null) {
  errors.push("adhkar: expected an object");
}

if (warnings.length > 0) {
  console.warn(
    `warning: ${warnings.length} content warnings (legacy content can have empty French translations or transliterations).`,
  );
  const shown = process.env.VALIDATE_VERBOSE ? warnings : warnings.slice(0, 5);
  for (const warning of shown) console.warn(`  - ${warning}`);
  if (shown.length < warnings.length) {
    console.warn(`  ... and ${warnings.length - shown.length} more (set VALIDATE_VERBOSE=1 to list all).`);
  }
}
for (const error of errors) console.error(`error: ${error}`);

const counts = [
  `${Array.isArray(verses) ? verses.length : 0} verses`,
  `${isRecord(dhikr) && Array.isArray(dhikr.items) ? dhikr.items.length : 0} dhikr`,
  `${isRecord(adhkar) && isRecord(adhkar.morning) && Array.isArray(adhkar.morning.items) ? adhkar.morning.items.length : 0} morning adhkar`,
  `${isRecord(adhkar) && isRecord(adhkar.evening) && Array.isArray(adhkar.evening.items) ? adhkar.evening.items.length : 0} evening adhkar`,
];

if (errors.length > 0) {
  console.error(`Content validation failed (${errors.length} errors, ${warnings.length} warnings).`);
  process.exitCode = 1;
} else {
  console.log(`Content OK: ${counts.join(", ")}${warnings.length > 0 ? ` (${warnings.length} warnings)` : ""}.`);
}
