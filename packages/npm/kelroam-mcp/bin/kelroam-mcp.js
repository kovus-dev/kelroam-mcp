#!/usr/bin/env node
// kelroam-mcp: starts the Kelroam MCP server from the Kelroam desktop app installed on this computer, by running the
// app's own launcher as `aso mcp <your arguments>` with stdin, stdout and stderr passed straight through. Without the
// app it runs a small stdio MCP server that lists Kelroam's tools and answers each call with an error that says where
// to get the app. No dependencies; no network requests.

import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { LocateError, findAso, windowsCmdArgs } from '../lib/locate.js';
import { selectTools, serveStdio } from '../lib/server.js';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

const HELP = `kelroam-mcp ${pkg.version}: start the Kelroam MCP server (stdio)

Usage:
  kelroam-mcp --profile <name> [aso mcp options]
  kelroam-mcp --aso <path> --profile <name> [aso mcp options]

With the Kelroam desktop app installed, this runs the app's launcher as
\`aso mcp <options>\` and passes stdin, stdout, stderr, the exit code and
signals through. Create the profile first in Kelroam under
Settings › Agent access. Options such as --profile, --tools <groups>,
--no-output-schemas and --root <data folder> go to \`aso mcp\` unchanged.

Without the app, it serves the tool list only: tools/list shows Kelroam's
tools, and every tool call returns an error with the download link.

Options of this launcher:
  --aso <path>   The launcher to run (bin/aso, or bin\\aso.cmd on Windows).
                 Also read from the KELROAM_ASO environment variable.
  --list-only    Serve the tool list even if the app is installed.
  --help, -h     Show this help.
  --version      Print the launcher version.
  --             Pass every argument after this to aso mcp unchanged.

Where it looks for aso, in order: --aso, KELROAM_ASO, the data folder given
with --root, the data folder the app records in data-folder.json, then the
default data folder:
  Windows  %LOCALAPPDATA%\\Kelroam\\Data\\bin\\aso.cmd
  macOS    ~/Library/Application Support/Kelroam/Data/bin/aso
  Linux    $XDG_DATA_HOME/kelroam/Data/bin/aso (~/.local/share/kelroam/...)

Download Kelroam: https://kelroam.com/download/
Connect an agent: https://kelroam.com/agents/
`;

function parse(argv) {
  const out = { asoFlag: undefined, help: false, version: false, listOnly: false, rest: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') { out.rest.push(...argv.slice(i + 1)); break; }
    if (a === '--help' || a === '-h') out.help = true;
    else if (a === '--version') out.version = true;
    else if (a === '--list-only') out.listOnly = true;
    else if (a.startsWith('--aso=')) out.asoFlag = a.slice('--aso='.length);
    else if (a === '--aso') {
      if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) throw new LocateError('--aso needs a path.');
      out.asoFlag = argv[++i];
    } else out.rest.push(a);
  }
  return out;
}

/** The value of `--tools` in the arguments for `aso mcp`, or undefined. */
function toolsArg(args) {
  let value;
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--tools=')) value = args[i].slice('--tools='.length);
    else if (args[i] === '--tools') value = i + 1 < args.length && !args[i + 1].startsWith('--') ? args[++i] : '';
  }
  return value;
}

function runAso(file, args) {
  const isCmd = process.platform === 'win32' && /\.(cmd|bat)$/i.test(file);
  const child = isCmd
    ? spawn(process.env.ComSpec || 'cmd.exe', windowsCmdArgs(file, ['mcp', ...args]), { stdio: 'inherit', windowsVerbatimArguments: true })
    : spawn(file, ['mcp', ...args], { stdio: 'inherit' });
  const signals = ['SIGINT', 'SIGTERM', 'SIGHUP'];
  const forward = (signal) => { try { child.kill(signal); } catch { /* The child already exited. */ } };
  for (const s of signals) process.on(s, forward);
  child.on('error', (err) => {
    process.stderr.write(`kelroam-mcp: couldn't start ${file}: ${err.message}\n`);
    process.exitCode = 1;
  });
  child.on('exit', (code, signal) => {
    for (const s of signals) process.off(s, forward);
    if (signal) {
      // End the same way the child did, so the host sees the signal.
      process.kill(process.pid, signal);
      return;
    }
    process.exitCode = code ?? 1;
  });
}

async function serveCatalogue(args, reason) {
  const catalogue = JSON.parse(readFileSync(new URL('../data/tools.json', import.meta.url), 'utf8'));
  const selected = selectTools(catalogue, toolsArg(args));
  if (selected.error) {
    process.stderr.write(`kelroam-mcp: ${selected.error}\n`);
    process.exitCode = 2;
    return;
  }
  process.stderr.write(
    `kelroam-mcp: ${reason} Serving the tool list only (${selected.names.length} of ${catalogue.count} tools, catalogue for tool API ${catalogue.api_version}); every tool call returns an error.\n` +
      'kelroam-mcp: Download Kelroam at https://kelroam.com/download/ and connect your agent: https://kelroam.com/agents/\n',
  );
  await serveStdio({ catalogue, toolNames: selected.names, version: pkg.version });
}

async function main() {
  let opts;
  try { opts = parse(process.argv.slice(2)); } catch (err) {
    process.stderr.write(`kelroam-mcp: ${err.message}\n`);
    return 2;
  }
  if (opts.help) { process.stdout.write(HELP); return 0; }
  if (opts.version) { process.stdout.write(`${pkg.version}\n`); return 0; }
  if (opts.listOnly) { await serveCatalogue(opts.rest, 'Started with --list-only.'); return undefined; }

  let found;
  try { found = findAso({ asoFlag: opts.asoFlag, args: opts.rest }); } catch (err) {
    if (!(err instanceof LocateError)) throw err;
    process.stderr.write(`kelroam-mcp: ${err.message}\n`);
    return 1;
  }
  if (!found.file) {
    await serveCatalogue(opts.rest, `Kelroam isn't installed on this computer (no launcher at ${found.checked.join(' or ')}).`);
    return undefined;
  }
  try {
    runAso(found.file, opts.rest);
  } catch (err) {
    if (!(err instanceof LocateError)) throw err;
    process.stderr.write(`kelroam-mcp: ${err.message}\n`);
    return 2;
  }
  return undefined;
}

main().then(
  (code) => { if (code !== undefined) process.exitCode = code; },
  (err) => { process.stderr.write(`kelroam-mcp: ${err?.stack ?? err}\n`); process.exitCode = 1; },
);
