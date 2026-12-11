# Connect Codex to Kelroam

Source: [kelroam.com/agents/#codex](https://kelroam.com/agents/#codex).

1. Create a profile in Kelroam under Settings › Agent access, for example `codex`, and press Connect.
2. Copy and run the add command:

### Linux

```sh
codex mcp add kelroam -- "$HOME/.local/share/kelroam/Data/bin/aso" mcp --profile codex
```

### macOS

```sh
codex mcp add kelroam -- "$HOME/Library/Application Support/Kelroam/Data/bin/aso" mcp --profile codex
```

### Windows

```sh
codex mcp add kelroam -- cmd /c C:\Users\<you>\AppData\Local\Kelroam\Data\bin\aso.cmd mcp --profile codex
```

3. Check it with `codex mcp get kelroam --json`.
4. Open a new Codex session and ask it to call `workspace_describe`.

Codex keeps its settings in its own home folder. If you use more than one Codex home, add the server to each one.

Codex loads tools when it needs them, so this entry lists every tool. A dedicated `codex` profile keeps Codex's drafts and research runs separate from other agents in Kelroam's record of who did what.

Replace `<you>` with your own user name. In Kelroam, Settings › Agent access › Connect shows the exact command or config for your data folder and profile, with a copy button: use that, and treat the commands here as what to expect.

`aso setup host` prints the same entry from a terminal. It only prints: it never reads or changes the agent's files.

### Linux

```sh
"$HOME/.local/share/kelroam/Data/bin/aso" setup host --host codex --profile codex
```

### macOS

```sh
"$HOME/Library/Application Support/Kelroam/Data/bin/aso" setup host --host codex --profile codex
```

### Windows (PowerShell)

```powershell
& "C:\Users\<you>\AppData\Local\Kelroam\Data\bin\aso.cmd" setup host --host codex --profile codex
```
