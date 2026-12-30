// Run: node --test skills/app-store-listing-check/test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkListing, countText, parseArgs } from '../scripts/check-listing.mjs';

const script = fileURLToPath(new URL('../scripts/check-listing.mjs', import.meta.url));
const has = (result, severity, text) => result.findings.some((f) => f.severity === severity && f.message.includes(text));

test('ASCII: counts, limits and unused space', () => {
  const r = checkListing({ name: 'Trip Notes', subtitle: 'A travel journal for every trip', keywords: 'diary,itinerary' });
  assert.equal(r.fields.name.characters, 10);
  assert.equal(r.fields.name.left, 20);
  assert.equal(r.fields.subtitle.characters, 31);
  assert.ok(has(r, 'error', '1 over the limit of 30'));
  assert.equal(r.fields.keywords.bytes, 15);
  assert.ok(has(r, 'note', '85 characters unused'));
  assert.ok(has(r, 'note', '20 characters unused'));
});

test('ASCII: name of 30 characters fits, 31 does not, 1 is too short', () => {
  assert.ok(!has(checkListing({ name: 'x'.repeat(30) }), 'error', 'over'));
  assert.ok(has(checkListing({ name: 'x'.repeat(31) }), 'error', 'over the limit'));
  assert.ok(has(checkListing({ name: 'x' }), 'error', 'at least 2'));
});

test('ASCII: promotional text, description and What\'s New limits', () => {
  const r = checkListing({ promotional_text: 'a'.repeat(171), description: 'b'.repeat(4000), whats_new: 'c'.repeat(4001) });
  assert.equal(r.findings.filter((f) => f.severity === 'error').map((f) => f.field).sort().join(), 'promotional_text,whats_new');
});

test('ASCII: spaces after commas, repeated words and plurals', () => {
  const r = checkListing({ name: 'Trip Notes', subtitle: 'Travel journal', keywords: 'trip planner, journal,climb,climbs,story,stories,diary, diary' });
  assert.ok(has(r, 'warning', 'Spaces next to commas (2 place(s)) use 2 byte(s)'));
  assert.ok(has(r, 'warning', '"trip" is already in the name'));
  assert.ok(has(r, 'warning', '"journal" is already in the subtitle'));
  assert.ok(has(r, 'warning', '"diary" appears 2 times'));
  assert.ok(has(r, 'warning', '"climb" (keywords) and "climbs" (keywords)'));
  assert.ok(has(r, 'warning', '"story" (keywords) and "stories" (keywords)'));
  const across = checkListing({ name: 'Trip Notes', subtitle: 'Plan trips' });
  assert.ok(across.findings.some((f) => f.field === 'subtitle' && f.message.includes('"trip" (name) and "trips" (subtitle)')));
});

test('ASCII: company name, empty terms and short terms', () => {
  const r = checkListing({ keywords: ',acme,ai,notes,', company: 'Acme Labs' });
  assert.ok(has(r, 'warning', '"acme" is already in the company'));
  assert.ok(has(r, 'warning', '2 empty term(s)'));
  assert.ok(has(r, 'note', '"ai" is 2 character(s)'));
});

test('accented Latin: characters and bytes differ, NFD costs more than NFC', () => {
  assert.deepEqual(countText('café'), { characters: 4, bytes: 5, graphemes: 4 });
  assert.deepEqual(countText('café'), { characters: 5, bytes: 6, graphemes: 4 });
  const r = checkListing({ keywords: 'café,crème' });
  assert.ok(has(r, 'note', 'would save 1 bytes'));
  // The same word typed composed and decomposed is one word.
  const dup = checkListing({ name: 'Café Finder', keywords: 'café' });
  assert.ok(has(dup, 'warning', '"café" is already in the name'));
});

