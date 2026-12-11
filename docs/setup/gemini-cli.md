# Connect Gemini CLI to Kelroam

Source: [kelroam.com/agents/#gemini-cli](https://kelroam.com/agents/#gemini-cli).

1. Create a profile in Kelroam under Settings › Agent access, for example `gemini-cli`, and press Connect.
2. Under Connect automatically, choose Connect Gemini CLI. Kelroam shows the entry it would add to `~/.gemini/settings.json` (`$GEMINI_CLI_HOME/.gemini/settings.json` when `GEMINI_CLI_HOME` is set) before writing anything. To add it yourself instead, put the server inside that file's `mcpServers`:

### Linux

```json
{
  "mcpServers": {
    "kelroam": {
      "command": "/home/<you>/.local/share/kelroam/Data/bin/aso",
      "args": [
        "mcp",
        "--profile",
        "gemini-cli",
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
        "gemini-cli",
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
        "gemini-cli",
        "--tools",
        "core",
        "--no-output-schemas"
      ]
    }
  }
}
```

3. Start a new Gemini CLI session and ask it to call `workspace_describe`.

Gemini CLI itself needs a Gemini Code Assist Standard or Enterprise license, or a paid Gemini API or Vertex AI key. Google moved free individual access and Google AI Pro and Ultra plans from Gemini CLI to Antigravity CLI on June 18, 2026, as the [Gemini CLI README](https://github.com/google-gemini/gemini-cli) states. Check Google's current terms before you set it up.

This entry lists the core tools without output schemas (`--tools core --no-output-schemas`), because this host puts every listed tool's definition into the model's context. To add a group, put it after `core`, for example `"core,pricing"`. For every tool, remove `"--tools", "core"`. Grants and results don't change.

Replace `<you>` with your own user name. In Kelroam, Settings › Agent access › Connect shows the exact command or config for your data folder and profile, with a copy button: use that, and treat the commands here as what to expect.

`aso setup host` prints the same entry from a terminal. It only prints: it never reads or changes the agent's files.

### Linux

```sh
"$HOME/.local/share/kelroam/Data/bin/aso" setup host --host gemini-cli --profile gemini-cli
```

### macOS

```sh
"$HOME/Library/Application Support/Kelroam/Data/bin/aso" setup host --host gemini-cli --profile gemini-cli
```

### Windows (PowerShell)

```powershell
& "C:\Users\<you>\AppData\Local\Kelroam\Data\bin\aso.cmd" setup host --host gemini-cli --profile gemini-cli
```
