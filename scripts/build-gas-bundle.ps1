<#
.SYNOPSIS
  Packages SOIP Google Apps Script backend + modular frontend into ./build-gas/
  ready for `clasp push` or direct copy-paste into Google Apps Script editor.
#>
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$outDir = Join-Path $root 'build-gas'

if (Test-Path $outDir) { Remove-Item -Recurse -Force $outDir }
New-Item -ItemType Directory -Path $outDir | Out-Null

# 1. Copy all .gs backend files and appsscript.json
Copy-Item (Join-Path $root 'gas\*.gs') $outDir
Copy-Item (Join-Path $root 'gas\appsscript.json') $outDir

# 2. Bundle CSS into Styles.html (GAS HtmlService partial)
$cssFiles = @('tokens.css', 'layout.css', 'components.css')
$cssOut = "<style>`n"
foreach ($f in $cssFiles) {
  $cssOut += "/* === $f === */`n"
  $cssOut += (Get-Content -Raw -Encoding UTF8 (Join-Path $root "frontend\css\$f")) + "`n"
}
$cssOut += "</style>"
[System.IO.File]::WriteAllText((Join-Path $outDir 'Styles.html'), $cssOut, (New-Object System.Text.UTF8Encoding($false)))

# 3. Bundle Frontend JS into Scripts.html (excluding local gas-simulator.js!)
$jsFiles = @(
  'i18n.js', 'charts.js', 'xlsx-parser.js', 'api-bridge.js', 'state.js', 'synthetic-bundles.js',
  'views\executive.js', 'views\data-center.js', 'views\fleet.js', 'views\fuel.js',
  'views\tracking.js', 'views\maintenance.js', 'views\anomalies.js', 'views\ai-analyst.js',
  'views\investigations.js', 'views\reports.js', 'views\knowledge.js', 'views\admin.js',
  'app.js'
)
$jsOut = "<script>`n"
foreach ($f in $jsFiles) {
  $jsOut += "// === $f ===`n"
  $jsOut += (Get-Content -Raw -Encoding UTF8 (Join-Path $root "frontend\js\$f")) + "`n"
}
$jsOut += "</script>"
[System.IO.File]::WriteAllText((Join-Path $outDir 'Scripts.html'), $jsOut, (New-Object System.Text.UTF8Encoding($false)))

# 4. Generate GAS HtmlService Index.html using <?!= include(...) ?>
$indexHtml = @"
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SOIP | منصة الذكاء التشغيلي والتحليل الاستباقي</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <?!= include('Styles'); ?>
</head>
<body>
  <div class="app-shell">
    <aside class="sidebar" id="sidebar">
      <div class="sidebar-brand">
        <div class="brand-mark">SOIP</div>
        <div class="brand-text">
          <div class="brand-title" id="brand-title">SOIP</div>
          <div class="brand-sub" id="brand-sub">منصة الذكاء التشغيلي والتحليل الاستباقي</div>
        </div>
      </div>
      <nav class="sidebar-nav" id="sidebar-nav" aria-label="Primary Navigation"></nav>
      <div class="sidebar-footer">
        <div class="env-pill" id="sidebar-env">GAS WEB APP</div>
        <div id="sidebar-user" class="mono" style="font-size:11px;overflow:hidden;text-overflow:ellipsis;">—</div>
      </div>
    </aside>
    <div class="main-column">
      <header class="topbar">
        <div class="topbar-left">
          <button class="mobile-menu-btn" id="mobile-menu-btn" aria-label="Menu">☰</button>
          <h1 class="page-title" id="page-title">مركز القيادة التنفيذية</h1>
        </div>
        <div class="topbar-controls">
          <select id="period-selector" class="select select-compact"><option value="ALL">جميع الفترات</option></select>
          <button class="btn btn-sm" id="refresh-btn">تحديث</button>
          <button class="btn btn-sm btn-navy" id="lang-toggle-btn">English (LTR)</button>
        </div>
      </header>
      <main class="workspace-body" id="workspace-body"></main>
    </div>
  </div>
  <div class="toast-container" id="toast-container"></div>
  <?!= include('Scripts'); ?>
</body>
</html>
"@
[System.IO.File]::WriteAllText((Join-Path $outDir 'Index.html'), $indexHtml, (New-Object System.Text.UTF8Encoding($false)))

$count = (Get-ChildItem $outDir).Count
Write-Output "GAS deployment bundle built successfully at: $outDir ($count files)"

# 5. Also generate frontend/js/gas-backend-local.js verbatim from gas/*.gs
#    so opening frontend/index.html directly via file:// works in any browser without .gs MIME issues!
$gsFiles = Get-ChildItem (Join-Path $root 'gas\*.gs') | Sort-Object Name
$localBundle = "/** AUTO-GENERATED VERBATIM FROM gas/*.gs FOR LOCAL BROWSER EXECUTION & TESTING **/`n"
foreach ($gf in $gsFiles) {
  $localBundle += "`n/* ===== $($gf.Name) ===== */`n"
  $localBundle += (Get-Content -Raw -Encoding UTF8 $gf.FullName) + "`n"
}
$localBundlePath = Join-Path $root 'frontend\js\gas-backend-local.js'
[System.IO.File]::WriteAllText($localBundlePath, $localBundle, (New-Object System.Text.UTF8Encoding($false)))
Write-Output "Local JS mirror of gas/*.gs generated at: $localBundlePath"

# 6. Build 2-File Express GAS Deployment Pack (Code.gs + Index.html + appsscript.json)
#    Allows deploying the complete platform into script.google.com in under 60 seconds!
$expressDir = Join-Path $root 'build-gas-express'
if (Test-Path $expressDir) { Remove-Item -Recurse -Force $expressDir }
New-Item -ItemType Directory -Path $expressDir | Out-Null

$expressCode = "/** SOIP | Smart Operations Intelligence Platform - Express Combined GAS Backend **/`n"
foreach ($gf in $gsFiles) {
  $expressCode += "`n/* ===== $($gf.Name) ===== */`n"
  $expressCode += (Get-Content -Raw -Encoding UTF8 $gf.FullName) + "`n"
}
[System.IO.File]::WriteAllText((Join-Path $expressDir 'Code.gs'), $expressCode, (New-Object System.Text.UTF8Encoding($false)))
Copy-Item (Join-Path $root 'gas\appsscript.json') $expressDir

$expressIndex = $indexHtml.Replace("<?!= include('Styles'); ?>", $cssOut).Replace("<?!= include('Scripts'); ?>", $jsOut)
[System.IO.File]::WriteAllText((Join-Path $expressDir 'Index.html'), $expressIndex, (New-Object System.Text.UTF8Encoding($false)))
Write-Output "Express 2-file GAS pack built successfully at: $expressDir (3 files: Code.gs, Index.html, appsscript.json)"