test('CJK: three bytes per character, and the bytes/characters gap is reported, not ruled on', () => {
  assert.deepEqual(countText('旅行日記'), { characters: 4, bytes: 12, graphemes: 4 });
  const name = checkListing({ name: '旅'.repeat(30) }, { locale: 'ja' });
  assert.equal(name.fields.name.bytes, 90);
  assert.ok(!has(name, 'error', 'over'));
  // 34 characters, 102 bytes: over 100 bytes, within 100 characters.
  const kw = checkListing({ keywords: '旅'.repeat(34) }, { locale: 'ja' });
  assert.equal(kw.fields.keywords.bytes, 102);
  assert.equal(kw.fields.keywords.characters_left, 66);
  assert.ok(!kw.findings.some((f) => f.severity === 'error'));
  assert.ok(has(kw, 'warning', '34 characters but 102 UTF-8 bytes'));
  // 101 characters is over under either reading.
  assert.ok(has(checkListing({ keywords: '旅'.repeat(101) }), 'error', 'whether it counts characters or bytes'));
});

test('CJK: words are split without spaces, so repeats are found', () => {
  const r = checkListing({ name: '旅行日記', keywords: '旅行,地図' }, { locale: 'ja' });
  assert.ok(has(r, 'warning', '"旅行" is already in the name'));
});

test('emoji: code points, bytes and visible characters', () => {
  assert.deepEqual(countText('✈️'), { characters: 2, bytes: 6, graphemes: 1 });
  assert.deepEqual(countText('👩‍💻'), { characters: 3, bytes: 11, graphemes: 1 });
  const r = checkListing({ name: `Trip Notes ${'✈️'.repeat(10)}` });
  assert.equal(r.fields.name.characters, 31);
  assert.ok(has(r, 'error', '1 over the limit of 30'));
});

test('command line: flags, JSON output and exit codes', () => {
  assert.deepEqual(parseArgs(['--name', 'A', '--json']).listing, { name: 'A' });
  const out = execFileSync(process.execPath, [script, '--name', 'Trip Notes', '--keywords', 'diary,itinerary', '--json'], { encoding: 'utf8' });
  assert.equal(JSON.parse(out).fields.keywords.bytes, 15);
  assert.throws(() => execFileSync(process.execPath, [script, '--name', 'x'.repeat(31)], { stdio: 'pipe' }), (e) => e.status === 1);
  assert.throws(() => execFileSync(process.execPath, [script, '--bogus'], { stdio: 'pipe' }), (e) => e.status === 2);
});

test('keyword guidance keeps the byte count and shows remaining characters', () => {
  const word = '旅'.repeat(34);
  const result = checkListing({ keywords: word });
  assert.equal(result.fields.keywords.left, -2);
  assert.equal(result.fields.keywords.unit, 'bytes');
  assert.ok(has(result, 'note', '66 characters unused'));
  assert.ok(has(result, 'warning', 'https://developer.apple.com/app-store/search/'));
  assert.ok(has(result, 'warning', 'https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information'));
  const out = execFileSync(process.execPath, [script, '--keywords', word], { encoding: 'utf8' });
  assert.match(out, /34 chars \(102 bytes\)\s+100 characters\s+66/u);
  assert.ok(has(checkListing({ keywords: '旅'.repeat(99) }), 'note', '1 character unused'));
  const full = checkListing({ keywords: '旅'.repeat(100) });
  assert.equal(full.fields.keywords.characters_left, 0);
  assert.ok(!full.findings.some((f) => f.severity === 'error' || f.message.includes('unused')));
});

test('the standalone instructions and reports link only to Apple documentation', () => {
  const instructions = readFileSync(new URL('../SKILL.md', import.meta.url), 'utf8');
  const input = JSON.stringify({ name: 'Trip Notes', keywords: '旅'.repeat(34) });
  const run = (...args) => execFileSync(process.execPath, [script, '-', ...args], { input, encoding: 'utf8' });
  for (const source of [instructions, run(), run('--json')]) {
    const links = source.match(/https?:\/\/[^\s)"<>]+/gu) ?? [];
    assert.ok(links.length, 'Keep the primary references for the reported limits');
    for (const link of links) assert.equal(new URL(link).origin, 'https://developer.apple.com', link);
  }
});
