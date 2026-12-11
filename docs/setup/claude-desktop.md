# Connect Claude Desktop to Kelroam

Source: [kelroam.com/agents/#claude-desktop](https://kelroam.com/agents/#claude-desktop).

1. Create a profile in Kelroam under Settings › Agent access, for example `claude-desktop`.
2. In Claude Desktop, open Settings › Developer › Edit Config. That opens `claude_desktop_config.json` (under `%APPDATA%\Claude\` on Windows, `~/Library/Application Support/Claude/` on macOS, or `~/.config/Claude/` on Linux).
3. Add the server inside `mcpServers`:

### Linux

```json
{
  "mcpServers": {
    "kelroam": {
      "command": "/home/<you>/.local/share/kelroam/Data/bin/aso",
      "args": [
        "mcp",
        "--profile",
        "claude-desktop",
        "--tools",
        "core",
        "--no-output-schemas"
      ]
    }
  }
}
```

### macOS

```json
{
  "mcpServers": {
    "kelroam": {
      "command": "/Users/<you>/Library/Application Support/Kelroam/Data/bin/aso",
      "args": [
        "mcp",
        "--profile",
        "claude-desktop",
        "--tools",
        "core",
        "--no-output-schemas"
      ]
    }
  }
}
```

### Windows

```json
{
  "mcpServers": {
    "kelroam": {
      "command": "cmd",
      "args": [
        "/c",
        "C:\\Users\\<you>\\AppData\\Local\\Kelroam\\Data\\bin\\aso.cmd",
        "mcp",
        "--profile",
        "claude-desktop",
        "--tools",
        "core",
        "--no-output-schemas"
      ]
    }
  }
}
```

4. Quit Claude Desktop completely and open it again. In the message box, open the "Add files, connectors, and more" menu, then Connectors, to see `kelroam` and its tools.

In Kelroam, Connect › Connect Claude Desktop adds the same entry for you, after showing it.

This entry lists the core tools without output schemas (`--tools core --no-output-schemas`), because this host puts every listed tool's definition into the model's context. To add a group, put it after `core`, for example `"core,pricing"`. For every tool, remove `"--tools", "core"`. Grants and results don't change.

Replace `<you>` with your own user name. In Kelroam, Settings › Agent access › Connect shows the exact command or config for your data folder and profile, with a copy button: use that, and treat the commands here as what to expect.

`aso setup host` prints the same entry from a terminal. It only prints: it never reads or changes the agent's files.

### Linux

```sh
"$HOME/.local/share/kelroam/Data/bin/aso" setup host --host claude-desktop --profile claude-desktop
```

### macOS

```sh
"$HOME/Library/Application Support/Kelroam/Data/bin/aso" setup host --host claude-desktop --profile claude-desktop
```

### Windows (PowerShell)

```powershell
& "C:\Users\<you>\AppData\Local\Kelroam\Data\bin\aso.cmd" setup host --host claude-desktop --profile claude-desktop
```
