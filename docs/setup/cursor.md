# Connect Cursor to Kelroam

Source: [kelroam.com/agents/#cursor](https://kelroam.com/agents/#cursor).

1. Create a profile in Kelroam under Settings › Agent access, for example `cursor`.
2. In Cursor, open its MCP settings and add a server, or edit `~/.cursor/mcp.json`. The entry uses the same launcher:

### Linux

```json
{
  "mcpServers": {
    "kelroam": {
      "command": "/home/<you>/.local/share/kelroam/Data/bin/aso",
      "args": [
        "mcp",
        "--profile",
        "cursor",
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
        "cursor",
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
        "cursor",
        "--tools",
        "core",
        "--no-output-schemas"
      ]
    }
  }
}
```

3. Save, then check that the server shows as running in Cursor's MCP settings.
4. Ask the agent to call `workspace_describe`.

This entry lists the core tools without output schemas (`--tools core --no-output-schemas`), because this host puts every listed tool's definition into the model's context. To add a group, put it after `core`, for example `"core,pricing"`. For every tool, remove `"--tools", "core"`. Grants and results don't change.

Replace `<you>` with your own user name. In Kelroam, Settings › Agent access › Connect shows the exact command or config for your data folder and profile, with a copy button: use that, and treat the commands here as what to expect.

`aso setup host` prints the same entry from a terminal. It only prints: it never reads or changes the agent's files.

### Linux

```sh
"$HOME/.local/share/kelroam/Data/bin/aso" setup host --host cursor --profile cursor
```

### macOS

```sh
"$HOME/Library/Application Support/Kelroam/Data/bin/aso" setup host --host cursor --profile cursor
```

### Windows (PowerShell)

```powershell
& "C:\Users\<you>\AppData\Local\Kelroam\Data\bin\aso.cmd" setup host --host cursor --profile cursor
```
