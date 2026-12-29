#!/usr/bin/env node
// Checks App Store listing text against Apple's documented limits. No dependencies; Node 18 or later.
//
//   node check-listing.mjs listing.json
//   node check-listing.mjs --name "Trip Notes" --subtitle "Travel journal" --keywords "diary,itinerary"
//   cat listing.json | node check-listing.mjs -
//
// Options: --locale <tag> (word splitting and lower-casing, default "en"), --json (print the result as JSON).
// listing.json holds any of: name, subtitle, keywords, promotional_text, description, whats_new, company.
// Exit code: 0 when no field is over its limit, 1 when one is, 2 when the input can't be read.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const APP_INFO = 'https://developer.apple.com/help/app-store-connect/reference/app-information/app-information';
const VERSION_INFO = 'https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information';
const SEARCH = 'https://developer.apple.com/app-store/search/';

// Limits as Apple's App Store Connect Help states them. "characters" are counted as Unicode code points.
export const FIELDS = {
  name: { label: 'Name', max: 30, min: 2, unit: 'characters', source: APP_INFO },
  subtitle: { label: 'Subtitle', max: 30, unit: 'characters', source: APP_INFO },
  keywords: { label: 'Keywords', max: 100, unit: 'bytes', source: VERSION_INFO },
  promotional_text: { label: 'Promotional text', max: 170, unit: 'characters', source: VERSION_INFO },
  description: { label: 'Description', max: 4000, unit: 'characters', source: VERSION_INFO },
  whats_new: { label: "What's New", max: 4000, unit: 'characters', source: VERSION_INFO },
};
// Fields whose words Apple's search uses, so space left in them is worth a note.
const INDEXED = ['name', 'subtitle', 'keywords'];
const SOURCES = { APP_INFO, VERSION_INFO, SEARCH };
export { SOURCES };

const encoder = new TextEncoder();

/** Counts a string the ways App Store limits are stated: code points, UTF-8 bytes, and visible characters. */
export function countText(text) {
  const graphemes = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].length;
  return { characters: [...text].length, bytes: encoder.encode(text).length, graphemes };
}

function words(text, locale) {
  const segmenter = new Intl.Segmenter(locale, { granularity: 'word' });
  return [...segmenter.segment(text.normalize('NFC'))].filter((s) => s.isWordLike).map((s) => s.segment.toLocaleLowerCase(locale));
}

// English plural forms: climb/climbs, box/boxes, story/stories. Applied to Latin-script words of 3 letters or more.
function pluralPairs(all) {
  const latin = /^\p{Script=Latin}{3,}$/u;
  const set = new Set([...all].filter((w) => latin.test(w)));
  const pairs = [];
  for (const w of set) {
    for (const plural of [`${w}s`, `${w}es`, w.endsWith('y') ? `${w.slice(0, -1)}ies` : null]) {
      if (plural && set.has(plural)) pairs.push([w, plural]);
    }
  }
  return pairs;
}

/**
 * Checks a listing. `listing` has any of the FIELDS keys plus an optional `company` (the seller or developer name).
 * Returns { locale, fields, findings }. Each finding has severity "error", "warning" or "note", the field, a
 * message and the Apple page it rests on.
 */
