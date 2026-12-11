# Connect Claude Code to Kelroam

Source: [kelroam.com/agents/#claude-code](https://kelroam.com/agents/#claude-code).

1. In Kelroam, open Settings › Agent access and create a profile, for example `claude-code`.
2. Press Connect beside it and copy the add command. It looks like this:

### Linux

```sh
claude mcp add --scope user --transport stdio kelroam -- "$HOME/.local/share/kelroam/Data/bin/aso" mcp --profile claude-code
```

### macOS

```sh
claude mcp add --scope user --transport stdio kelroam -- "$HOME/Library/Application Support/Kelroam/Data/bin/aso" mcp --profile claude-code
```

### Windows

```sh
claude mcp add --scope user --transport stdio kelroam -- cmd /c C:\Users\<you>\AppData\Local\Kelroam\Data\bin\aso.cmd mcp --profile claude-code
```

3. Run it in a terminal, then check it with `claude mcp list`. The server should show as connected.
4. Start a new session and ask Claude to call `workspace_describe`.

Claude Code loads tools when it needs them, so this entry lists every tool.

Kelroam also serves task prompts (research keywords, draft metadata, localize, check a submission and more). In Claude Code they appear as slash commands, for example `/mcp__kelroam__draft-metadata`.

Replace `<you>` with your own user name. In Kelroam, Settings › Agent access › Connect shows the exact command or config for your data folder and profile, with a copy button: use that, and treat the commands here as what to expect.

`aso setup host` prints the same entry from a terminal. It only prints: it never reads or changes the agent's files.

### Linux

```sh
"$HOME/.local/share/kelroam/Data/bin/aso" setup host --host claude-code --profile claude-code
```

### macOS

```sh
"$HOME/Library/Application Support/Kelroam/Data/bin/aso" setup host --host claude-code --profile claude-code
```

### Windows (PowerShell)

```powershell
& "C:\Users\<you>\AppData\Local\Kelroam\Data\bin\aso.cmd" setup host --host claude-code --profile claude-code
```
