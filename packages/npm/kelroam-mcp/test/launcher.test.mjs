// Run: node --test packages/npm/kelroam-mcp/test/launcher.test.mjs (Node 18 or later, no dependencies)
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { findAso, installHome, launcherIn, windowsCmdArgs } from '../lib/locate.js';
import { createHandler, selectTools } from '../lib/server.js';

const pkgDir = fileURLToPath(new URL('..', import.meta.url));
const bin = join(pkgDir, 'bin', 'kelroam-mcp.js');
const catalogue = JSON.parse(readFileSync(join(pkgDir, 'data', 'tools.json'), 'utf8'));
const isWindows = process.platform === 'win32';

const scratch = mkdtempSync(join(tmpdir(), 'kelroam-mcp-test-'));
const children = new Set();
after(() => {
  for (const child of children) if (child.exitCode === null && child.signalCode === null) child.kill();
  rmSync(scratch, { recursive: true, force: true });
});
let counter = 0;
const freshDir = () => { const d = join(scratch, String(counter++)); mkdirSync(d, { recursive: true }); return d; };

/** An environment whose home folders are empty, so no installed copy of Kelroam is found. */
function emptyHomeEnv(home = freshDir()) {
  const env = { ...process.env, HOME: home, USERPROFILE: home, XDG_DATA_HOME: join(home, 'xdg'), LOCALAPPDATA: join(home, 'AppData', 'Local') };
  delete env.KELROAM_ASO;
  return env;
}

/** Writes a fake `aso` that reports its arguments on stderr, echoes stdin to stdout and exits with FAKE_ASO_EXIT. */
function fakeAso(dir) {
  mkdirSync(dir, { recursive: true });
  const script = join(dir, 'fake-aso.mjs');
  writeFileSync(script, [
    "process.stderr.write('ARGS ' + JSON.stringify(process.argv.slice(2)) + '\\n');",
    "process.stdin.pipe(process.stdout);",
    "process.stdin.on('end', () => { process.exitCode = Number(process.env.FAKE_ASO_EXIT ?? 0); });",
    "if (process.env.FAKE_ASO_HANG) setInterval(() => {}, 1000);",
  ].join('\n'));
  if (isWindows) {
    const file = join(dir, 'aso.cmd');
    writeFileSync(file, `@echo off\r\n"${process.execPath}" "${script}" %*\r\nexit /b %ERRORLEVEL%\r\n`);
    return file;
  }
  const file = join(dir, 'aso');
  writeFileSync(file, `#!/bin/sh\nexec "${process.execPath}" "${script}" "$@"\n`);
  chmodSync(file, 0o755);
  return file;
}

function run(args, { env, input = '', closeStdin = true } = {}) {
  const child = spawn(process.execPath, [bin, ...args], { env, stdio: ['pipe', 'pipe', 'pipe'] });
  children.add(child);
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (d) => { stdout += d; });
  child.stderr.on('data', (d) => { stderr += d; });
  if (input) child.stdin.write(input);
  if (closeStdin) child.stdin.end();
  const done = new Promise((resolve) => child.on('close', (code, signal) => resolve({ code, signal, stdout, stderr })));
  return { child, done };
}

/** Drives the stdio server one request at a time, matching responses by id. */
function client(child) {
  let buffer = '';
  const waiting = new Map();
  child.stdout.on('data', (d) => {
    buffer += d;
    let nl;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl);
      buffer = buffer.slice(nl + 1);
      const msg = JSON.parse(line);
      waiting.get(msg.id)?.(msg);
      waiting.delete(msg.id);
    }
  });
  let next = 1;
  return {
    request(method, params) {
      const id = next++;
      return new Promise((resolve) => {
        waiting.set(id, resolve);
        child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) })}\n`);
      });
    },
    notify(method, params) {
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, ...(params ? { params } : {}) })}\n`);
    },
    raw(line, id = null) {
      return new Promise((resolve) => { waiting.set(id, resolve); child.stdin.write(`${line}\n`); });
    },
  };
}

