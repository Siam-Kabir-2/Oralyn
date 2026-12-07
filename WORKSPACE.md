# Oralyn development workspace

| Work | Location |
| --- | --- |
| Active Git checkout | `D:\System Project` on `codex/oralyn-integration` |
| Flutter source, tests, and Android target | [`lib/`](lib/), [`test/`](test/), and [`android/`](android/) |
| FastAPI application | [`backend/`](backend/) |
| Next.js website and role workspaces | [`website/portal/`](website/portal/README.md) |
| Start the local server and its Cloudflare tunnel | [`Start-Oralyn-Server.ps1`](Start-Oralyn-Server.ps1) |
| Latest verified local Android build | `releases/oralyn-1.6.9-build29-guide-chat.apk` |

The active checkout and Android release paths above describe the development workstation. In a fresh clone, use your checkout path. Local dependencies, credentials, logs, and release files are excluded by [`.gitignore`](.gitignore). The portal includes a tracked [environment template](website/portal/.env.example).

Run Flutter commands and the server launcher from the repository root. The server launcher uses the private Python environment, model files, and tunnel executable in `D:\oralyn-backend` by default.

On Windows, run Flutter through the space-free `O:\` alias of `D:\System Project`. See the [Android build instructions](README.md#verification) for the alias and bundled Flutter command.

Local tools and build caches live in `.tooling/`, temporary files in `.tmp/`, and server logs in `.local/logs/`. Older workspace files and the pre-consolidation backup are in `.local/archive/`. These folders are hidden in Windows Explorer's default view.

## Website commands on Windows

Run from the Oralyn checkout in PowerShell with Node 22 installed.

```powershell
$env:TEMP = 'D:\System Project\.tmp'
$env:TMP = $env:TEMP
$env:TMPDIR = $env:TEMP
$env:npm_config_cache = 'D:\System Project\.tooling\npm-cache'
$env:NEXT_TELEMETRY_DISABLED = '1'
Set-Location -LiteralPath 'D:\System Project\website\portal'
npm.cmd ci
npm.cmd run dev
```

The [portal README](website/portal/README.md) describes Clerk, FastAPI, deployment, and verification. See the [development log](docs/DEVELOPMENT_LOG.md) for implementation history.
