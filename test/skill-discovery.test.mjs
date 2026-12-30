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

test('the ASO research example previews a single position check without app lookups', () => {
  const text = readFileSync(new URL('../skills/kelroam-aso/SKILL.md', import.meta.url), 'utf8');
  const examples = [...text.matchAll(/```json\s+([\s\S]*?)```/gu)].map(([, json]) => JSON.parse(json));
  const requests = examples.filter((example) => Array.isArray(example.operations));
  assert.ok(requests.length, 'Provide a runnable preview for collection');
  for (const request of requests) {
    assert.ok(request.project_id && request.idempotency_key);
    assert.equal(request.dry_run, true);
    assert.equal(request.hydration?.mode, 'none');
    assert.equal(request.operations.length, 1);
    const [operation] = request.operations;
    assert.equal(operation.op, 'search');
    assert.ok(operation.term && operation.country && operation.keyword_language);
    assert.equal(operation.limit, 100, 'Only this depth supplies a comparable keyword position');
  }
});
