// Finds the `aso` launcher of an installed Kelroam desktop app, and builds the cmd.exe command line that runs it on
// Windows. Reads a few paths and one small JSON file; makes no network requests and writes nothing.
//
// Where the app keeps things (matching the app's own rules):
// - Install home: %LOCALAPPDATA%\Kelroam on Windows, ~/Library/Application Support/Kelroam on macOS, and
//   $XDG_DATA_HOME/kelroam (default ~/.local/share/kelroam) on Linux.
// - Data folder: the folder named by <install home>/data-folder.json ({"format":1,"data_folder":"..."}) when the owner
//   moved it, otherwise <install home>/Data.
// - Launcher: <data folder>\bin\aso.cmd on Windows, <data folder>/bin/aso elsewhere.

import { readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

const LOCATOR_FILE = 'data-folder.json';

function isFile(file) {
  try { return statSync(file).isFile(); } catch { return false; }
}

function pathApi(platform) {
  return platform === 'win32' ? path.win32 : path.posix;
}

/** The folder Kelroam keeps its locator in, or null when it can't be worked out from the environment. */
export function installHome(platform = process.platform, env = process.env) {
  if (platform === 'win32') {
    const drivePath = (value) => (value && /^[A-Za-z]:\\/.test(value) ? path.win32.resolve(value) : null);
    const profile = drivePath(env.USERPROFILE) ?? homedir();
    const local = drivePath(env.LOCALAPPDATA) ?? path.win32.join(profile, 'AppData', 'Local');
    return path.win32.join(local, 'Kelroam');
  }
  const home = env.HOME && path.posix.isAbsolute(env.HOME) ? path.posix.resolve(env.HOME) : homedir();
  if (platform === 'darwin') return path.posix.join(home, 'Library', 'Application Support', 'Kelroam');
  const xdg = env.XDG_DATA_HOME?.trim();
  const dataHome = xdg && path.posix.isAbsolute(xdg) ? path.posix.resolve(xdg) : path.posix.join(home, '.local', 'share');
  return path.posix.join(dataHome, 'kelroam');
}

/** The data folder the app's locator names, or null when there is no readable locator. */
export function locatorDataFolder(home, platform = process.platform) {
  try {
    const value = JSON.parse(readFileSync(pathApi(platform).join(home, LOCATOR_FILE), 'utf8'));
    const folder = value?.data_folder;
    return typeof folder === 'string' && pathApi(platform).isAbsolute(folder) ? folder : null;
  } catch {
    return null;
  }
}

/** The launcher inside a data folder. */
export function launcherIn(dataFolder, platform = process.platform) {
  return pathApi(platform).join(dataFolder, 'bin', platform === 'win32' ? 'aso.cmd' : 'aso');
}

/** The value of `--root <folder>` or `--root=<folder>` in the arguments passed through to `aso mcp`. */
export function rootArg(args) {
  let root;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith('--root=')) root = a.slice('--root='.length);
    else if (a === '--root' && i + 1 < args.length && !args[i + 1].startsWith('--')) root = args[++i];
  }
  return root;
}

export class LocateError extends Error {}

/**
 * Finds `aso`. Order: the `--aso` flag, the KELROAM_ASO environment variable, the launcher in the `--root` data folder
 * passed to `aso mcp`, the launcher in the data folder the app's locator names, then the default data folder.
 * Returns { file, source } and the list of places checked; `file` is null when Kelroam isn't found. A path given with
 * `--aso` or KELROAM_ASO that doesn't exist is an error, not a reason to look elsewhere.
 */
export function findAso({ asoFlag, args = [], platform = process.platform, env = process.env, cwd = process.cwd() } = {}) {
  const p = pathApi(platform);
  for (const [value, source] of [[asoFlag, '--aso'], [env.KELROAM_ASO, 'KELROAM_ASO']]) {
    if (value === undefined || value === '') continue;
    const file = p.resolve(cwd, value);
    if (!isFile(file)) throw new LocateError(`${source} names ${file}, which isn't a file.`);
    return { file, source, checked: [file] };
  }
  const checked = [];
  const candidates = [];
  const root = rootArg(args);
  if (root) candidates.push([launcherIn(p.resolve(cwd, root), platform), '--root']);
  const home = installHome(platform, env);
  const located = locatorDataFolder(home, platform);
  if (located) candidates.push([launcherIn(located, platform), 'data-folder.json']);
  candidates.push([launcherIn(p.join(home, 'Data'), platform), 'default data folder']);
  for (const [file, source] of candidates) {
    checked.push(file);
    if (isFile(file)) return { file, source, checked };
  }
  return { file: null, source: null, checked };
}

// cmd.exe metacharacters, escaped with ^ so cmd passes them through as text (the same set cross-spawn escapes).
const CMD_META = /([()\][%!^"`<>&|;, *?])/g;

/** Quotes one argument for the Microsoft C runtime's parser, which aso.cmd's Node reads `%*` with. */
function quoteForMsvc(arg) {
  return `"${arg.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\*)$/, '$1$1')}"`;
}

/**
 * The arguments for spawning `cmd.exe` to run a .cmd file with `windowsVerbatimArguments: true`. Node refuses to spawn
 * a .cmd file directly without a shell, so the file runs through `cmd /d /s /c "<line>"`, with every argument quoted
 * and every cmd.exe metacharacter escaped so a path with spaces stays one argument and nothing in it runs as a command.
 * Double quotes, carriage returns, line feeds and NUL can't be passed through a batch file safely and are refused.
 */
export function windowsCmdArgs(file, args) {
  for (const value of [file, ...args]) {
    if (/["\r\n\0]/.test(value)) throw new LocateError('On Windows, arguments for aso.cmd must not contain double quotes or line breaks.');
  }
  const line = [file.replace(CMD_META, '^$1'), ...args.map((a) => quoteForMsvc(a).replace(CMD_META, '^$1'))].join(' ');
  return ['/d', '/s', '/c', `"${line}"`];
}
