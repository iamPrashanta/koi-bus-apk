# =============================================================================
# Koi Bus - Dev Runner (API + Web + Operator Dashboard, no containers)
# Assumes Postgres/Redis are already running (e.g. via `docker compose up -d`).
#
# Usage:
#   .\dev.ps1          # Start API + Web + Operator Dashboard in separate windows
#   .\dev.ps1 -Stop    # Kill anything on those ports
# =============================================================================

param(
    [switch]$Stop
)

$ROOT_DIR = $PSScriptRoot
$API_DIR  = Join-Path $ROOT_DIR "services\node-api"
$WEB_DIR  = Join-Path $ROOT_DIR "apps\web"
$OPS_DIR  = Join-Path $ROOT_DIR "apps\operator-dashboard"

$API_PORT = 4000
$WEB_PORT = 4001
$OPS_PORT = 4002

function Stop-PortProcess {
    param([int]$Port)
    $procs = Get-NetTCPConnection -LocalPort $Port -ErrorAction SilentlyContinue |
             Select-Object -ExpandProperty OwningProcess -Unique
    foreach ($p in $procs) {
        try {
            Stop-Process -Id $p -Force -ErrorAction SilentlyContinue
            Write-Host "[OK] Killed process $p on port $Port" -ForegroundColor Green
        } catch {}
    }
}

if ($Stop) {
    Stop-PortProcess -Port $API_PORT
    Stop-PortProcess -Port $WEB_PORT
    Stop-PortProcess -Port $OPS_PORT
    exit 0
}

Write-Host "[INFO] Starting API on port $API_PORT..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$API_DIR'; npm run dev"

Write-Host "[INFO] Starting Web on port $WEB_PORT..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$WEB_DIR'; npm run dev"

Write-Host "[INFO] Starting Operator Dashboard on port $OPS_PORT..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$OPS_DIR'; npm run dev -- -p $OPS_PORT"

Write-Host "[OK] API                -> http://localhost:$API_PORT" -ForegroundColor Green
Write-Host "[OK] Web                -> http://localhost:$WEB_PORT" -ForegroundColor Green
Write-Host "[OK] Operator Dashboard -> http://localhost:$OPS_PORT" -ForegroundColor Green
Write-Host "[INFO] Make sure Postgres (15432) and Redis (16379) containers are already running." -ForegroundColor Yellow
