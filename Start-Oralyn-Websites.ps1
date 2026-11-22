<#
.SYNOPSIS
  Oralyn Web Platform Master Launcher
.DESCRIPTION
  Launches the Superadmin (3000/5000), Doctor (3010), Patient (3020), and Pathology Lab (3050/5050) portals.
#>

param(
    [string]$Target = "all",
    [switch]$Background
)

$rootDir = $PSScriptRoot
$websiteDir = Join-Path $rootDir "website"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " 🚀 Oralyn Master Web Suite Launcher" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

function Launch-Service($name, $color, $workingDir, $cmd) {
    if ($Background) {
        Write-Host "  -> Starting $name in background..." -ForegroundColor $color
        Start-Process powershell -ArgumentList "-Command", "cd '$workingDir'; $cmd" -WindowStyle Hidden
    } else {
        Write-Host "  -> Launching $name in dedicated window..." -ForegroundColor $color
        Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$workingDir'; Write-Host '=== $name ===' -ForegroundColor $color; $cmd"
    }
}

function Start-Admin {
    Write-Host "`n[1/4] Starting Superadmin API (:5000) & Portal (:3000)..." -ForegroundColor Yellow
    Launch-Service "Superadmin API (:5000)" "Cyan" (Join-Path $websiteDir "admin\backend") "node src/server.js"
    Start-Sleep -Milliseconds 600
    Launch-Service "Superadmin Frontend (:3000)" "Cyan" (Join-Path $websiteDir "admin\frontend") "npx vite --port 3000"
    Write-Host "   -> Admin Portal: http://localhost:3000" -ForegroundColor Green
}

function Start-Lab {
    Write-Host "`n[2/4] Starting Pathology Lab API (:5050) & Panel (:3050)..." -ForegroundColor Yellow
    Launch-Service "Lab Backend API (:5050)" "Magenta" (Join-Path $websiteDir "lab\backend") "node src/server.js"
    Start-Sleep -Milliseconds 600
    Launch-Service "Lab Frontend Panel (:3050)" "Magenta" (Join-Path $websiteDir "lab\frontend") "npx vite --port 3050"
    Write-Host "   -> Lab Panel: http://localhost:3050" -ForegroundColor Green
}

function Start-Doctor {
    Write-Host "`n[3/4] Starting Doctor Workspace (:3010)..." -ForegroundColor Yellow
    Launch-Service "Doctor Workspace (:3010)" "Green" (Join-Path $websiteDir "doctor") "npx vite --port 3010"
    Write-Host "   -> Doctor Workspace: http://localhost:3010" -ForegroundColor Green
}

function Start-Patient {
    Write-Host "`n[4/4] Starting Patient Care Portal (:3020)..." -ForegroundColor Yellow
    Launch-Service "Patient Portal (:3020)" "Blue" (Join-Path $websiteDir "patient") "npx vite --port 3020"
    Write-Host "   -> Patient Portal: http://localhost:3020" -ForegroundColor Green
}

if ($Target -eq "admin") { Start-Admin }
elseif ($Target -eq "lab") { Start-Lab }
elseif ($Target -eq "doctor") { Start-Doctor }
elseif ($Target -eq "patient") { Start-Patient }
else {
    Start-Admin
    Start-Sleep -Seconds 1
    Start-Lab
    Start-Sleep -Seconds 1
    Start-Doctor
    Start-Sleep -Seconds 1
    Start-Patient
}

Write-Host "`n==========================================================" -ForegroundColor Cyan
Write-Host " All Oralyn Web Portals are online!" -ForegroundColor Green
Write-Host " Superadmin:   http://localhost:3000" -ForegroundColor White
Write-Host " Doctor Panel: http://localhost:3010" -ForegroundColor White
Write-Host " Patient Care: http://localhost:3020" -ForegroundColor White
Write-Host " Lab Panel:    http://localhost:3050" -ForegroundColor White
Write-Host " Master Hub:   file:///$($websiteDir.Replace('\','/'))/index.html" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
