<#
.SYNOPSIS
  Oralyn Web Platform Master Launcher
.DESCRIPTION
  Launches the Superadmin (3000/5000), Doctor (3010), Patient (3020), and Pathology Lab (3050/5050) portals.
#>

param(
    [string]$Target = "all"
)

$rootDir = $PSScriptRoot
$websiteDir = Join-Path $rootDir "website"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " 🚀 Oralyn Master Web Suite Launcher" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

function Start-Admin {
    Write-Host "`n[1/4] Starting Superadmin API (:5000) & Portal (:3000)..." -ForegroundColor Yellow
    Start-Process -FilePath "node" -ArgumentList "src/server.js" -WorkingDirectory (Join-Path $websiteDir "admin\backend")
    Start-Process -FilePath "npm" -ArgumentList "run", "dev" -WorkingDirectory (Join-Path $websiteDir "admin\frontend")
    Write-Host "   -> Admin Portal: http://localhost:3000" -ForegroundColor Green
}

function Start-Lab {
    Write-Host "`n[2/4] Starting Pathology Lab API (:5050) & Panel (:3050)..." -ForegroundColor Yellow
    Start-Process -FilePath "node" -ArgumentList "src/server.js" -WorkingDirectory (Join-Path $websiteDir "lab\backend")
    Start-Process -FilePath "npm" -ArgumentList "run", "dev" -WorkingDirectory (Join-Path $websiteDir "lab\frontend")
    Write-Host "   -> Lab Panel: http://localhost:3050" -ForegroundColor Green
}

function Start-Doctor {
    Write-Host "`n[3/4] Starting Doctor Workspace (:3010)..." -ForegroundColor Yellow
    Start-Process -FilePath "npm" -ArgumentList "run", "dev" -WorkingDirectory (Join-Path $websiteDir "doctor")
    Write-Host "   -> Doctor Workspace: http://localhost:3010" -ForegroundColor Green
}

function Start-Patient {
    Write-Host "`n[4/4] Starting Patient Care Portal (:3020)..." -ForegroundColor Yellow
    Start-Process -FilePath "npm" -ArgumentList "run", "dev" -WorkingDirectory (Join-Path $websiteDir "patient")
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
