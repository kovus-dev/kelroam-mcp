# Connect any other MCP host to Kelroam

Source: [kelroam.com/agents/#other-hosts](https://kelroam.com/agents/#other-hosts).

Any host that can run a local (stdio) MCP server can use the same launcher. In Kelroam, press Connect beside a profile and choose **Other host**: it shows the name, type, command and arguments for your data folder and profile, each with a copy button. On Windows they look like this:

- Name: `kelroam`
- Type: `stdio` (a local command)
- Command: `cmd`
- Arguments: `/c`, `C:\Users\<you>\AppData\Local\Kelroam\Data\bin\aso.cmd`, `mcp`, `--profile`, `<profile>`

On Linux (`/home/<you>/.local/share/kelroam/Data/bin/aso`) and macOS (`/Users/<you>/Library/Application Support/Kelroam/Data/bin/aso`), the command is the launcher itself and the arguments are `mcp`, `--profile`, `<profile>`.

## One-line command

For a host that asks for the whole command on one line:

### Linux

```sh
"$HOME/.local/share/kelroam/Data/bin/aso" mcp --profile <profile> --tools core --no-output-schemas
```

### macOS

```sh
"$HOME/Library/Application Support/Kelroam/Data/bin/aso" mcp --profile <profile> --tools core --no-output-schemas
```

### Windows

```sh
cmd /c "C:\Users\<you>\AppData\Local\Kelroam\Data\bin\aso.cmd" mcp --profile <profile> --tools core --no-output-schemas
```

## `mcpServers` entry

For a host whose settings file has an `mcpServers` list:

### Linux

```json
{
  "mcpServers": {
    "kelroam": {
      "command": "/home/<you>/.local/share/kelroam/Data/bin/aso",
      "args": [
        "mcp",
        "--profile",
        "<profile>",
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
        "<profile>",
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
        "<profile>",
        "--tools",
        "core",
        "--no-output-schemas"
      ]
    }
  }
}
```

The entry holds no token: the launcher reads the profile's credential on your computer. It lists the core tools without output schemas; drop `--tools core --no-output-schemas` if the host loads tools only when it needs them. Restart the host, then ask the agent to call `workspace_describe`.

Replace `<you>` with your own user name and `<profile>` with the profile you created in Settings › Agent access.

`aso setup host --host generic` prints the same entry from a terminal. It only prints: it never reads or changes the agent's files.

### Linux

```sh
"$HOME/.local/share/kelroam/Data/bin/aso" setup host --host generic --profile <profile>
```

### macOS

```sh
"$HOME/Library/Application Support/Kelroam/Data/bin/aso" setup host --host generic --profile <profile>
```

### Windows (PowerShell)

```powershell
& "C:\Users\<you>\AppData\Local\Kelroam\Data\bin\aso.cmd" setup host --host generic --profile <profile>
```
