# Kelroam MCP

Kelroam is a desktop app for App Store Optimization, for iOS developers, on Windows, macOS and Linux. It includes a local App Store Connect MCP server, so a coding agent such as Claude Code, Codex, Cursor, Claude Desktop or Gemini CLI can research keywords, compare competitors and draft App Store listings inside your Kelroam workspace. Agents never publish. An agent can prepare a plan for an App Store Connect or Apple Ads change, and you review and run it yourself from the Outbox in the desktop app. Apple Ads changes have Outbox plans of their own, with their own review and confirmation.

**What this repository is:** documentation, host configurations, recipes and a Claude Code skill for Kelroam's MCP server, an [open launcher](#open-launcher) that starts the server, a [Claude Code plugin](#claude-code-plugin), plus an [App Store listing check](#app-store-listing-check-no-kelroam-needed) skill that works without Kelroam. It contains no app source code. The MCP server ships inside the closed-source Kelroam desktop app, so the rest of this repository needs the app installed.

**Web-only chat apps can't connect.** The server is a local stdio process that runs on your computer, beside your data. Claude on the web and ChatGPT reach MCP servers on the internet, so they can't reach it. Use a host that runs local MCP servers on the same computer.

## App Store listing check (no Kelroam needed)

[skills/app-store-listing-check/](skills/app-store-listing-check/SKILL.md) is an agent skill with a small Node script and no dependencies. It checks an app name, subtitle, keyword field, promotional text, description and What's New against the limits Apple documents, counting characters and UTF-8 bytes. It flags words repeated across the name, subtitle and keywords, singular and plural duplicates, spaces after commas in the keyword field, and unused space. It checks text against documented limits and doesn't look up keyword popularity or ranks.

