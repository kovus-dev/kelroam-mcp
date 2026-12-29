import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from 'yaml';

// The Skills CLI can skip a malformed skill and still exit successfully.
for (const name of ['kelroam-aso', 'app-store-listing-check']) {
  test(`skill discovery reads the name and description for ${name}`, () => {
    const file = new URL(`../skills/${name}/SKILL.md`, import.meta.url);
    const text = readFileSync(file, 'utf8');
    const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(text);
    assert.ok(match, 'SKILL.md must start with YAML front matter');
    const header = parse(match[1]);
    assert.equal(header.name, name);
    assert.equal(typeof header.description, 'string');
    assert.ok(header.description.trim(), 'The skill needs a description');
  });
}
