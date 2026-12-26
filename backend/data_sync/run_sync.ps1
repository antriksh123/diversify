# Local Market Data & News Sync Runner (₹0 GitHub Actions Bypass)
# Usage:
#   powershell -ExecutionPolicy Bypass -File backend/data_sync/run_sync.ps1
#   powershell -ExecutionPolicy Bypass -File backend/data_sync/run_sync.ps1 -DryRun
#   powershell -ExecutionPolicy Bypass -File backend/data_sync/run_sync.ps1 -NoPush

param(
    [switch]$DryRun,
    [switch]$NoPush,
    [int]$MaxTickers = 40,
    [double]$DelaySec = 2.0,
    [int]$MaxNews = 8
)

$ErrorActionPreference = "Continue"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Set-Location $RepoRoot

$LogFile = Join-Path $env:TEMP "diversify_sync.log"
$Timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"

function Write-Log {
    param([string]$Message)
    $Line = "[$Timestamp] $Message"
    Write-Output $Line
    Add-Content -Path $LogFile -Value $Line
}

Write-Log "=== Starting local sync (DryRun=$DryRun, NoPush=$NoPush) ==="

$DryFlag = @()
if ($DryRun) { $DryFlag = @("--dry-run") }

Write-Log "Step 1/3: Syncing IPO metadata & subscriptions..."
& python "backend/data_sync/fetch_ipos.py" @DryFlag
if ($LASTEXITCODE -ne 0) {
    Write-Log "[ERROR] fetch_ipos.py exited with code $LASTEXITCODE"
    exit $LASTEXITCODE
}

Write-Log "Step 2/3: Syncing listed IPO market prices..."
& python "backend/data_sync/fetch_market_data.py" --max-tickers $MaxTickers --delay-sec $DelaySec @DryFlag
if ($LASTEXITCODE -ne 0) {
    Write-Log "[ERROR] fetch_market_data.py exited with code $LASTEXITCODE"
    exit $LASTEXITCODE
}

Write-Log "Step 3/3: Syncing & summarizing Indian market news..."
& python "backend/data_sync/fetch_news.py" --max-items $MaxNews @DryFlag
if ($LASTEXITCODE -ne 0) {
    Write-Log "[ERROR] fetch_news.py exited with code $LASTEXITCODE"
    exit $LASTEXITCODE
}

if ($DryRun -or $NoPush) {
    Write-Log "=== Done (skipping git commit/push due to flag) ==="
    exit 0
}

# Only commit & push when ipos.json or news.json actually changed
& git add "web/data/ipos.json" "web/data/news.json"
& git diff --staged --quiet
if ($LASTEXITCODE -eq 0) {
    Write-Log "No data changes to commit."
    Write-Log "=== Done ==="
    exit 0
}

& git commit -m "chore(data): sync IPOs, market prices, and compliant news"
if ($LASTEXITCODE -ne 0) {
    Write-Log "[ERROR] git commit failed."
    exit $LASTEXITCODE
}

& git push origin main
if ($LASTEXITCODE -ne 0) {
    Write-Log "[ERROR] git push failed. Check GitHub auth / connectivity."
    exit $LASTEXITCODE
}

Write-Log "Committed and pushed updated data to origin/main."
Write-Log "=== Done ==="
exit 0