export function checkListing(listing, { locale = 'en' } = {}) {
  if (!listing || typeof listing !== 'object') throw new TypeError('The listing must be an object.');
  const findings = [];
  const add = (severity, field, message, source) => findings.push({ severity, field, message, source });
  const fields = {};

  for (const [key, spec] of Object.entries(FIELDS)) {
    const value = listing[key];
    if (value === undefined || value === null) continue;
    if (typeof value !== 'string') throw new TypeError(`${key} must be a string.`);
    const counts = countText(value);
    const used = spec.unit === 'bytes' ? counts.bytes : counts.characters;
    const row = { ...counts, limit: spec.max, unit: spec.unit, left: spec.max - used };
    fields[key] = row;

    if (key === 'keywords') {
      // App Store Connect Help gives this limit as 100 bytes; Apple's App Store search page gives it as 100 characters.
      // Text over 100 characters is over both. Text within 100 characters but over 100 bytes is reported, not ruled on.
      row.characters_left = spec.max - counts.characters;
      if (counts.characters > spec.max) {
        add('error', key, `${counts.characters} characters and ${counts.bytes} bytes, over the limit of 100 whether it counts characters or bytes.`, VERSION_INFO);
      } else if (counts.bytes > spec.max) {
        add('warning', key, `${counts.characters} characters but ${counts.bytes} UTF-8 bytes. Apple’s Help lists 100 bytes (${VERSION_INFO}) and its search guide lists 100 characters (${SEARCH}). App Store Connect accepted fields over 100 bytes in Kelroam’s tests. Apple does not say how much it indexes. See https://kelroam.com/guides/app-store-character-limits/#utf8-bytes`, VERSION_INFO);
      }
      const nfcBytes = encoder.encode(value.normalize('NFC')).length;
      if (nfcBytes < counts.bytes) add('note', key, `Composing accented letters (Unicode NFC) would save ${counts.bytes - nfcBytes} bytes with no visible change.`, VERSION_INFO);
    } else if (used > spec.max) {
      add('error', key, `${used} characters, ${used - spec.max} over the limit of ${spec.max}.`, spec.source);
    }
    if (spec.min && counts.characters < spec.min) add('error', key, `${counts.characters} character(s); Apple asks for at least ${spec.min}.`, spec.source);
    // Keep byte-based JSON fields compatible. Display remaining space in characters.
    const available = row.characters_left ?? row.left;
    if (INDEXED.includes(key) && available > 0) {
      add('note', key, `${available} ${available === 1 ? 'character' : 'characters'} unused.`, key === 'keywords' ? SEARCH : spec.source);
    }
  }

  // Keyword field layout.
  const keywordText = typeof listing.keywords === 'string' ? listing.keywords : null;
  const keywordEntries = keywordText === null ? [] : keywordText.split(',');
  if (keywordText !== null && keywordText !== '') {
    const spaced = keywordText.match(/\s+,|,\s+/g) ?? [];
    if (spaced.length) {
      const wasted = spaced.reduce((n, s) => n + encoder.encode(s.replace(',', '')).length, 0);
      add('warning', 'keywords', `Spaces next to commas (${spaced.length} place(s)) use ${wasted} byte(s). Separate terms with commas and no spaces.`, SEARCH);
    }
    const empty = keywordEntries.filter((entry) => entry.trim() === '').length;
    if (empty) add('warning', 'keywords', `${empty} empty term(s) from a leading, trailing or doubled comma.`, SEARCH);
    for (const entry of keywordEntries.map((e) => e.trim()).filter(Boolean)) {
      if ([...entry].length <= 2) add('note', 'keywords', `"${entry}" is ${[...entry].length} character(s); App Store Connect Help describes each keyword as greater than two characters.`, VERSION_INFO);
    }
  }

  // Words repeated across name, subtitle, keywords and company name.
  const sources = [['name', listing.name], ['subtitle', listing.subtitle], ['company', listing.company]];
  const seen = new Map(); // word -> list of field names, one entry per occurrence
  for (const [field, text] of sources) {
    if (typeof text !== 'string') continue;
    for (const w of new Set(words(text, locale))) seen.set(w, [...(seen.get(w) ?? []), field]);
  }
  for (const entry of keywordEntries) {
    for (const w of words(entry, locale)) seen.set(w, [...(seen.get(w) ?? []), 'keywords']);
  }
  for (const [w, where] of seen) {
    if (!where.includes('keywords')) continue;
    const inKeywords = where.filter((f) => f === 'keywords').length;
    const elsewhere = [...new Set(where.filter((f) => f !== 'keywords'))];
    if (elsewhere.length) {
      add('warning', 'keywords', `"${w}" is already in the ${elsewhere.join(' and ')}; the keyword field doesn't need it again.`, elsewhere.includes('company') && elsewhere.length === 1 ? VERSION_INFO : SEARCH);
    } else if (inKeywords > 1) {
      add('warning', 'keywords', `"${w}" appears ${inKeywords} times in the keyword field.`, SEARCH);
    }
  }
  const nameWords = new Set(typeof listing.name === 'string' ? words(listing.name, locale) : []);
  for (const w of typeof listing.subtitle === 'string' ? new Set(words(listing.subtitle, locale)) : []) {
    if (nameWords.has(w)) add('note', 'subtitle', `"${w}" is in both the name and the subtitle.`, SEARCH);
  }

  // Plural and singular forms of the same word, which Apple counts as duplicates.
  const indexedWords = new Set([...seen].filter(([, where]) => where.some((f) => f !== 'company')).map(([w]) => w));
  const fieldsOf = (w) => [...new Set(seen.get(w).filter((f) => f !== 'company'))].join(', ');
  for (const [singular, plural] of pluralPairs(indexedWords)) {
    const field = seen.get(singular).includes('keywords') || seen.get(plural).includes('keywords') ? 'keywords' : 'subtitle';
    add('warning', field, `"${singular}" (${fieldsOf(singular)}) and "${plural}" (${fieldsOf(plural)}) are singular and plural of one word; Apple treats them as duplicates.`, SEARCH);
  }

  return { locale, fields, findings };
}

