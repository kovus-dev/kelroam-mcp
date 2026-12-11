# Export after validation

Source: [kelroam.com/agents/scripts/#export-after-validation](https://kelroam.com/agents/scripts/#export-after-validation). Read [Before you start](README.md#before-you-start) first.

Checks a metadata draft against Apple's limits with `draft_validate` and exports it with `export_create` when nothing blocks it: a dry run first, then the export with the same key.

- Grants: read and write.
- Exit code: 0 with the export's path, 1 when the draft has errors or the export is refused.

## PowerShell: `export-after-validation.ps1`

```powershell
# Export after validation: check a draft against Apple's limits and export it only when nothing blocks it.
#   .\export-after-validation.ps1 -DraftId <draft_id>
# Exit code 0 with the export's path, 1 when the draft has errors or the export is refused. Windows PowerShell 5.1 or later.
param(
  [Parameter(Mandatory = $true)][ValidatePattern('^[A-Za-z0-9_-]{1,80}$')][string]$DraftId,
  [string]$Aso = "$env:LOCALAPPDATA\Kelroam\Data\bin\aso.cmd",
  [ValidatePattern('^[a-z][a-z0-9-]{1,31}$')][string]$AgentProfile = 'scripts'
)
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}
$today = Get-Date -Format 'yyyy-MM-dd'

# --draft fills draft_id: a flag with no field of its own name maps to <name>_id.
$check = & $Aso call draft_validate --profile $AgentProfile --draft $DraftId | Out-String | ConvertFrom-Json
if (-not $check.ok) { throw "$($check.error.code): $($check.error.message)" }
if (-not $check.data.ready) {
  Write-Output "Not exported: $($check.data.counts.error) error(s)."
  foreach ($finding in @($check.data.findings | Where-Object { $_.severity -eq 'error' })) { Write-Output "- $($finding.field): $($finding.message)" }
  exit 1
}

# One key for this export today: export-after-validation-<date>-1. Line 1 is a dry run, which uses up no key; line 2 is the
# export with the same key, so a second run today gets the same export back. --stop-on-error skips line 2 if line 1 fails.
$export = @{ kind = 'metadata'; format = 'metadata_json'; selection = @{ draft_id = $DraftId }; idempotency_key = "export-after-validation-$today-1" }
$dry = $export.Clone(); $dry.dry_run = $true
$lines = @(@{ op = 'export_create'; input = $dry }, @{ op = 'export_create'; input = $export }) | ForEach-Object { $_ | ConvertTo-Json -Compress -Depth 5 }
$file = Join-Path $env:TEMP ("export-after-validation-$today-" + [IO.Path]::GetRandomFileName() + '.jsonl')
try {
  [IO.File]::WriteAllLines($file, [string[]]$lines)
  $results = @(& $Aso call --batch $file --stop-on-error --profile $AgentProfile | ForEach-Object { $_ | ConvertFrom-Json })
} finally {
  Remove-Item -LiteralPath $file -ErrorAction SilentlyContinue
}
if ($results.Count -eq 1 -and -not $results[0].summary -and -not $results[0].ok) {
  Write-Output "Not exported: $($results[0].error.message)"
  exit 1
}
$made = $results | Where-Object { $_.line -eq 2 }
if (-not $made.ok) {
  $failure = $results | Where-Object { $_.line -and -not $_.ok } | Select-Object -First 1
  Write-Output "Not exported: $($failure.error.message)"
  exit 1
}
Write-Output "Exported $($made.data.file_name) ($($made.data.size_bytes) bytes): $($made.data.file_path)"
```

## Node, with the typed client: `export-after-validation.mjs`

```js
// Export after validation: check a draft against Apple's limits and export it only when nothing blocks it.
// Put this file beside kelroam-client.mjs from the contract bundle, then:
//   node export-after-validation.mjs <draft_id>
// KELROAM_ASO is the launcher in your data folder (bin\aso.cmd); KELROAM_PROFILE the profile (default "scripts").
// Exit code 0 with the export's path, 1 when the draft has errors.
import { createClient } from './kelroam-client.mjs';

const kelroam = createClient({ aso: process.env.KELROAM_ASO, profile: process.env.KELROAM_PROFILE ?? 'scripts' });
const draftId = process.argv[2];
if (!draftId) throw new Error('Give the draft ID: node export-after-validation.mjs <draft_id>');
const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local time

const check = await kelroam.call('draft_validate', { draft_id: draftId });
if (!check.data.ready) {
  console.log(`Not exported: ${check.data.counts.error} error(s).`);
  for (const finding of check.data.findings.filter(item => item.severity === 'error')) console.log(`- ${finding.field}: ${finding.message}`);
  process.exitCode = 1;
} else {
  // One key for this export today: export-after-validation-<date>-1. The dry run checks the export and uses up no key;
  // the export then sends the same key, and a second run today gets the same export back instead of a new one.
  const input = { kind: 'metadata', format: 'metadata_json', selection: { draft_id: draftId }, idempotency_key: `export-after-validation-${today}-1` };
  await kelroam.call('export_create', { ...input, dry_run: true });
  const made = await kelroam.call('export_create', input);
  console.log(`Exported ${made.data.file_name} (${made.data.size_bytes} bytes): ${made.data.file_path}`);
}
```
