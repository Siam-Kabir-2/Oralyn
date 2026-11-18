<#
.SYNOPSIS
  Starts the Oralyn Admin Backend (Express on port 5000) and Admin Frontend (Vite on port 3000).

.DESCRIPTION
  Reads credentials from the root .env or admin/backend/.env, starts the Node Express backend,
  and launches the React frontend development server.
#>

param(
    [int]$BackendPort = 5000,
    [int]$FrontendPort = 3000
)

$ErrorActionPreference = 'Stop'

$rootDir = $PSScriptRoot
$adminBackendDir = Join-Path $rootDir 'website\admin\backend'
if (-not (Test-Path $adminBackendDir)) {
    $adminBackendDir = Join-Path $rootDir 'admin\backend'
}
$adminFrontendDir = Join-Path $rootDir 'website\admin\frontend'
if (-not (Test-Path $adminFrontendDir)) {
    $adminFrontendDir = Join-Path $rootDir 'admin\frontend'
}

Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host " Oralyn Clinical Administration Portal Launcher" -ForegroundColor Cyan
Write-Host "=====================================================" -ForegroundColor Cyan

# Check Node and npm
try {
    $nodeVer = node -v
    Write-Host "[OK] Detected Node: $nodeVer" -ForegroundColor Green
} catch {
    throw "Node.js is not found in PATH. Please install Node.js."
}

# Start Backend
Write-Host "`n[1/2] Starting Express Admin API on http://localhost:$BackendPort..." -ForegroundColor Yellow
$backendProcess = Start-Process -FilePath "npm" -ArgumentList "start" -WorkingDirectory $adminBackendDir -PassThru

Start-Sleep -Seconds 2

# Start Frontend
Write-Host "[2/2] Starting React Vite Frontend on http://localhost:$FrontendPort..." -ForegroundColor Yellow
$frontendProcess = Start-Process -FilePath "npm" -ArgumentList "run", "dev" -WorkingDirectory $adminFrontendDir -PassThru

Write-Host "`nAdmin Portal is running!" -ForegroundColor Green
Write-Host "Frontend: http://localhost:$FrontendPort" -ForegroundColor Cyan
Write-Host "Backend:  http://localhost:$BackendPort/api/health" -ForegroundColor Cyan
Write-Host "`nPress Ctrl+C to exit launcher."

try {
    Wait-Process -Id $frontendProcess.Id
} finally {
    if (-not $backendProcess.HasExited) {
        Stop-Process -Id $backendProcess.Id -Force -ErrorAction SilentlyContinue
    }
    if (-not $frontendProcess.HasExited) {
        Stop-Process -Id $frontendProcess.Id -Force -ErrorAction SilentlyContinue
    }
}