const FLAG_FIELDS = { '--name': 'name', '--subtitle': 'subtitle', '--keywords': 'keywords', '--promotional-text': 'promotional_text', '--description': 'description', '--whats-new': 'whats_new', '--company': 'company' };

export function parseArgs(argv) {
  const listing = {};
  const options = { locale: 'en', json: false, file: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--json') options.json = true;
    else if (arg === '--locale') options.locale = argv[++i];
    else if (arg in FLAG_FIELDS) {
      if (argv[i + 1] === undefined) throw new Error(`${arg} needs a value.`);
      listing[FLAG_FIELDS[arg]] = argv[++i];
    } else if (arg === '-h' || arg === '--help') options.help = true;
    else if (!arg.startsWith('--') && options.file === null) options.file = arg;
    else throw new Error(`Unknown option: ${arg}`);
  }
  return { listing, options };
}

function format(result) {
  const out = [];
  const rows = Object.entries(result.fields).map(([key, f]) => {
    const used = key === 'keywords' ? `${f.characters} chars (${f.bytes} bytes)` : `${f.characters} chars`;
    return [FIELDS[key].label, used, `${f.limit} characters`, String(f.characters_left ?? f.left)];
  });
  if (!rows.length) return 'No listing fields given.';
  const head = ['Field', 'Used', 'Limit', 'Left'];
  const width = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)));
  for (const r of [head, ...rows]) out.push(r.map((c, i) => c.padEnd(width[i])).join('  ').trimEnd());
  out.push('');
  if (!result.findings.length) out.push('No findings.');
  for (const sev of ['error', 'warning', 'note']) {
    for (const f of result.findings.filter((x) => x.severity === sev)) out.push(`${sev.toUpperCase()}  ${FIELDS[f.field]?.label ?? f.field}: ${f.message}`);
  }
  out.push('', 'Sources:', `  ${APP_INFO}`, `  ${VERSION_INFO}`, `  ${SEARCH}`);
  return out.join('\n');
}

function main(argv) {
  let parsed;
  try {
    parsed = parseArgs(argv);
    if (parsed.options.help) {
      console.log('Usage: node check-listing.mjs [listing.json | -] [--name ..] [--subtitle ..] [--keywords ..] [--promotional-text ..] [--description ..] [--whats-new ..] [--company ..] [--locale en] [--json]');
      return 0;
    }
    if (parsed.options.file) {
      const text = readFileSync(parsed.options.file === '-' ? 0 : parsed.options.file, 'utf8');
      parsed.listing = { ...JSON.parse(text.replace(/^﻿/, '')), ...parsed.listing };
    }
  } catch (error) {
    console.error(error.message);
    return 2;
  }
  let result;
  try {
    result = checkListing(parsed.listing, { locale: parsed.options.locale });
  } catch (error) {
    console.error(error.message);
    return 2;
  }
  console.log(parsed.options.json ? JSON.stringify(result, null, 2) : format(result));
  return result.findings.some((f) => f.severity === 'error') ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = main(process.argv.slice(2));
