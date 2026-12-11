# Setup by host

Kelroam's MCP server is a local stdio server that ships inside the Kelroam desktop app. Install the app first ([kelroam.com/download/](https://kelroam.com/download/)), then connect your agent.

## How it connects

Source: [kelroam.com/agents/#how](https://kelroam.com/agents/#how).

The agent starts Kelroam's launcher as a local process and talks to it over standard input and output (an MCP "stdio" server). The launcher lives in your data folder, so its path stays the same across updates.

- Windows, default data folder: `C:\Users\<you>\AppData\Local\Kelroam\Data\bin\aso.cmd`
- Mac: `~/Library/Application Support/Kelroam/Data/bin/aso`. The path has a space in it, so quote it or pass it as one argument.
- Linux, default data folder: `~/.local/share/kelroam/Data/bin/aso` (under `$XDG_DATA_HOME/kelroam/Data` if `XDG_DATA_HOME` is set).

Each agent connects with a **profile** you create in Kelroam under Settings › Agent access. A profile has its own grants (read, write, collect), so you can see which agent did what and limit what it may change. The same screen's Connect button shows the exact command or config for your data folder and profile, with a copy button. Use that, and treat the commands in these files as what to expect.

From a terminal, `aso setup host` prints the same entry for any of these agents (`claude-code`, `codex`, `cursor`, `claude-desktop`, `gemini-cli`, `opencode`, `windsurf`, or `generic` for another host). It only prints: it never reads or changes the agent's files.

## Hosts

| Host | Setup | Tools listed by default |
| --- | --- | --- |
| Claude Code | [claude-code.md](claude-code.md) | Every tool (loads tools when needed) |
| Codex | [codex.md](codex.md) | Every tool (loads tools when needed) |
| Cursor | [cursor.md](cursor.md) | Core group, no output schemas |
| Claude Desktop | [claude-desktop.md](claude-desktop.md) | Core group, no output schemas |
| Gemini CLI | [gemini-cli.md](gemini-cli.md) | Core group, no output schemas |
| OpenCode | [opencode.md](opencode.md) | No published entry; use `aso setup host` |
| Windsurf | [windsurf.md](windsurf.md) | No published entry; use `aso setup host` |
| Any other stdio MCP host | [other-hosts.md](other-hosts.md) | Core group, no output schemas |
| Claude on the web, ChatGPT | [not-supported.md](not-supported.md) | Can't connect (local server) |

## Smaller tool lists for agents that load all of them

Cursor, Claude Desktop, Gemini CLI and many other hosts put every listed tool's definition into the model's context. The entries Kelroam makes for them list the core tools without output schemas (`--tools core --no-output-schemas`), about a fifth of what every tool takes. Name more groups to add them, for example `--tools core,pricing --no-output-schemas`, or use `--tools all` for every tool. Claude Code and Codex load tools when they need them, so their entries list every tool. Grants and results don't change.

Placeholders: `<you>` is your user name on the computer, and `<profile>` is a profile you created in Settings › Agent access.
