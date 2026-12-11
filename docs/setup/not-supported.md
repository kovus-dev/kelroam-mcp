# Hosts that can't connect, agents without MCP, and troubleshooting

Source: [kelroam.com/agents/#not-supported](https://kelroam.com/agents/#not-supported).

## Claude on the web and ChatGPT

These can't connect. They reach MCP servers on the internet, and Kelroam's server runs on your computer, beside your data, as a local stdio process. Use Claude Code, Codex, Cursor, Claude Desktop, Gemini CLI or another MCP host on the same computer instead.

## Agents without MCP

An agent that can run commands can use the same operations through the command line. Each command prints one JSON document:

### Linux (bash/zsh)

```sh
export ASO_PROFILE=codex
"$HOME/.local/share/kelroam/Data/bin/aso" workspace describe
"$HOME/.local/share/kelroam/Data/bin/aso" tools
"$HOME/.local/share/kelroam/Data/bin/aso" help keywords_add
```

### macOS (zsh)

```sh
export ASO_PROFILE=codex
"$HOME/Library/Application Support/Kelroam/Data/bin/aso" workspace describe
"$HOME/Library/Application Support/Kelroam/Data/bin/aso" tools
"$HOME/Library/Application Support/Kelroam/Data/bin/aso" help keywords_add
```

### Windows (PowerShell)

```powershell
$env:ASO_PROFILE = 'codex'
& "C:\Users\<you>\AppData\Local\Kelroam\Data\bin\aso.cmd" workspace describe
& "C:\Users\<you>\AppData\Local\Kelroam\Data\bin\aso.cmd" tools
& "C:\Users\<you>\AppData\Local\Kelroam\Data\bin\aso.cmd" help keywords_add
```

`aso tools` prints a short list of the tools by group, one line each; add `--group pricing` for one group or `--json` for JSON. `aso help` has every tool's full description. For scripts, see [recipes/](../../recipes/).

## If it doesn't connect

- Run `aso doctor --profile <profile>` with the launcher above. It checks the connection without starting anything.
- After a Kelroam update, restart agent sessions that were already open, so they use the new version.
- Still stuck? Write to support@kelroam.com or see [kelroam.com/support/](https://kelroam.com/support/).
