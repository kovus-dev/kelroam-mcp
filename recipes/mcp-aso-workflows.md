# MCP ASO workflows for coding agents

Source: [kelroam.com/guides/mcp-aso-workflows/](https://kelroam.com/guides/mcp-aso-workflows/) and [kelroam.com/agents/#first-calls](https://kelroam.com/agents/#first-calls).

How Claude Code, Codex and Cursor work inside Kelroam's local stdio MCP server: context-budgeted tool groups, dry-run safety, owner-gated publishing and the built-in task prompts.

## Contract and safety model

Kelroam exposes its local workspace over standard input and output (stdio MCP). Because the server runs on your own machine beside your SQLite workspace, credentials never leave your computer and every external App Store Connect write stays gated behind your explicit review in the desktop app.

- **Three closed profile grants:** `read` (inspect workspace records), `write` (save local drafts, notes and proposals) and `collect` (fetch public App Store or authorized App Store Connect reads). No agent receives a publish grant.
- **Dry-run and idempotency first:** collection and mutation tools accept `dry_run: true` and an `idempotency_key` so agents preview request budgets and changes before committing them.
- **Contract check at the start:** every session starts with `workspace_describe`, which returns the API version and catalogue hash, matching the downloadable [contract bundle](https://kelroam.com/agents/#contract).

## Tool groups and context budgets

Loading every tool definition with output schemas into a host that doesn't perform deferred tool search consumes context window before the first question. Kelroam partitions its catalogue into named groups so each host loads what it needs. The groups and their tools are in [docs/tools.md](../docs/tools.md).

Pass `--tools core --no-output-schemas` to expose the core tools at roughly a fifth of the full catalogue footprint, combine groups like `--tools core,pricing`, or pass `--tools granted` so the server advertises the tools allowed by the profile's grants.

## Workflow patterns by host

### Claude Code: full catalogue and slash-command prompts

Claude Code defers tool schema loading until needed, so registering the full catalogue keeps startup lean while exposing every group. The built-in task prompts appear as slash commands (for example `/mcp__kelroam__draft-metadata`). Setup: [docs/setup/claude-code.md](../docs/setup/claude-code.md).

### Codex: full catalogue with dry-run planning

Codex also loads tools on demand. Pair `codex mcp add` with a dedicated `codex` profile so your audit trail distinguishes Codex's drafts and research runs from other agents. Setup: [docs/setup/codex.md](../docs/setup/codex.md).

### Cursor: slim core profile for tight context windows

Cursor places registered MCP tool definitions straight into context. Register the core group without output schemas in `~/.cursor/mcp.json`, and add extra groups such as `core,screenshots` when working in that area. Setup: [docs/setup/cursor.md](../docs/setup/cursor.md).

## The five-call session loop

Whether an agent runs interactively or from a script, reliable sessions follow the same bounded sequence: learn the workspace, find the app, read what is there, plan before changing anything, and wait for work to finish. The arguments below are what the agent sends. None carries `workspace_id`: a call without it is served by the session's own workspace. The IDs ending in `_from_…` stand in for the ones the earlier calls return.

1. `workspace_describe`: Who you are and what is there: the workspace, your profile's grants, the projects, any jobs and up to three next steps.

   ```json
   {}
   ```

   Check the profile's grants before writing anything. A call without the grant is refused with forbidden and details.granted.

2. `projects_list`: Find the app by name. Each project row carries its project_id.

   ```json
   {
     "query": "Trip Notes",
     "limit": 5
   }
   ```

   Use the row's project_id (here proj_from_projects_list) in the calls that follow.

3. `keywords_list`: Read the app's tracked keywords for one market, compact rows only.

   ```json
   {
     "project_id": "proj_from_projects_list",
     "country": "AU",
     "tracked": true,
     "view": "compact",
     "limit": 25
   }
   ```

   When page.next_cursor isn't null there are more rows: send the same input with cursor set to it.

4. `research_start`: Plan one bounded search as a dry run. A dry run never fetches anything and doesn't use up the key.

   ```json
   {
     "project_id": "proj_from_projects_list",
     "idempotency_key": "first-calls-2026-12-06-1",
     "dry_run": true,
     "operations": [
       {
         "op": "search",
         "country": "AU",
         "keyword_language": "en",
         "term": "trip journal",
         "limit": 100
       }
     ]
   }
   ```

   If the plan fits, send the same input without dry_run and with the same key. It returns data.job_id; sending it again returns the same job instead of starting a second one.

5. `job_wait`: Wait up to 18 seconds for the job to change state, without polling job_get in a loop.

   ```json
   {
     "job_ids": [
       "job_from_research_start"
     ],
     "wait_seconds": 18
   }
   ```

   ended_by says why it returned. While active_count is above 0, call it again.

From a terminal the same arguments go in a file: `aso call keywords_list --input args.json`. For many calls in a row, or a script that runs on a schedule, see [the recipes](README.md).

## Task prompts

Once connected, the server offers a task prompt for each everyday job (research keywords, draft metadata, localize, check a submission and more). Each takes the app (by project name or numeric Apple ID) and at most one more value, and carries the step-by-step guide for that job, so the agent follows the same evidence, dry-run and attribution rules as the desktop app. In Claude Code they appear as slash commands. In any other host, ask for the task in plain words and name the app; the agent can read the same guides from the server.

The full list of prompts, with their arguments and how many there are, is on [kelroam.com/agents/#prompts](https://kelroam.com/agents/#prompts).

An agent works within the grants its profile has. Publishing stays with you.
