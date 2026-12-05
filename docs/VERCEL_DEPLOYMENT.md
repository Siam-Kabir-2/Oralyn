# Oralyn Vercel deployment

The isolated `feature/vercel-unified-deployment` branch prepares one Vercel Services project. The original checkout and local FastAPI launcher remain available.

## Cloud deployment

- The original Preview `dpl_882BPb6wrGKRYY85ksaYbBoEgnCz` built one 455.42 MB FastAPI function. The existing project `oralyn-backend` uses the `backend` root and FastAPI preset. Its protected Preview returned 500, and the runtime identified a missing `CLERK_ISSUER`. Deployment-level overrides on that project returned `MISSING_SERVICES`.
- The isolated Hobby project `oralyn-unified-preview` uses the repository root, the Services preset, Node 22 and Vercel Authentication. Vercel required the first deployment in the Production slot. The protected bootstrap `dpl_5N3ShmEddUJ3X8FiWJcHgP8d7TpY` contains a placeholder only and was deployed with `--skip-domain`. The application's variables are scoped to Preview.
- Source deployments upload a filtered copy of the feature revision with the root `vercel.json`, both service sources and both lockfiles. The isolated project currently uses CLI source deployments. Check the Preview target and inspect both service builds before sending requests. The existing project continues to use production deployment `dpl_Ea8NpbvNRsxBiFeqrfhzwuSRsBR6`.
- Vercel reported two install scopes. Next.js 16.5.0 produced the App Router routes, and the FastAPI build used Python 3.13, the CPU lock and Large Functions. `vercel inspect` showed separate `services/web` and `services/backend/fastapi` outputs. The first unified Preview returned a homepage 404 with the parameterized fallback. The feature branch now uses the documented `/(.*)` fallback.

### Verified Preview