To install just the listing check with the [Skills CLI](https://github.com/vercel-labs/skills), run this in your project and choose your coding agent when prompted.

```sh
npx skills add kovus-dev/kelroam-mcp --skill app-store-listing-check
```

The listing check runs locally without a Kelroam account or the desktop app. For a published app, you can also [check a public search phrase in 12 countries](https://kelroam.com/tools/app-rank-checker/). That separate browser tool sends your app lookup and phrase to Apple. Keep private drafts in the local check.

For multilingual keywords, the checker shows both characters and UTF-8 bytes. In a [save test on one app](https://kelroam.com/guides/app-store-character-limits/#utf8-bytes), App Store Connect accepted 32 fields over 100 bytes. That result tells us which fields saved. How much text Apple indexed remains unknown.

To install it for Claude Code, install the [Claude Code plugin](#claude-code-plugin), or copy the folder into your personal skills folder:

```sh
git clone --depth 1 https://github.com/kovus-dev/kelroam-mcp.git
mkdir -p ~/.claude/skills
cp -R kelroam-mcp/skills/app-store-listing-check ~/.claude/skills/
```

In Windows PowerShell, replace the last two lines with:

```powershell
New-Item -ItemType Directory -Force "$HOME\.claude\skills" | Out-Null
Copy-Item -Recurse kelroam-mcp\skills\app-store-listing-check "$HOME\.claude\skills\"
```

To use it in one project, copy the folder into that project's `.claude/skills/` instead. Claude Code picks up a new skill in a running session; if it doesn't appear, run `/reload-skills`. Then ask Claude to check your listing, or type `/app-store-listing-check`. Where skills load from: [Claude Code skills docs](https://code.claude.com/docs/en/skills).

The script also runs without an agent, on Node 18 or later:

```sh
node skills/app-store-listing-check/scripts/check-listing.mjs --name "Trip Notes" --subtitle "Travel journal" --keywords "itinerary,packing list"
```

## What the MCP server does

- **Tools in named groups**, with a `core` group for everyday research, drafts and reads. The [tool reference](docs/tools.md) lists every tool with its group and grant, and counts them per group. It is generated from [data/tools.json](data/tools.json), which is read from [kelroam.com/agents/#tools](https://kelroam.com/agents/#tools) and names the tool contract API version it covers.
- **Research:** tracked keywords, search observations, competitors and their listing changes, rank and rating movements, weekly digests and App Store analytics from your saved records.
- **Drafts:** metadata drafts, validation against Apple's limits, exports, screenshot designs, pricing plans, custom product page and in-app event plans.
- **Collection jobs:** bounded App Store searches and App Store Connect reads as durable jobs, which an agent can plan with a dry run before starting.
- **Publishing plans:** frozen plans for the owner to review and run from the desktop app's Outbox. An agent prepares; you publish.
- **Task prompts:** built-in prompts for everyday jobs (research keywords, draft metadata, localize, check a submission and more). In Claude Code they appear as slash commands.

## Safety model

- Each agent connects with a **profile** you create in Kelroam under Settings › Agent access.
- A profile has up to three grants: `read` (inspect workspace records), `write` (save local drafts, notes and proposals) and `collect` (fetch public App Store data or authorized App Store Connect reads). **No agent receives a publish grant.**
- Writes and collection calls accept `dry_run: true` and an `idempotency_key`, so an agent previews a change or a request budget before committing it, and a repeated call replays the first result instead of writing twice.
- An agent with the `write` grant can prepare App Store Connect plans (`publish_*_plan_create`) and Apple Ads plans (`ads_draft_plan_create` for paused drafts, `ads_live_change_plan_create` for status and budget changes). No tool runs a plan. The owner reviews it in the desktop app's Outbox and confirms it in a system dialog; Apple Ads plans have their own Outbox review and confirmation.
- The host config holds no token: the launcher reads the profile's credential on your computer, and credentials stay on your computer.

## Requirements

- The Kelroam desktop app, installed from [kelroam.com/download/](https://kelroam.com/download/):
  - Windows: 64-bit Windows 10 or later on an x64 processor. The Windows installer is unsigned, so your browser and Windows each warn you before it runs; the download page explains what you'll see and lists each file's SHA-256 to check.
  - macOS: macOS 12 (Monterey) or later, on Apple Silicon or Intel.
  - Linux: 64-bit x64, as a Debian package (Debian, Ubuntu) or an AppImage, with a Secret Service keyring (GNOME Keyring, KDE Wallet or KeePassXC). Neither file is signed in a way your system checks, so check the SHA-256 on the download page before the first install.
- A Kelroam license or trial. Kelroam is paid software: US$19 a month or US$99 a year ([pricing](https://kelroam.com/pricing/)). The 14-day free trial needs no card; start it in the app under Settings › Licence.
- An MCP host that runs local (stdio) servers on the same computer.

## Quick start

1. Install Kelroam and start the trial in Settings › Licence.
2. In Kelroam, open Settings › Agent access and create a profile for your agent, for example `claude-code`.
3. Press **Connect** beside the profile and copy the command or config it shows. For Claude Code on macOS it looks like this:

   ```sh
   claude mcp add --scope user --transport stdio kelroam -- "$HOME/Library/Application Support/Kelroam/Data/bin/aso" mcp --profile claude-code
   ```

4. Start a new agent session and ask it to call `workspace_describe`. It should answer with your workspace and the profile you chose.

Other hosts and operating systems: see [docs/setup/](docs/setup/).

## Open launcher

[packages/npm/kelroam-mcp/](packages/npm/kelroam-mcp/README.md) is an MIT-licensed launcher with no dependencies (Node 18 or later) that starts Kelroam's MCP server with one command on any operating system:

```sh
node packages/npm/kelroam-mcp/bin/kelroam-mcp.js --profile <name>
```

- **With the app installed**, it finds the `aso` launcher in your data folder and runs `aso mcp --profile <name>`, passing your other arguments, stdin, stdout, the exit code and signals straight through. Create the profile first in Settings › Agent access.
- **Without the app**, it only lists Kelroam's tools, from [data/tools.json](data/tools.json), so MCP directories and hosts can see them. Every tool call returns an error that says Kelroam isn't installed and links to the download and setup pages.

It isn't published to npm. Run it from a copy of this repository as shown above, and don't install a `kelroam-mcp` package from npm: it isn't ours. The [Dockerfile](Dockerfile) runs it in a container for MCP directories; the app isn't in the image, so there it only lists the tools.

## Claude Code plugin

This repository is also a Claude Code plugin marketplace with one plugin, `kelroam`. It installs both skills ([kelroam-aso](skills/kelroam-aso/SKILL.md) and [app-store-listing-check](skills/app-store-listing-check/SKILL.md)) and a `kelroam` MCP server entry that runs the open launcher with the profile `claude-code`. In a Claude Code session:

```
/plugin marketplace add kovus-dev/kelroam-mcp
/plugin install kelroam@kelroam
```

On Claude Code 2.1.275 or later, one line does both: `/plugin install kelroam --marketplace kovus-dev/kelroam-mcp`.

- The MCP entry needs Node 18 or later on your `PATH` and a Kelroam profile named `claude-code`: create it in Kelroam under Settings › Agent access before you start a session. Without the app, the entry only lists the tools.
- Plugin skills are namespaced, for example `/kelroam:app-store-listing-check`.
- If you already added Kelroam with `claude mcp add`, you'll have two Kelroam servers. Keep one: remove the other with `claude mcp remove kelroam`, or disable the plugin's server in `/mcp`.

## Setup by host

| Host | Guide |
| --- | --- |
| Claude Code | [docs/setup/claude-code.md](docs/setup/claude-code.md) |
| Codex | [docs/setup/codex.md](docs/setup/codex.md) |
| Cursor | [docs/setup/cursor.md](docs/setup/cursor.md) |
| Claude Desktop | [docs/setup/claude-desktop.md](docs/setup/claude-desktop.md) |
| Gemini CLI | [docs/setup/gemini-cli.md](docs/setup/gemini-cli.md) |
| OpenCode | [docs/setup/opencode.md](docs/setup/opencode.md) |
| Windsurf | [docs/setup/windsurf.md](docs/setup/windsurf.md) |
| Any other stdio MCP host | [docs/setup/other-hosts.md](docs/setup/other-hosts.md) |
| Claude on the web, ChatGPT, agents without MCP, troubleshooting | [docs/setup/not-supported.md](docs/setup/not-supported.md) |

Each guide has commands or JSON for Windows, macOS and Linux, taken from [kelroam.com/agents/](https://kelroam.com/agents/).

## Tool groups

Hosts that put every tool's definition into the model's context (Cursor, Claude Desktop, Gemini CLI and many others) get the core group without output schemas by default: `--tools core --no-output-schemas`. Add groups with `--tools core,pricing`, list every tool with `--tools all`, or list the tools a profile's grants allow with `--tools granted`. Claude Code and Codex load tools when they need them, so their entries list every tool.

| Group | What it covers |
| --- | --- |
| `core` | Everyday research, drafts and reads |
| `research` | Projects, competitors, targeting and analytics |
| `metadata` | Versions, release markers and the submission check |
| `files` | Imports and exports |
| `workflow` | In-app AI runs and their proposals |
| `publishing` | Plans for the owner to review and run |
| `pricing` | Price snapshots, plans and reads |
| `screenshots` | Designs and PNG exports |
| `ads` | Apple Ads campaign reports, eligibility, bid references and paused drafts |
| `sync` | Opt-in TLS 1.3 remote forwarding diagnostics |

The full list, with each tool's grant: [docs/tools.md](docs/tools.md).

## Also in this repository

- [recipes/](recipes/): the scripts and workflows Kelroam publishes, in PowerShell and Node, plus the five-call session loop.
- [skills/kelroam-aso/](skills/kelroam-aso/SKILL.md): a Claude Code skill for running an ASO pass with the Kelroam tools. Copy the `kelroam-aso` folder into `~/.claude/skills/` or your project's `.claude/skills/`.
- [skills/app-store-listing-check/](skills/app-store-listing-check/SKILL.md): the listing check above, which works without Kelroam. Its tests run with `node --test skills/app-store-listing-check/test/`.
- [data/tools.json](data/tools.json) and [scripts/generate-tools-doc.mjs](scripts/generate-tools-doc.mjs): the tool data and the script that writes `docs/tools.md` (`node scripts/generate-tools-doc.mjs`). After a Kelroam release that changes the tools, `node scripts/update-tools.mjs <tools.generated.json>` rewrites the data, the launcher's copy and the reference together.
- [packages/npm/kelroam-mcp/](packages/npm/kelroam-mcp/README.md): the [open launcher](#open-launcher).
- [packages/](packages/): placeholder `kelroam` packages for npm and PyPI and a `kelroam-mcp` package for PyPI. They don't contain the server. Running them prints where to get it and exits.
- [.claude-plugin/](.claude-plugin/): the [Claude Code plugin](#claude-code-plugin) and marketplace manifests.

To test the launcher, listing checker and skill discovery, run `npm ci` and then `npm test` from the repository root. Only the discovery tests need the YAML package.

## Links

- Agent guide: [kelroam.com/agents/](https://kelroam.com/agents/)
- Compatibility (what can change between updates): [kelroam.com/agents/compatibility/](https://kelroam.com/agents/compatibility/)
- Scripts: [kelroam.com/agents/scripts/](https://kelroam.com/agents/scripts/)
- MCP ASO workflows guide: [kelroam.com/guides/mcp-aso-workflows/](https://kelroam.com/guides/mcp-aso-workflows/)
- Download: [kelroam.com/download/](https://kelroam.com/download/)
- Pricing: [kelroam.com/pricing/](https://kelroam.com/pricing/)
- Support: support@kelroam.com

Kelroam is made by [Kovus](https://kovus.dev/). The documentation in this repository is MIT licensed ([LICENSE](LICENSE)); the Kelroam app is not ([NOTICE.md](NOTICE.md)).
