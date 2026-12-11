# kelroam-mcp

This is a placeholder package. It does not contain the Kelroam MCP server.

Kelroam is a desktop app for App Store Optimization, for iOS developers. Its MCP server is a local stdio server that ships inside the Kelroam desktop app, and your agent starts it from the launcher in Kelroam's data folder, not from PyPI.

1. Install Kelroam: https://kelroam.com/download/
2. Connect your agent (Claude Code, Codex, Cursor, Claude Desktop, Gemini CLI or another stdio MCP host): https://kelroam.com/agents/

Running `kelroam-mcp` prints these two pointers to stderr and exits with code 1. It reads no files and makes no network requests.

Documentation and host configs: https://github.com/kovus-dev/kelroam-mcp

MIT licensed. The Kelroam app itself is proprietary and not covered by this license.
