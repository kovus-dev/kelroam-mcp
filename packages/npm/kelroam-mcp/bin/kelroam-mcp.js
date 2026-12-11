#!/usr/bin/env node
'use strict';
// Placeholder: prints where to get the Kelroam MCP server and exits with code 1.
// Writes to stderr only, reads no files and makes no network requests.
process.stderr.write(
  'The Kelroam MCP server ships with the Kelroam desktop app; it is not in this package.\n' +
  'Install Kelroam and connect your agent with the setup steps at https://kelroam.com/agents/\n'
);
process.exitCode = 1;
