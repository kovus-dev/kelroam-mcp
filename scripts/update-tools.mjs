#!/usr/bin/env node
// Rewrites data/tools.json from the tool list the Kelroam website is built from, then refreshes the copies made from it.
// Run it after each Kelroam release that changes the tools:
//   node scripts/update-tools.mjs <path to the app repository's website/src/data/tools.generated.json>
// No dependencies; Node 18 or later.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const from = process.argv[2];
if (!from) {
  console.error('Usage: node scripts/update-tools.mjs <path to tools.generated.json>');
  process.exit(2);
}

const site = JSON.parse(readFileSync(from, 'utf8'));
const target = join(root, 'data', 'tools.json');
const current = JSON.parse(readFileSync(target, 'utf8'));

const tools = site.tools.map(({ name, title, summary, grant, group }) => ({ name, title, summary, grant, group }));
const names = new Set(tools.map((t) => t.name));
const problems = [];
if (site.count !== tools.length) problems.push(`count says ${site.count} but the list has ${tools.length} tools`);
if (names.size !== tools.length) problems.push('a tool name appears twice');
for (const t of tools) for (const k of ['name', 'title', 'summary', 'grant', 'group']) if (typeof t[k] !== 'string' || !t[k]) problems.push(`${t.name ?? '(unnamed)'} has no ${k}`);
const grouped = Object.values(site.groups).flat();
if (grouped.length !== tools.length || grouped.some((n) => !names.has(n))) problems.push('the groups do not list exactly the same tools as the tool list');
for (const [group, list] of Object.entries(site.groups)) for (const n of list) if (tools.find((t) => t.name === n)?.group !== group) problems.push(`${n} is listed under ${group} but its own group differs`);
const hash = site.generated_from?.catalogue_hash;
if (!/^[0-9a-f]{64}$/.test(hash ?? '')) problems.push('no catalogue hash');
if (problems.length) {
  console.error(`Not written:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  process.exit(1);
}

const next = { source: current.source, note: current.note, api_version: site.api_version, catalogue_hash: hash, count: tools.length, groups: site.groups, tools };
writeFileSync(target, `${JSON.stringify(next, null, 2)}\n`);
for (const script of ['sync-launcher-catalogue.mjs', 'generate-tools-doc.mjs']) execFileSync(process.execPath, [join(root, 'scripts', script)], { stdio: 'inherit' });

const before = new Set(current.tools.map((t) => t.name));
const added = tools.filter((t) => !before.has(t.name)).map((t) => t.name);
const removed = [...before].filter((n) => !names.has(n));
console.log(`data/tools.json: ${current.count} to ${tools.length} tools, API ${site.api_version}. Added ${added.length}, removed ${removed.length}.`);
if (removed.length) console.log(`Removed: ${removed.join(', ')}`);