describe('without the app', () => {
  test('initialize, tools/list and tools/call over stdio', async () => {
    const { child, done } = run(['--profile', 'claude-code'], { env: emptyHomeEnv(), closeStdin: false });
    const c = client(child);

    const init = await c.request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '0' } });
    assert.equal(init.result.protocolVersion, '2025-06-18');
    assert.equal(init.result.serverInfo.name, 'kelroam');
    assert.ok(init.result.capabilities.tools);
    assert.match(init.result.instructions, /kelroam\.com\/download/);
    c.notify('notifications/initialized');

    assert.deepEqual((await c.request('ping')).result, {});

    const list = await c.request('tools/list', {});
    assert.equal(list.result.tools.length, catalogue.count);
    const first = list.result.tools[0];
    const source = catalogue.tools[0];
    assert.equal(first.name, source.name);
    assert.equal(first.title, source.title);
    assert.equal(first.description, source.summary);
    assert.equal(first.inputSchema.type, 'object');

    assert.deepEqual((await c.request('prompts/list', {})).result, { prompts: [] });
    assert.deepEqual((await c.request('resources/list', {})).result, { resources: [] });

    const call = await c.request('tools/call', { name: 'workspace_describe', arguments: {} });
    assert.equal(call.result.isError, true);
    assert.match(call.result.content[0].text, /isn't installed on this computer/);
    assert.match(call.result.content[0].text, /https:\/\/kelroam\.com\/download\//);
    assert.match(call.result.content[0].text, /https:\/\/kelroam\.com\/agents\//);

    const unknownTool = await c.request('tools/call', { name: 'no_such_tool' });
    assert.equal(unknownTool.error.code, -32602);
    const unknownMethod = await c.request('sampling/whatever', {});
    assert.equal(unknownMethod.error.code, -32601);
    const parseError = await c.raw('{not json', null);
    assert.equal(parseError.error.code, -32700);

    child.stdin.end();
    const result = await done;
    assert.equal(result.code, 0);
    assert.match(result.stderr, /isn't installed on this computer/);
    for (const line of result.stdout.trim().split('\n')) assert.equal(JSON.parse(line).jsonrpc, '2.0');
  });

  test('--tools limits the list to the named groups', async () => {
    const { child, done } = run(['--profile', 'x1', '--tools', 'core', '--no-output-schemas'], { env: emptyHomeEnv(), closeStdin: false });
    const c = client(child);
    const list = await c.request('tools/list', {});
    assert.deepEqual(list.result.tools.map((t) => t.name).sort(), [...catalogue.groups.core].sort());
    child.stdin.end();
    assert.equal((await done).code, 0);
  });

  test('an unknown --tools group exits with code 2', async () => {
    const { done } = run(['--tools', 'nope'], { env: emptyHomeEnv() });
    const result = await done;
    assert.equal(result.code, 2);
    assert.match(result.stderr, /Unknown tool group: nope/);
  });

  test('--help and --version', async () => {
    const help = await run(['--help'], { env: emptyHomeEnv() }).done;
    assert.equal(help.code, 0);
    assert.match(help.stdout, /kelroam-mcp --profile <name>/);
    const version = await run(['--version'], { env: emptyHomeEnv() }).done;
    assert.equal(version.stdout.trim(), JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8')).version);
  });
});

describe('with the app', () => {
  test('--aso passes arguments, stdio and the exit code through', async () => {
    const aso = fakeAso(freshDir());
    const env = { ...emptyHomeEnv(), FAKE_ASO_EXIT: '7' };
    const input = '{"jsonrpc":"2.0","id":1,"method":"ping"}\n';
    const result = await run(['--aso', aso, '--profile', 'claude-code', '--tools', 'core,pricing'], { env, input }).done;
    assert.match(result.stderr, /ARGS \["mcp","--profile","claude-code","--tools","core,pricing"\]/);
    assert.equal(result.stdout, input);
    assert.equal(result.code, 7);
  });

  test('arguments with spaces stay one argument', async () => {
    const aso = fakeAso(join(freshDir(), 'Application Support', 'bin'));
    const result = await run(['--aso', aso, '--root', join(scratch, 'a folder (with) & stuff'), '--profile', 'claude-code'], { env: emptyHomeEnv() }).done;
    assert.match(result.stderr, /ARGS \["mcp","--root",".*a folder \(with\) & stuff","--profile","claude-code"\]/);
    assert.equal(result.code, 0);
  });

  test('KELROAM_ASO is used when --aso is absent', async () => {
    const aso = fakeAso(freshDir());
    const result = await run(['--profile', 'claude-code'], { env: { ...emptyHomeEnv(), KELROAM_ASO: aso } }).done;
    assert.match(result.stderr, /ARGS \["mcp","--profile","claude-code"\]/);
  });

  test('the default data folder is found without flags', async () => {
    const home = freshDir();
    const env = emptyHomeEnv(home);
    const dataBin = join(installHome(process.platform, env), 'Data', 'bin');
    const aso = fakeAso(dataBin);
    assert.equal(aso, launcherIn(join(installHome(process.platform, env), 'Data')));
    const result = await run(['--profile', 'claude-code'], { env }).done;
    assert.match(result.stderr, /ARGS \["mcp","--profile","claude-code"\]/);
  });

  test('a data folder moved with data-folder.json is found', async () => {
    const env = emptyHomeEnv();
    const moved = join(freshDir(), 'Moved Data');
    fakeAso(join(moved, 'bin'));
    const home = installHome(process.platform, env);
    mkdirSync(home, { recursive: true });
    writeFileSync(join(home, 'data-folder.json'), JSON.stringify({ format: 1, data_folder: moved, set_at: '2026-12-11T00:00:00.000Z' }));
    assert.equal(findAso({ env }).file, launcherIn(moved));
    const result = await run(['--profile', 'claude-code'], { env }).done;
    assert.match(result.stderr, /ARGS \["mcp","--profile","claude-code"\]/);
  });

  test('the launcher in the --root data folder is preferred', () => {
    const root = freshDir();
    fakeAso(join(root, 'bin'));
    assert.equal(findAso({ env: emptyHomeEnv(), args: ['--profile', 'p1', '--root', root] }).file, launcherIn(root));
    assert.equal(findAso({ env: emptyHomeEnv(), args: [`--root=${root}`] }).source, '--root');
  });

  test('a missing --aso path is an error, not a fallback', async () => {
    const result = await run(['--aso', join(scratch, 'missing', 'aso'), '--profile', 'claude-code'], { env: emptyHomeEnv() }).done;
    assert.equal(result.code, 1);
    assert.match(result.stderr, /isn't a file/);
    assert.equal(result.stdout, '');
  });

  test('--list-only serves the catalogue even with the app present', async () => {
    const aso = fakeAso(freshDir());
    const { child, done } = run(['--list-only', '--profile', 'claude-code'], { env: { ...emptyHomeEnv(), KELROAM_ASO: aso }, closeStdin: false });
    const list = await client(child).request('tools/list', {});
    assert.equal(list.result.tools.length, catalogue.count);
    child.stdin.end();
    assert.doesNotMatch((await done).stderr, /ARGS/);
  });

  test('SIGTERM is forwarded and the launcher ends with the same signal', { skip: isWindows && 'POSIX signals' }, async () => {
    const aso = fakeAso(freshDir());
    const { child, done } = run(['--aso', aso, '--profile', 'claude-code'], { env: { ...emptyHomeEnv(), FAKE_ASO_HANG: '1' }, closeStdin: false });
    await new Promise((resolve) => child.stderr.on('data', (d) => { if (String(d).includes('ARGS')) resolve(); }));
    child.kill('SIGTERM');
    const result = await done;
    assert.equal(result.signal, 'SIGTERM');
  });
});

describe('protocol details', () => {
  const handle = createHandler({ catalogue, version: '0.0.0' });

  test('initialize answers the newest legacy revision for an unknown request', () => {
    assert.equal(handle({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '1999-01-01' } }).result.protocolVersion, '2025-11-25');
  });

  test('server/discover and the per-request envelope', () => {
    const discover = handle({ jsonrpc: '2.0', id: 'a', method: 'server/discover', params: { _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28' } } });
    assert.ok(discover.result.supportedVersions.includes('2026-07-28'));
    assert.equal(discover.result._meta['io.modelcontextprotocol/serverInfo'].name, 'kelroam');
    const list = handle({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: { _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28' } } });
    assert.equal(list.result.tools.length, catalogue.count);
    assert.equal(list.result._meta['io.modelcontextprotocol/serverInfo'].name, 'kelroam');
    const bad = handle({ jsonrpc: '2.0', id: 3, method: 'tools/list', params: { _meta: { 'io.modelcontextprotocol/protocolVersion': '2030-01-01' } } });
    assert.equal(bad.error.code, -32022);
    assert.deepEqual(bad.error.data.requested, '2030-01-01');
  });

  test('notifications and responses get no reply; bad requests get JSON-RPC errors', () => {
    assert.equal(handle({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
    assert.equal(handle({ jsonrpc: '2.0', id: 9, result: {} }), null);
    assert.equal(handle([]).error.code, -32600);
    assert.equal(handle({ id: 1, method: 'ping' }).error.code, -32600);
    assert.equal(handle({ jsonrpc: '2.0', id: null, method: 'ping' }).error.code, -32600);
    assert.equal(handle({ jsonrpc: '2.0', id: 1, method: 'ping', params: [] }).error.code, -32602);
  });

  test('selectTools follows aso mcp --tools', () => {
    assert.equal(selectTools(catalogue, 'all').names.length, catalogue.count);
    assert.equal(selectTools(catalogue, 'granted').names.length, catalogue.count);
    assert.deepEqual(selectTools(catalogue, 'core').names.sort(), [...catalogue.groups.core].sort());
    assert.ok(selectTools(catalogue, 'core,nope').error);
  });
});

describe('Windows command line', () => {
  test('a path with spaces and arguments are quoted and escaped for cmd.exe', () => {
    const args = windowsCmdArgs('C:\\Users\\Jane Doe\\AppData\\Local\\Kelroam\\Data\\bin\\aso.cmd', ['mcp', '--profile', 'claude-code', '--root', 'D:\\My Data & Co\\']);
    assert.deepEqual(args.slice(0, 3), ['/d', '/s', '/c']);
    assert.equal(
      args[3],
      '"C:\\Users\\Jane^ Doe\\AppData\\Local\\Kelroam\\Data\\bin\\aso.cmd ^"mcp^" ^"--profile^" ^"claude-code^" ^"--root^" ^"D:\\My^ Data^ ^&^ Co\\\\^""',
    );
  });

  test('percent signs are escaped so cmd.exe does not expand them', () => {
    assert.match(windowsCmdArgs('C:\\k\\aso.cmd', ['%PATH%'])[3], /\^%PATH\^%/);
  });

  test('double quotes and line breaks are refused', () => {
    assert.throws(() => windowsCmdArgs('C:\\k\\aso.cmd', ['a"b']));
    assert.throws(() => windowsCmdArgs('C:\\k\\aso.cmd', ['a\nb']));
  });

  test('default Windows paths', () => {
    const env = { LOCALAPPDATA: 'C:\\Users\\Jane Doe\\AppData\\Local', USERPROFILE: 'C:\\Users\\Jane Doe' };
    assert.equal(installHome('win32', env), 'C:\\Users\\Jane Doe\\AppData\\Local\\Kelroam');
    assert.equal(launcherIn(installHome('win32', env) + '\\Data', 'win32'), 'C:\\Users\\Jane Doe\\AppData\\Local\\Kelroam\\Data\\bin\\aso.cmd');
  });

  test('default macOS and Linux paths', () => {
    assert.equal(installHome('darwin', { HOME: '/Users/jane' }), '/Users/jane/Library/Application Support/Kelroam');
    assert.equal(installHome('linux', { HOME: '/home/jane' }), '/home/jane/.local/share/kelroam');
    assert.equal(installHome('linux', { HOME: '/home/jane', XDG_DATA_HOME: '/data/xdg' }), '/data/xdg/kelroam');
    assert.equal(installHome('linux', { HOME: '/home/jane', XDG_DATA_HOME: 'relative' }), '/home/jane/.local/share/kelroam');
  });
});

describe('bundled catalogue', () => {
  const repoCopy = fileURLToPath(new URL('../../../../data/tools.json', import.meta.url));
  test('matches data/tools.json (run node scripts/sync-launcher-catalogue.mjs)', { skip: !existsSync(repoCopy) && 'not in the repository' }, () => {
    assert.equal(readFileSync(join(pkgDir, 'data', 'tools.json'), 'utf8'), readFileSync(repoCopy, 'utf8'));
  });
});
