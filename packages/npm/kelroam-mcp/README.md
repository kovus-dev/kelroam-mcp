# kelroam-mcp

An open launcher for the Kelroam MCP server. Kelroam is a desktop app for App Store Optimization, for iOS developers, on Windows, macOS and Linux. Its MCP server is a local stdio server that ships inside the app; this launcher finds it and starts it with one command.

- **With the Kelroam app installed**, `kelroam-mcp --profile <name>` runs the app's launcher as `aso mcp --profile <name>`, passing your other arguments, stdin, stdout, stderr, the exit code and signals straight through. Create the profile first in Kelroam under Settings › Agent access.
- **Without the app**, it runs a small stdio MCP server that lists Kelroam's tools (names, titles and summaries from the bundled [tool catalogue](data/tools.json)) so hosts and MCP directories can see them. Every tool call returns an error that says Kelroam isn't installed, with links to [download it](https://kelroam.com/download/) and [connect an agent](https://kelroam.com/agents/). The catalogue records no input schemas, so each listed tool accepts any object.

No dependencies, Node 18 or later. The launcher makes no network requests and writes nothing; it logs to stderr only.

## Use it

From a clone of [kovus-dev/kelroam-mcp](https://github.com/kovus-dev/kelroam-mcp):

```sh
node packages/npm/kelroam-mcp/bin/kelroam-mcp.js --profile claude-code
```

For example, in Claude Code:

```sh
claude mcp add --scope user --transport stdio kelroam -- node /path/to/kelroam-mcp/packages/npm/kelroam-mcp/bin/kelroam-mcp.js --profile claude-code
```

This package isn't published to npm. Run it from a copy of the repository as shown above, and don't install a `kelroam-mcp` package from npm: it isn't ours.

Options such as `--tools core,pricing`, `--no-output-schemas` and `--root <data folder>` go to `aso mcp` unchanged. Without the app, `--tools` limits the tool list the same way.

| Option | What it does |
| --- | --- |
| `--aso <path>` | The launcher to run: `<data folder>/bin/aso`, or `<data folder>\bin\aso.cmd` on Windows. Also read from the `KELROAM_ASO` environment variable. |
| `--list-only` | Serve the tool list even when the app is installed. |
| `--help`, `--version` | Show help or the launcher version. |
| `--` | Pass every argument after it to `aso mcp` unchanged. |

## Where it looks for the app

In this order:

1. `--aso <path>`, then the `KELROAM_ASO` environment variable. A path given here that doesn't exist is an error.
2. The launcher in the data folder passed with `--root`.
3. The launcher in the data folder Kelroam records in `data-folder.json` in its install folder, if you moved the data folder.
4. The launcher in the default data folder:
   - Windows: `%LOCALAPPDATA%\Kelroam\Data\bin\aso.cmd`
   - macOS: `~/Library/Application Support/Kelroam/Data/bin/aso`
   - Linux: `~/.local/share/kelroam/Data/bin/aso` (under `$XDG_DATA_HOME/kelroam/Data` if `XDG_DATA_HOME` is set)

If none exists, it serves the tool list only.

On Windows, `aso.cmd` runs through `cmd.exe` with every argument quoted, so paths with spaces work. Arguments containing double quotes or line breaks are refused, since a batch file can't pass them on safely.

## Tests

```sh
node --test packages/npm/kelroam-mcp/test/launcher.test.mjs
```

The bundled `data/tools.json` is a copy of the repository's [data/tools.json](https://github.com/kovus-dev/kelroam-mcp/blob/main/data/tools.json); refresh it with `node scripts/sync-launcher-catalogue.mjs`.

## License

The launcher is MIT licensed ([LICENSE](LICENSE)). The Kelroam app, including its MCP server and `aso` command line, is proprietary and not covered by this license; see [NOTICE.md](https://github.com/kovus-dev/kelroam-mcp/blob/main/NOTICE.md).
