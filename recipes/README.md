# Recipes

Kelroam's command line runs the same operations its MCP server offers, so a script can do what an agent does, on a schedule and without a model. These recipes are the ones published on [kelroam.com/agents/scripts/](https://kelroam.com/agents/scripts/) and in the [MCP ASO workflows guide](https://kelroam.com/guides/mcp-aso-workflows/).

| Recipe | What it does | Grants |
| --- | --- | --- |
| [mcp-aso-workflows.md](mcp-aso-workflows.md) | How coding agents work inside Kelroam: tool groups, the dry-run session loop, owner-gated publishing | as each call needs |
| [nightly-check.md](nightly-check.md) | Nightly tracked refresh check | read; collect to resume |
| [export-after-validation.md](export-after-validation.md) | Export after validation | read and write |
| [weekly-digest.md](weekly-digest.md) | Weekly digest to Markdown | read |

## Before you start

- Create a profile for your scripts in Kelroam under Settings › Agent access, for example `scripts`, with just the grants the scripts need. Each script says which. A script runs with that profile's authority, as an agent would; it never handles the profile's token.
- The PowerShell scripts run `aso.cmd` from your data folder: by default `C:\Users\<you>\AppData\Local\Kelroam\Data\bin\aso.cmd`. Pass `-Aso` if yours is elsewhere, and `-AgentProfile` for another profile.
- The Node scripts need Node 20 or later and `kelroam-client.mjs` from the [contract bundle](https://kelroam.com/agents/#contract) in the same folder. Set `KELROAM_ASO` to the launcher (by default `C:\Users\<you>\AppData\Local\Kelroam\Data\bin\aso.cmd` on Windows, `~/Library/Application Support/Kelroam/Data/bin/aso` on macOS, or `~/.local/share/kelroam/Data/bin/aso` on Linux) and, if it isn't `scripts`, `KELROAM_PROFILE` to the profile. In an editor, `kelroam-client.d.mts` and `tool-contracts.d.ts` beside it give every call's input and result types.

Nothing here publishes. The nightly check with `-Commit` or `--commit` is the one recipe that starts work that fetches from the App Store, by resuming a refresh.

## Keys and dry runs

Every write takes an `idempotency_key`. Sending the same key with the same input returns the first result again, marked `receipt.replayed`, instead of writing twice; the same key with different input is refused with `idempotency_conflict`. The scripts here build their keys as `<script>-<date>-<n>`, for example `export-after-validation-2026-12-06-1`, so a second run on the same day replays and the next day's run writes again.

A dry run (`dry_run: true`) checks the call and returns what it would do. It writes nothing and uses up no key, so a script can dry-run with the key it will write with. Reads take no key.

## Many calls at once: `aso call --batch`

`aso call --batch <file>` runs one call per line of a JSON Lines file, in order, on one connection. Each line is `{"op": "<tool>", "input": {...}}`; blank lines are skipped.

```json
{"op":"keywords_list","input":{"project_id":"proj_from_projects_list","country":"AU","limit":25}}
{"op":"draft_validate","input":{"draft_id":"draft_from_drafts_list"}}
```

- It prints one JSON line per input line: the result a single `aso call` prints, with `line` and `op` added. The last line is `{"summary": {...}}` with the counts.
- Each line has the same authority as its own `aso call`: the profile's grants, its own key for a write, and its own dry run. Nothing is retried.
- A line that isn't valid JSON, names an unknown tool or names a command-line-only command gets its own refusal, and the other lines still run. `--stop-on-error` skips the lines after the first failure; they are reported with `"skipped": true`.
- The exit code is 0 when every line succeeded, otherwise the exit code of the first line that failed, as `aso call` would have exited for it.
- A batch holds up to 1,000 lines, 1 MiB per line and 8 MiB in all, and stops sending new lines after 10 minutes.

Use `--batch -` to read the lines from standard input. From Windows PowerShell 5.1, write them to a file instead: text piped to a native command there can arrive changed. The scripts use `[IO.File]::WriteAllLines`, which writes UTF-8 without a byte order mark.

## More

`aso help <tool>` prints any tool's full description and fields. [Compatibility](https://kelroam.com/agents/compatibility/) says what can change between updates.
