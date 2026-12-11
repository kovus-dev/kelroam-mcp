# Weekly digest to Markdown

Source: [kelroam.com/agents/scripts/#weekly-digest](https://kelroam.com/agents/scripts/#weekly-digest). Read [Before you start](README.md#before-you-start) first.

Reads last week's digest for every app with `digest_get`, then each app's own page in one batch, and writes `digest-<week start>.md` in the current folder. A count Kelroam has no record for prints as "no record", not as 0.

- Grants: read.
- Exit code: 0 when the file is written.

## PowerShell: `weekly-digest.ps1`

```powershell
# Weekly digest to Markdown: last week's changes for every app, in one file.
#   .\weekly-digest.ps1            writes digest-<week start>.md in the current folder
# Reads only, so it needs no idempotency key. Windows PowerShell 5.1 or later.
param(
  [string]$Aso = "$env:LOCALAPPDATA\Kelroam\Data\bin\aso.cmd",
  [ValidatePattern('^[a-z][a-z0-9-]{1,31}$')][string]$AgentProfile = 'scripts'
)
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}

$overview = & $Aso call digest_get --profile $AgentProfile --view apps --limit 100 | Out-String | ConvertFrom-Json
if (-not $overview.ok) { throw "$($overview.error.code): $($overview.error.message)" }
$week = $overview.data.week
$apps = @($overview.data.apps | Where-Object { $_ })

# One batch for every app's own page of the digest: one connection, one line per app. The output has one line per app,
# then a summary line.
$details = @{}
if ($apps.Count) {
  $lines = foreach ($app in $apps) { @{ op = 'digest_get'; input = @{ view = 'app'; project_id = $app.project_id; week_start = $week.week_start } } | ConvertTo-Json -Compress -Depth 5 }
  $file = Join-Path $env:TEMP ("weekly-digest-$($week.week_start)-" + [IO.Path]::GetRandomFileName() + '.jsonl')
  try {
    [IO.File]::WriteAllLines($file, [string[]]$lines)
    $batch = @(& $Aso call --batch $file --profile $AgentProfile | ForEach-Object { $_ | ConvertFrom-Json })
  } finally {
    Remove-Item -LiteralPath $file -ErrorAction SilentlyContinue
  }
  if ($batch.Count -eq 1 -and -not $batch[0].summary -and -not $batch[0].ok) { throw "$($batch[0].error.code): $($batch[0].error.message)" }
  foreach ($result in @($batch | Where-Object { $_.line })) { $details[$result.line] = $result }
}

# A count of null means no saved record covers that part of the week, which is not the same as nothing changing.
function Format-Count($value) { if ($null -eq $value) { 'no record' } else { "$value" } }
$md = @("# Weekly digest, $($week.week_start) to $($week.week_end)", '', "$($apps.Count) app(s). Counts are what Kelroam saved; ""no record"" means nothing saved covers it.", '')
$line = 0
foreach ($app in $apps) {
  $line++
  $c = $app.counts
  $md += "## $($app.name)", '', '| Rank moves | Ratings changed | Competitor changes | Own listing | Data health issues | Waiting on you |', '| --- | --- | --- | --- | --- | --- |'
  $md += "| $(Format-Count $c.rank_moves) | $(Format-Count $c.ratings_changed) | $(Format-Count $c.competitor_changes) | $(Format-Count $c.own_listing) | $(Format-Count $c.data_health_issues) | $(Format-Count $c.waiting) |", ''
  $detail = $details[$line]
  if ($detail.ok) { $md += "Days with data: $($detail.data.app.data_days) of 7$(if ($detail.data.app.thin_week) { ' (a thin week)' }).", '' }
  else { $md += "The app's own page could not be read: $($detail.error.message).", '' }
}
$out = Join-Path (Get-Location) "digest-$($week.week_start).md"
[IO.File]::WriteAllText($out, ($md -join "`n") + "`n")
Write-Output "Wrote digest-$($week.week_start).md."
```

## Node, with the typed client: `weekly-digest.mjs`

```js
// Weekly digest to Markdown: last week's changes for every app, in one file.
// Put this file beside kelroam-client.mjs from the contract bundle, then:
//   node weekly-digest.mjs            writes digest-<week start>.md in this folder
// KELROAM_ASO is the launcher in your data folder (bin\aso.cmd); KELROAM_PROFILE the profile (default "scripts").
// Reads only, so it needs no idempotency key.
import { writeFileSync } from 'node:fs';
import { createClient } from './kelroam-client.mjs';

const kelroam = createClient({ aso: process.env.KELROAM_ASO, profile: process.env.KELROAM_PROFILE ?? 'scripts' });
const overview = await kelroam.call('digest_get', { view: 'apps', limit: 100 });
const { week } = overview.data;
const apps = overview.data.apps ?? [];

// One batch for every app's own page of the digest: one connection, one line per app.
const run = apps.length ? await kelroam.batch(apps.map(app => ({ op: 'digest_get', input: { view: 'app', project_id: app.project_id, week_start: week.week_start } }))) : { results: [] };

// A count of null means no saved record covers that part of the week, which is not the same as nothing changing.
const count = value => value === null ? 'no record' : String(value);
const lines = [`# Weekly digest, ${week.week_start} to ${week.week_end}`, '', `${apps.length} app(s). Counts are what Kelroam saved; "no record" means nothing saved covers it.`, ''];
for (const [index, app] of apps.entries()) {
  const detail = run.results[index];
  lines.push(`## ${app.name}`, '', '| Rank moves | Ratings changed | Competitor changes | Own listing | Data health issues | Waiting on you |', '| --- | --- | --- | --- | --- | --- |');
  const c = app.counts;
  lines.push(`| ${count(c.rank_moves)} | ${count(c.ratings_changed)} | ${count(c.competitor_changes)} | ${count(c.own_listing)} | ${count(c.data_health_issues)} | ${count(c.waiting)} |`, '');
  if (detail?.ok) lines.push(`Days with data: ${detail.data.app.data_days} of 7${detail.data.app.thin_week ? ' (a thin week)' : ''}.`, '');
  else lines.push(`The app's own page could not be read: ${detail?.error?.message ?? 'no result'}.`, '');
}
const file = `digest-${week.week_start}.md`;
writeFileSync(file, `${lines.join('\n')}\n`, 'utf8');
console.log(`Wrote ${file}.`);
```
