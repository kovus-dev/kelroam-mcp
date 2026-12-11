// Copies data/tools.json into the launcher package, which bundles it for its tool-list-only mode.
// Run after data/tools.json changes: node scripts/sync-launcher-catalogue.mjs
import { copyFileSync } from 'node:fs';

const from = new URL('../data/tools.json', import.meta.url);
const to = new URL('../packages/npm/kelroam-mcp/data/tools.json', import.meta.url);
copyFileSync(from, to);
console.log('Copied data/tools.json to packages/npm/kelroam-mcp/data/tools.json');
