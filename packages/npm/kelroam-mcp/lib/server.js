// A minimal MCP stdio server for when the Kelroam desktop app isn't installed: JSON-RPC 2.0 messages, one per line.
// It lists Kelroam's tools from the bundled catalogue so hosts and directories can see them, and answers every tool
// call with a tool error that says where to get the app. It reads stdin, writes protocol messages to stdout and logs
// to stderr only. It reads no other files after start and makes no network requests.

import { createInterface } from 'node:readline';

// Protocol revisions this server answers. 2026-07-28 is negotiated per request through the `_meta` envelope or
// `server/discover`; the others through `initialize`. Newest first.
export const MODERN_VERSIONS = ['2026-07-28'];
export const LEGACY_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
export const SUPPORTED_VERSIONS = [...MODERN_VERSIONS, ...LEGACY_VERSIONS];

const PROTOCOL_VERSION_META_KEY = 'io.modelcontextprotocol/protocolVersion';
const SERVER_INFO_META_KEY = 'io.modelcontextprotocol/serverInfo';

const DOWNLOAD_URL = 'https://kelroam.com/download/';
const AGENTS_URL = 'https://kelroam.com/agents/';

const ERR = { parse: -32700, invalidRequest: -32600, methodNotFound: -32601, invalidParams: -32602, unsupportedVersion: -32022 };

export const INSTRUCTIONS =
  "Kelroam is a desktop app for App Store Optimization (iOS). Its MCP server runs inside the app, and the app isn't " +
  'installed on this computer, so this server only lists the tools: every tool call returns an error. ' +
  `Download Kelroam at ${DOWNLOAD_URL} and connect your agent with the steps at ${AGENTS_URL}.`;

export function notInstalledText(tool) {
  return (
    `Kelroam isn't installed on this computer, so ${tool} can't run. ` +
    'Kelroam is a desktop App Store Optimization app, and its MCP server runs inside the app; this server only lists its tools. ' +
    `Download Kelroam: ${DOWNLOAD_URL}\n` +
    `Then create an agent profile in Kelroam under Settings › Agent access and connect your agent: ${AGENTS_URL}\n` +
    'If Kelroam is installed in a data folder the launcher didn\'t find, start it with --aso <path to bin/aso> or set KELROAM_ASO.'
  );
}

/**
 * Tool names for a `--tools` value, as `aso mcp` reads it: a comma-separated list of groups, `all`, or `granted`
 * (every tool here, since there's no profile to grant anything). Returns { names } or { error }.
 */
export function selectTools(catalogue, toolsArg) {
  const all = catalogue.tools.map((t) => t.name);
  if (toolsArg === undefined) return { names: all };
  const parts = String(toolsArg).split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.length === 0) return { error: '--tools needs a group list, all or granted.' };
  if (parts.includes('all') || parts.includes('granted')) return { names: all };
  const names = new Set();
  for (const group of parts) {
    const members = catalogue.groups?.[group];
    if (!members) return { error: `Unknown tool group: ${group}. Groups: ${Object.keys(catalogue.groups ?? {}).join(', ')}.` };
    for (const name of members) names.add(name);
  }
  return { names: all.filter((n) => names.has(n)) };
}

/** MCP tool definitions from the catalogue. It records no input schemas, so each takes any object. */
export function toolDefinitions(catalogue, names) {
  const wanted = new Set(names);
  return catalogue.tools
    .filter((t) => wanted.has(t.name))
    .map((t) => ({
      name: t.name,
      title: t.title,
      description: t.summary,
      inputSchema: { type: 'object' },
      _meta: { 'com.kelroam/group': t.group, 'com.kelroam/grant': t.grant },
    }));
}

