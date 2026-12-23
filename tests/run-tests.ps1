<#
.SYNOPSIS
  Rebuilds the verbatim gas-backend-local.js mirror, then runs the automated
  SOIP End-to-End Test Suite in headless Microsoft Edge and verifies 100% pass.
#>
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

# Ensure local mirror of gas/*.gs and build-gas/ are fresh
& powershell -ExecutionPolicy Bypass -File (Join-Path $root 'scripts\build-gas-bundle.ps1')

$testFile = Join-Path $root 'tests\test-runner.html'
$edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
if (-not (Test-Path $edge)) { $edge = 'C:\Program Files\Microsoft\Edge\Application\msedge.exe' }
if (-not (Test-Path $edge)) { throw "Microsoft Edge not found for headless test execution." }

$runId = [System.Guid]::NewGuid().ToString('N').Substring(0,8)
$tmpProf = Join-Path $env:TEMP ("soip_edge_prof_" + $runId)
$outFile = Join-Path $env:TEMP ("soip_edge_dom_" + $runId + ".html")
$errFile = Join-Path $env:TEMP ("soip_edge_err_" + $runId + ".log")
$uri = ([System.Uri]$testFile).AbsoluteUri

Write-Output "Running SOIP automated tests via headless Edge..."
$argsList = @('--headless=new', '--no-sandbox', '--disable-gpu', "--user-data-dir=`"$tmpProf`"", '--dump-dom', "`"$uri`"")
$proc = Start-Process -FilePath $edge -ArgumentList $argsList -NoNewWindow -Wait -PassThru -RedirectStandardOutput $outFile -RedirectStandardError $errFile

$domText = if (Test-Path $outFile) { [System.IO.File]::ReadAllText($outFile, [System.Text.Encoding]::UTF8) } else { '' }
Remove-Item -Recurse -Force $tmpProf, $outFile, $errFile -ErrorAction SilentlyContinue

if ($domText -match '(?s)<pre id="test-json">(.*?)</pre>') {
  $jsonRaw = [System.Net.WebUtility]::HtmlDecode($Matches[1]).Trim()
  if (-not $jsonRaw) {
    Write-Error "Test suite produced empty JSON output."
    exit 1
  }
  $report = $jsonRaw | ConvertFrom-Json
  Write-Output ""
  Write-Output "=== SOIP AUTOMATED TEST SUITE SUMMARY ==="
  Write-Output "Executed At : $($report.executedAt)"
  Write-Output "Total: $($report.total) | Passed: $($report.passed) | Failed: $($report.failed)"
  foreach ($r in $report.results) {
    Write-Output "[$($r.status)] $($r.id) - $($r.name)"
    Write-Output "       -> $($r.detail)"
  }
  if ($report.failed -gt 0) { exit 1 }
  exit 0
} else {
  Write-Error "Could not extract test-json output (DOM length=$($domText.Length))."
  exit 1
}
