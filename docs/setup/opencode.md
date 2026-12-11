# Connect OpenCode to Kelroam

Source: [kelroam.com/agents/#how](https://kelroam.com/agents/#how) and [#other-hosts](https://kelroam.com/agents/#other-hosts).

kelroam.com does not publish an OpenCode-specific config file or entry, so none is given here. Two published routes cover it:

1. **Ask Kelroam for the entry.** Create a profile in Kelroam under Settings › Agent access, then run `aso setup host` with `--host opencode`. It prints the entry for OpenCode and never reads or changes OpenCode's files. Replace `<profile>` with the profile you created.

### Linux

```sh
"$HOME/.local/share/kelroam/Data/bin/aso" setup host --host opencode --profile <profile>
```

### macOS

```sh
"$HOME/Library/Application Support/Kelroam/Data/bin/aso" setup host --host opencode --profile <profile>
```

### Windows (PowerShell)

```powershell
& "C:\Users\<you>\AppData\Local\Kelroam\Data\bin\aso.cmd" setup host --host opencode --profile <profile>
```

2. **Use the generic stdio entry.** Any host that can run a local (stdio) MCP server can use the [other MCP hosts](other-hosts.md) entry: the launcher as the command, and `mcp --profile <profile>` as the arguments.

Then start a new session and ask the agent to call `workspace_describe`.

Replace `<you>` with your own user name.
