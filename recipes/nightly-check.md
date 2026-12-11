# Nightly tracked refresh check

Source: [kelroam.com/agents/scripts/#nightly-check](https://kelroam.com/agents/scripts/#nightly-check). Read [Before you start](README.md#before-you-start) first.

Did a tracked refresh run in the last 24 hours, and did it finish? It lists the refresh jobs with `jobs_list` and, for any that were interrupted and can resume, plans a `job_resume` as a dry run. With `-Commit` (PowerShell) or `--commit` (Node) it resumes them.

- Grants: read; collect to resume.
- Exit code: 0 when a refresh finished and none failed, 1 when something needs a look.

## PowerShell: `nightly-check.ps1`

```powershell
# Nightly check: did a tracked refresh run in the last 24 hours, and did it finish?
#   .\nightly-check.ps1            reports, and previews a resume of any interrupted refresh
#   .\nightly-check.ps1 -Commit    resumes them
# Exit code 0 when a refresh finished and none failed, 1 when something needs a look. Windows PowerShell 5.1 or later.
param(
  [string]$Aso = "$env:LOCALAPPDATA\Kelroam\Data\bin\aso.cmd",
  [ValidatePattern('^[a-z][a-z0-9-]{1,31}$')][string]$AgentProfile = 'scripts',
  [switch]$Commit
)
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}
$today = Get-Date -Format 'yyyy-MM-dd'
$since = (Get-Date).ToUniversalTime().AddHours(-24).ToString("yyyy-MM-dd'T'HH:mm:ss'Z'")

# One read: each flag fills the argument of that name (--kinds is a list, --limit a number).
$listed = & $Aso call jobs_list --profile $AgentProfile --kinds tracked_refresh --created-from $since --sort created_at --order desc --limit 20 | Out-String | ConvertFrom-Json
if (-not $listed.ok) { throw "$($listed.error.code): $($listed.error.message)" }
$jobs = @($listed.data.items | Where-Object { $_ })
$finished = @($jobs | Where-Object { $_.state -eq 'succeeded' })
$failed = @($jobs | Where-Object { $_.state -in 'failed', 'interrupted' })
Write-Output "Tracked refreshes since ${since}: $($jobs.Count) ($($finished.Count) succeeded, $($failed.Count) failed or interrupted)."
foreach ($job in $failed) { Write-Output "- $($job.job_id): $($job.state)" }

# A resume is a write, so each line carries a key: nightly-check-<date>-<n>. Running the check again the same day sends the
# same keys, so the service replays each resume instead of starting it twice. Without -Commit each line is a dry run.
$resumable = @($failed | Where-Object { $_.state -eq 'interrupted' -and $_.resumable })
if ($resumable.Count) {
  $n = 0
  $lines = foreach ($job in $resumable) {
    $n++
    @{ op = 'job_resume'; input = @{ job_id = $job.job_id; expected_revision = $job.revision; idempotency_key = "nightly-check-$today-$n"; dry_run = -not $Commit } } | ConvertTo-Json -Compress -Depth 5
  }
  # From Windows PowerShell 5.1 give aso call --batch a file: text piped to a native command can arrive changed.
  $file = Join-Path $env:TEMP ("nightly-check-$today-" + [IO.Path]::GetRandomFileName() + '.jsonl')
  try {
    [IO.File]::WriteAllLines($file, [string[]]$lines)
    $batch = @(& $Aso call --batch $file --profile $AgentProfile | ForEach-Object { $_ | ConvertFrom-Json })
  } finally {
    Remove-Item -LiteralPath $file -ErrorAction SilentlyContinue
  }
  if ($batch.Count -eq 1 -and -not $batch[0].summary -and -not $batch[0].ok) { throw "$($batch[0].error.code): $($batch[0].error.message)" }
  $batch | Where-Object { $_.line } | ForEach-Object { Write-Output "Line $($_.line): $(if ($_.ok) { $_.data.job.state } else { $_.error.message })" }
}
if ($finished.Count -eq 0 -or $failed.Count -gt 0) { exit 1 }
```

## Node, with the typed client: `nightly-check.mjs`

```js
// Nightly check: did a tracked refresh run in the last 24 hours, and did it finish?
// Put this file beside kelroam-client.mjs from the contract bundle, then:
//   node nightly-check.mjs            reports, and previews a resume of any interrupted refresh
//   node nightly-check.mjs --commit   resumes them
// KELROAM_ASO is the launcher in your data folder (bin\aso.cmd); KELROAM_PROFILE the profile (default "scripts").
// Exit code 0 when a refresh finished and none failed, 1 when something needs a look.
import { createClient } from './kelroam-client.mjs';

const kelroam = createClient({ aso: process.env.KELROAM_ASO, profile: process.env.KELROAM_PROFILE ?? 'scripts' });
const commit = process.argv.includes('--commit');
const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local time
const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

const listed = await kelroam.call('jobs_list', { kinds: ['tracked_refresh'], created_from: since, sort: 'created_at', order: 'desc', limit: 20 });
const jobs = listed.data.items;
const by = (...states) => jobs.filter(job => states.includes(job.state));
const finished = by('succeeded'), failed = by('failed', 'interrupted');

console.log(`Tracked refreshes since ${since}: ${jobs.length} (${finished.length} succeeded, ${failed.length} failed or interrupted).`);
for (const job of failed) console.log(`- ${job.job_id}: ${job.state}${job.last_error_class ? ` (${job.last_error_class})` : ''}${job.interrupt_reason ? `, ${job.interrupt_reason}` : ''}`);

// A resume is a write, so it carries a key: nightly-check-<date>-<n>. Running the check again the same day sends the same
// keys, so the service replays each resume instead of starting it twice. A dry run previews it and uses up no key.
const resumable = failed.filter(job => job.state === 'interrupted' && job.resumable);
for (const [index, job] of resumable.entries()) {
  const resumed = await kelroam.call('job_resume', { job_id: job.job_id, expected_revision: job.revision, idempotency_key: `nightly-check-${today}-${index + 1}`, dry_run: !commit });
  console.log(`${commit ? 'Resumed' : 'Would resume'} ${job.job_id}: ${resumed.data.job.state}.`);
}

if (!finished.length || failed.length) process.exitCode = 1;
```