The [protected Preview](https://oralyn-unified-preview-r6g8zs9dr-siam-kabir-2s-projects.vercel.app) built source revision `b993702`. Vercel marked deployment `dpl_8VpETaW5nwZ5ygYQLcXC5EK6xm4e` READY and reported separate Next.js and 455.5 MB FastAPI outputs. [Build and function inventory](https://vercel.com/siam-kabir-2s-projects/oralyn-unified-preview/8VpETaW5nwZ5ygYQLcXC5EK6xm4e)

| Authenticated `vercel curl` check | Observed result |
| --- | --- |
| `/`, `/how-it-works`, `/doctor/cases` | HTTP 200. The HTML contained the Oralyn page and Next.js assets. |
| `/api/live`, legacy `/live` | HTTP 200, `online`. |
| `/api/health` | HTTP 503 before the first prediction. HTTP 200, `healthy`, after inference. This is per instance. |
| `POST /api/predict` with Vercel access and no Clerk token | HTTP 401. |
| `POST /api/predict` with a Clerk development session and a dark synthetic fixture | HTTP 200. SMART-OM returned `Oral_Cancer`, BMIOCD returned its two verification scores, and Grad-CAM decoded as a 224 × 224 JPEG. |
| `POST /api/predict` with the same session and a different synthetic fixture | HTTP 200. SMART-OM returned `Normal`, BMIOCD was skipped, and Grad-CAM decoded as a 256 × 256 JPEG. |

Prediction scores for both fixtures matched the local reference within 0.005. The checks invoked the prediction endpoint without creating screening records. The Clerk fixture user and session were removed after testing. The CLI-created automation credential was revoked, and an unsigned request redirected to Vercel Authentication.

## Services and routing

| Service | Source | Responsibility |
| --- | --- | --- |
| Website | `website/portal` | Next.js App Router, React, Clerk, and existing role workspaces. Uses same-origin `/api` on Vercel. |
| Shared API | `backend/main.py` → `backend/app/main.py` | The `main:app` entry point used by the Windows launcher. Registers screening, history, profiles, doctor onboarding, cases, messages, Admin, lab and care documents, and sandbox finance and payments. |
| Flutter | `lib/core/config/api_config.dart`, `lib/services/` | Reads the HTTPS origin from the screening-server setting or `ORALYN_API_BASE_URL`. Existing clients construct paths such as `/me`, `/screenings`, and `/doctor/cases` at that origin. |
| Data and identity | Clerk, Supabase, and `supabase/migrations/` | Clerk issues the session token. FastAPI verifies it and checks current roles, ownership, case assignment, facility membership and Admin proof. Supabase retains its existing RLS, private files and transaction rules. |

The Windows runtime at `D:\oralyn-backend` supplies private model files, Python, and local configuration. The repository's `backend/` is the deployable application.

The root `vercel.json` uses the current [Services routing syntax](https://vercel.com/docs/services/routing). Vercel passes the original pathname to FastAPI. `ORALYN_API_ROOT_PATH=/api` lets FastAPI match the prefixed routes and generate the corresponding documentation URLs. The multipart body guard recognizes both prefixes. The same project keeps old root API paths such as `/predict`, `/screenings`, and `/payments/sandbox/*`. Paths shared with website pages, including `/doctor/cases` and `/lab/orders`, select the legacy API route when the request carries a bearer header. FastAPI validates the token.

- `GET /api/live` checks the service without loading models. `GET /api/health` reports model readiness for the serving instance. In lazy mode it can return 503 until a valid, authorized screening warms that instance.
- `POST /api/predict` runs inference. `POST /api/screenings` saves a screening using the same engine. Flutter can point at the bare deployed HTTPS origin and keep its existing root paths.
- With `ORALYN_LAZY_SCREENING=1`, light routes start without importing PyTorch. The first screening loads the existing models under a per-process lock. Warm requests share the engine. In deployment mode, the engine serializes screening computations to keep peak overlay allocations from overlapping on one instance. The primary-model lock continues to protect the Grad-CAM hooks.
- Admin proof expires after 15 minutes, binds to the Clerk identity and session, and is validated with the same key across instances. Supabase tracks enrollment and replay protection.
- Private images and PDFs stream above 4 MB, after the existing authorization checks. Media types, file names, bytes and private cache headers are retained.

## Inventory and model storage

| Asset | Location | Inclusion |
| --- | --- | --- |
| Website code and assets | `website/portal/{app,src,public}`, package manifest and lockfile | Built by the Node 22 service. |
| Backend code and dependencies | `backend/main.py`, `backend/app/`, `backend/pyproject.toml`, `backend/uv.lock` | Python 3.13 on Linux x86-64 with CPU-only PyTorch and torchvision, headless OpenCV, Grad-CAM, JWT, image, multipart and PDF dependencies. Local development continues to use `requirements.txt`. |
| PDF assets | `backend/app/services/care_pdf.py`, `backend/app/assets/fonts/NotoSansBengali.ttf` (463,668 bytes), and font license | Bundled in the API. ReportLab renders in memory and caches PDFs in private Storage. |
| SMART-OM checkpoint | `D:\oralyn-backend\models\resnet50_smartom_best.pth` | 94,387,731 bytes. Two private Storage objects. |
| BMIOCD checkpoint | `D:\oralyn-backend\models\resnet50_bmiocd_binary_best.pth` | 94,373,431 bytes. Two private Storage objects. |

`.vercelignore` permits the service sources and build manifests. It excludes raw weights, local env files, caches, research files, test artifacts, Flutter and SDK files, training assets, archives and screenshots. Apply the existing migrations separately to the approved preview database.

The weights total 188,761,162 bytes. That exceeds Vercel Hobby’s 100 MB CLI source limit, and each checkpoint exceeds Supabase Free’s 50 MB per-object cap. The preparation script verifies both original hashes and writes four parts of at most 48,000,000 bytes. The API streams private object bytes to a temporary file, checks each part length and the assembled SHA-256, and atomically installs the file in its temporary cache. Valid cached weights avoid repeated downloads. [Vercel limits](https://vercel.com/docs/limits) · [Supabase file size limits](https://supabase.com/docs/guides/storage/uploads/file-limits) · [Vercel filesystem limits](https://vercel.com/docs/functions/runtimes)

The four parts are in the development project's private `oralyn-unified-preview-models` bucket. Anonymous object requests were rejected. A fresh authenticated download and reassembly matched the hashes of both original checkpoints.

| Checkpoint | Private part sizes in bytes | Verified SHA-256 |
| --- | --- | --- |
| SMART-OM | 48,000,000 + 46,387,731 | `6a649f91dd9c8ec5fb51bac4358431bc02bbe09bccf095eea1dbec3ee150510e` |
| BMIOCD | 48,000,000 + 46,373,431 | `99e774f47ae4dab349e687626f0a8e66ef815ec03407646e40c4cd221bd0b0a9` |

Inference retains both ResNet50 classifiers, four SMART-OM classes and two BMIOCD classes. It retains RGB resizing to 224 × 224, ImageNet normalization, class order from the checkpoint, and the existing top-class decision chain. `OPMD` and `Oral_Cancer` trigger BMIOCD. The deployment introduces no score threshold and retains the Grad-CAM target layer, JPEG overlay encoding and prediction schema.

## Platform limits and cost

The allowed upload source measured 1,351,053 bytes across 83 files. The locked Linux CPU dependencies measured **1,266,721,111 bytes installed**, before the final Vercel wrapper and build overhead. That requires Large Functions because the standard Python limit is 500 MB. It is below the published 5 GB beta limit. The project must accept Large Functions with Fluid Compute in a hosted preview. [Python runtime](https://vercel.com/docs/functions/runtimes/python) · [Large Functions beta](https://vercel.com/changelog/vercel-functions-can-now-be-up-to-5-gb-in-package-size)

Hobby supplies 2 GB RAM and one vCPU. Its 4.5 MB request ceiling is below Oralyn’s local 10 MiB image limit plus multipart overhead. A larger upload fails before reaching FastAPI. The 20 MiB request beta requires 4 GB memory on a paid plan. Before production, supporting the full existing limit on Hobby requires a private upload transport with short-lived owner-bound grants, server validation and client support. The preview retains the direct multipart contract for requests that fit. [Function limits](https://vercel.com/docs/functions/limitations#request-body-size)

Vercel Hobby includes 4 active CPU-hours, 360 provisioned GB-hours, one million invocations, 10 GB fast origin transfer, and 100 GB fast data transfer per month. Supabase Free includes 1 GB of Storage and separate monthly allowances of 5 GB uncached and 5 GB cached egress across the organization. The two models occupy about 0.189 GB. At most 26 full uncached downloads fit in 5 GB before other traffic. Use the platforms’ usage dashboards for current consumption. [Vercel Hobby](https://vercel.com/docs/plans/hobby) · [Supabase billing and quotas](https://supabase.com/docs/guides/platform/billing-on-supabase) · [Supabase egress](https://supabase.com/docs/guides/storage/serving/bandwidth)

## Local verification

The original backend and deployment branch returned identical prediction scores, model decisions, and Grad-CAM bytes across four generated fixtures. The real SMART-OM model triggered BMIOCD on one fixture. Invalid input returned HTTP 400. Two simultaneous requests returned the same results as sequential requests. These are software checks with generated pixels.

| Measurement | Local result |
| --- | --- |
| Candidate model load | 7.04 seconds wall, with both weights already on disk. |
| Resident memory after loading / peak working set | 762 MB / 1.71 GB for the one-thread Windows ASGI benchmark process. |
| Primary / secondary / Grad-CAM pass | 232 / 310 / 902 ms wall for sampled runs. |
| Warm API calls | 1.09–1.50 seconds wall and 1.06–1.45 CPU seconds across the four fixtures. |
| Two concurrent calls | 2.28 seconds total in the parity benchmark. |
| Largest tested request | 9,600,235 bytes, accepted locally. This exceeds the hosted Hobby cap. |
| Largest tested prediction response | 3,359,824 bytes. |
| Lazy API with a private-storage fixture | 11.70 seconds on the first authorized request and 0.98 seconds warm. The fixture served the four real checkpoint parts from disk and tested authenticated download behavior and hash verification. It did not measure network fetch. |
| Generated prescription / lab report | 13,037 bytes / 12,520 bytes for the synthetic records. |

At 1.45 CPU seconds per inference, the 4 CPU-hour Hobby allowance would cover about 9,900 warm inferences before model loading, other API calls or concurrency overhead. A flow that predicts and then saves separately can run inference twice. The request and egress limits may become binding sooner. These are local estimates rather than Vercel capacity measurements.

The Next.js production build and 14 website tests passed. All 77 Flutter tests passed using the documented O: alias. All 73 backend tests passed. They cover prefix routing, authorization, lazy initialization and binary streaming. The standalone real-model smoke test also passed. The local Vercel CLI detected both services and then failed to install its builders due to Windows symlink permissions. The hosted smoke tests covered Clerk bearer authentication and Supabase checkpoint retrieval. Full browser sign-in, Flutter workflows, persisted screenings and sandbox payment are separate release checks.

## Environment and preview

Set these variables in Vercel **Preview** first, using the designated development Clerk and Supabase environments. Keep secrets server-side, with service scope where available.

| Variables | Value or purpose |
| --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `NEXT_PUBLIC_ORALYN_API_ORIGIN` | Development Clerk public key and `/api`. |
| `CLERK_ISSUER`, `CLERK_AUTHORIZED_PARTIES`, `CLERK_AUDIENCE`, `CLERK_SECRET_KEY` | Issuer, applicable audience and origins, and server profile integration. Register the preview with Clerk. |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_STORAGE_BUCKET` | Existing private data and file access. |
| `ORALYN_WEB_ORIGINS` | Explicit browser origins. |
| `ORALYN_API_ROOT_PATH`, `ORALYN_LAZY_SCREENING`, `ORALYN_MODEL_STORAGE_BUCKET` | `/api`, `1`, and the private checkpoint bucket name. |
| `ORALYN_ENV_FILE`, `ORALYN_MODEL_DIR` | Local-only private paths when needed. |
| `ORALYN_ADMIN_TOTP_KEY` | Share the same secret across instances within one environment. |
| `ORALYN_SSLCOMMERZ_SANDBOX_STORE_ID`, `ORALYN_SSLCOMMERZ_SANDBOX_STORE_PASSWORD` | Sandbox merchant credentials when testing hosted payment. Checkout stays disabled for the initial preview. |
| `ORALYN_PAYMENT_CALLBACK_ORIGIN`, `ORALYN_PAYMENT_PATIENT_ORIGIN` | Bare HTTPS origins. Payment configuration appends the existing `/payments/sandbox/*` paths. Ensure the sandbox provider can reach them for callback testing. |
| `VERCEL_SUPPORT_LARGE_FUNCTIONS`, `OMP_NUM_THREADS`, `MKL_NUM_THREADS`, `MPLCONFIGDIR` | Use `1` for the Large Functions opt-in and each numerical runtime on Hobby. Set the Matplotlib cache to `/tmp/oralyn-matplotlib`. |

On D:, run `scripts/Prepare-Oralyn-Vercel-Models.py` with the existing model directory and a new output directory under `.tmp`. Preserve the checksum directory names as object paths when sending the parts to the private bucket. The original checkpoint files stay in place. Keep the Vercel CLI global config, cache, application data, dependencies, and temporary paths on D:.

```powershell
$env:TEMP = 'D:\System Project\.tmp'
$env:TMP = $env:TEMP
$env:TMPDIR = $env:TEMP
$env:LOCALAPPDATA = 'D:\System Project\.tooling\vercel-local-appdata'
$env:APPDATA = 'D:\System Project\.tooling\vercel-roaming-appdata'
$env:XDG_CACHE_HOME = 'D:\System Project\.tooling\vercel-xdg-cache'
$env:XDG_CONFIG_HOME = 'D:\System Project\.tooling\vercel-xdg-config'
$env:XDG_DATA_HOME = 'D:\System Project\.tooling\vercel-xdg-data'
$env:XDG_STATE_HOME = 'D:\System Project\.tooling\vercel-xdg-state'
$env:npm_config_cache = 'D:\System Project\.tooling\npm-cache'
$env:UV_CACHE_DIR = 'D:\System Project\.tooling\uv-cache'
$env:UV_PYTHON_INSTALL_DIR = 'D:\System Project\.tooling\uv-python'
$env:PYTHONDONTWRITEBYTECODE = '1'
$cli = 'D:\System Project\.tooling\vercel-cli\node_modules\.bin\vercel.cmd'
$config = 'D:\System Project\.tooling\vercel-config'
& $cli --global-config $config whoami
```

Link the authorized project from the feature worktree root and use `vercel deploy` for Preview. Verify protection, homepage, role routes, `/api/live`, then a real authorized prediction and model readiness. Test with synthetic records, verify the same screening through Flutter and web, and run hosted sandbox checkout only after confirming callback reachability. [Deployment protection](https://vercel.com/docs/deployment-protection)

## Rollback

Keep the existing mobile API origin and Windows backend until the hosted replacement passes model and workflow tests. If preview fails, continue using the existing origin. After cutover, revert the public alias and restore the prior mobile API origin if needed. Keep the matching database state, model versions, and Admin authenticator key available for rollback. A successful preview is a research deployment checkpoint. It does not establish healthcare production compliance.
