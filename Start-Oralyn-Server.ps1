param(
    [string]$RuntimeRoot = 'D:\oralyn-backend',
    [ValidateRange(1, 65535)]
    [int]$Port = 8000,
    [switch]$WithoutTunnel
)

$ErrorActionPreference = 'Stop'

$backendRoot = $RuntimeRoot
$backendSource = Join-Path $PSScriptRoot 'backend'
$pythonPath = Join-Path $backendRoot '.venv\Scripts\python.exe'
$cloudflaredPath = Join-Path $backendRoot 'cloudflared.exe'
$logDirectory = Join-Path $PSScriptRoot '.local\logs'
$logName = if ($Port -eq 8000) { 'oralyn-server' } else { "oralyn-server-$Port" }
$serverOutput = Join-Path $logDirectory "$logName.log"
$serverError = Join-Path $logDirectory "$logName-error.log"
$serverOrigin = "http://127.0.0.1:$Port"
$env:TEMP = Join-Path $PSScriptRoot '.tmp'
$env:TMP = $env:TEMP
$env:TMPDIR = $env:TEMP
$env:PYTHONDONTWRITEBYTECODE = '1'
New-Item -ItemType Directory -Path $env:TEMP -Force | Out-Null

if (-not (Test-Path -LiteralPath $pythonPath)) {
    throw "Backend Python was not found at $pythonPath"
}
if (-not $WithoutTunnel -and -not (Test-Path -LiteralPath $cloudflaredPath)) {
    throw "cloudflared was not found at $cloudflaredPath"
}
if (-not (Test-Path -LiteralPath (Join-Path $backendSource 'main.py'))) {
    throw "Tracked backend source was not found at $backendSource"
}

# A previous Uvicorn instance can answer /health while the new process fails
# to bind. Never attach a tunnel to an unknown or stale process.
$existingListener = Get-NetTCPConnection `
    -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($existingListener) {
    throw "Port $Port is already in use. Stop the existing development server before starting Oralyn."
}

# Keep the runtime secret and trained checkpoints outside the Git repository.
# The child Uvicorn process inherits these paths, never the values in the logs.
$env:ORALYN_ENV_FILE = Join-Path $backendRoot '.env'
$env:ORALYN_MODEL_DIR = Join-Path $backendRoot 'models'
if (-not $env:CLERK_ISSUER) {
    # Public issuer of the existing Clerk development instance.
    $env:CLERK_ISSUER = 'https://balanced-mammal-1206.clerk.accounts.dev'
}
if ($WithoutTunnel -and -not $env:ORALYN_WEB_ORIGINS) {
    $env:ORALYN_WEB_ORIGINS = 'http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:8081'
}
if (-not $env:ORALYN_ADMIN_TOTP_KEY) {
    $keyFile = Join-Path $PSScriptRoot '.local\secrets\admin-totp.dpapi'
    if (Test-Path -LiteralPath $keyFile) {
        $protected = Get-Content -LiteralPath $keyFile -Raw
        $key = ConvertTo-SecureString $protected.Trim()
        $env:ORALYN_ADMIN_TOTP_KEY = [System.Net.NetworkCredential]::new('', $key).Password
    }
}

New-Item -ItemType Directory -Path $logDirectory -Force | Out-Null
Write-Host 'Starting the Oralyn FastAPI model server...'
$server = Start-Process `
    -FilePath $pythonPath `
    -ArgumentList @(
        '-m', 'uvicorn', 'main:app',
        '--host', '127.0.0.1',
        '--port', $Port
    ) `
    -WorkingDirectory $backendSource `
    -WindowStyle Hidden `
    -RedirectStandardOutput $serverOutput `
    -RedirectStandardError $serverError `
    -PassThru

try {
    $healthy = $false
    for ($attempt = 0; $attempt -lt 60; $attempt++) {
        Start-Sleep -Seconds 1
        if ($server.HasExited) {
            break
        }
        try {
            $health = Invoke-RestMethod `
                -Uri "$serverOrigin/health" `
                -TimeoutSec 2
            if ($health.status -eq 'healthy') {
                $healthy = $true
                break
            }
        } catch {
            # The model can take several seconds to load on CPU.
        }
    }

    if (-not $healthy -or $server.HasExited) {
        if (Test-Path -LiteralPath $serverError) {
            Get-Content -LiteralPath $serverError -Tail 80
        }
        throw 'The FastAPI server did not become healthy.'
    }

    Write-Host ''
    Write-Host 'FastAPI is healthy.' -ForegroundColor Green
    if ($WithoutTunnel) {
        Write-Host "Oralyn local API is available at $serverOrigin."
        Wait-Process -Id $server.Id
        return
    }
    Write-Host 'Cloudflare will print a https://...trycloudflare.com URL below.'
    Write-Host 'In Oralyn, open Profile > Screening server and paste that URL.'
    Write-Host 'Oralyn will automatically use the /predict endpoint.'
    Write-Host 'Keep this window open. Press Ctrl+C to stop the server and tunnel.'
    Write-Host ''

    & $cloudflaredPath tunnel `
        --no-autoupdate `
        --protocol http2 `
        --url $serverOrigin
} finally {
    if ($server -and -not $server.HasExited) {
        Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue
    }
}