function isObject(v) {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Creates the message handler. `handle(message)` takes one parsed JSON value and returns the response object to send,
 * or null when none is due (notifications and responses).
 */
export function createHandler({ catalogue, toolNames, version }) {
  const tools = toolDefinitions(catalogue, toolNames ?? catalogue.tools.map((t) => t.name));
  const known = new Set(tools.map((t) => t.name));
  const serverInfo = { name: 'kelroam', title: 'Kelroam', version, websiteUrl: AGENTS_URL };
  const capabilities = { tools: { listChanged: false }, prompts: { listChanged: false }, resources: {} };

  const error = (id, code, message, data) => ({ jsonrpc: '2.0', id, error: data === undefined ? { code, message } : { code, message, data } });

  return function handle(msg) {
    if (Array.isArray(msg)) return error(null, ERR.invalidRequest, 'Batch requests are not supported.');
    if (!isObject(msg) || msg.jsonrpc !== '2.0') return error(isObject(msg) && validId(msg.id) ? msg.id : null, ERR.invalidRequest, 'Not a JSON-RPC 2.0 message.');
    if (typeof msg.method !== 'string') {
      // A response to a request we never send, or an invalid message without a method.
      if ('result' in msg || 'error' in msg) return null;
      return error(validId(msg.id) ? msg.id : null, ERR.invalidRequest, 'The message has no method.');
    }
    if (!('id' in msg)) return null; // Notifications need no answer.
    const { id, method } = msg;
    if (!validId(id)) return error(null, ERR.invalidRequest, 'The request id must be a string or a number.');
    if (msg.params !== undefined && !isObject(msg.params)) return error(id, ERR.invalidParams, 'params must be an object.');
    const params = msg.params ?? {};

    let modern = false;
    const claim = isObject(params._meta) ? params._meta[PROTOCOL_VERSION_META_KEY] : undefined;
    if (claim !== undefined && method !== 'initialize') {
      if (!SUPPORTED_VERSIONS.includes(claim)) {
        return error(id, ERR.unsupportedVersion, `Unsupported protocol version: ${claim}`, { supported: [...SUPPORTED_VERSIONS], requested: String(claim) });
      }
      modern = MODERN_VERSIONS.includes(claim);
    }
    const ok = (result) => ({ jsonrpc: '2.0', id, result: modern ? { ...result, _meta: { [SERVER_INFO_META_KEY]: serverInfo } } : result });

    switch (method) {
      case 'initialize': {
        const requested = params.protocolVersion;
        const protocolVersion = LEGACY_VERSIONS.includes(requested) ? requested : LEGACY_VERSIONS[0];
        return ok({ protocolVersion, capabilities, serverInfo, instructions: INSTRUCTIONS });
      }
      case 'server/discover':
        return { jsonrpc: '2.0', id, result: { supportedVersions: [...SUPPORTED_VERSIONS], capabilities, instructions: INSTRUCTIONS, _meta: { [SERVER_INFO_META_KEY]: serverInfo } } };
      case 'ping':
        return ok({});
      case 'tools/list':
        return ok({ tools });
      case 'prompts/list':
        return ok({ prompts: [] });
      case 'resources/list':
        return ok({ resources: [] });
      case 'resources/templates/list':
        return ok({ resourceTemplates: [] });
      case 'tools/call': {
        const name = params.name;
        if (typeof name !== 'string') return error(id, ERR.invalidParams, 'tools/call needs a tool name.');
        if (!known.has(name)) return error(id, ERR.invalidParams, `Unknown tool: ${name}`);
        return ok({ content: [{ type: 'text', text: notInstalledText(name) }], isError: true });
      }
      default:
        return error(id, ERR.methodNotFound, `Method not found: ${method}`);
    }
  };
}

function validId(id) {
  return typeof id === 'string' || (typeof id === 'number' && Number.isFinite(id));
}

/** Serves MCP over stdin/stdout until stdin ends. */
export function serveStdio({ catalogue, toolNames, version, input = process.stdin, output = process.stdout }) {
  const handle = createHandler({ catalogue, toolNames, version });
  const rl = createInterface({ input, crlfDelay: Infinity });
  rl.on('line', (line) => {
    if (line.trim() === '') return;
    let reply;
    try {
      reply = handle(JSON.parse(line));
    } catch (err) {
      reply = err instanceof SyntaxError ? { jsonrpc: '2.0', id: null, error: { code: ERR.parse, message: 'Parse error: each line must be one JSON value.' } } : { jsonrpc: '2.0', id: null, error: { code: -32603, message: 'Internal error.' } };
    }
    if (reply) output.write(`${JSON.stringify(reply)}\n`);
  });
  return new Promise((resolve) => rl.on('close', resolve));
}
