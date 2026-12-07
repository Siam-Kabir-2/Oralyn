# Oralyn Vercel deployment

## University demonstration

Oralyn runs at [oralyn-unified-preview.vercel.app](https://oralyn-unified-preview.vercel.app) in the Production environment of the existing unified Vercel project. It uses both existing CPU ResNet50 checkpoints, Grad-CAM, Clerk and the private development Supabase project. [Current production build](https://vercel.com/siam-kabir-2s-projects/oralyn-unified-preview/8GioP3ZjrbMVP29eVRT5UZcwenqt)

[oralyn.siam-kabir.com](https://oralyn.siam-kabir.com) is a verified HTTPS alias for that same deployment and the default API origin in Android build 29. Namecheap BasicDNS hosts the `oralyn` CNAME. The homepage, Clerk sign-in, authenticated Patient API and screening history passed on the custom hostname.

- Flutter defaults to the custom domain and uses the existing root API routes. [Oralyn 1.6.9 build 29](../releases/oralyn-1.6.9-build29-guide-chat.apk) includes the illustrated Oral Health Guide and the Patient Chat unread dot. The app automatically ignores the retired Oralyn tunnel address. Tap **Restore default server** if an older server override is saved. Admins open their workspace from **Open Admin Portal**. The APK uses the same demo signing certificate as build 28. Installation and Google registration on a physical Android device remain to be verified.
- The existing Lab catalog migration is active. Lab staff see facilities where they hold active membership. The university demo Lab test costs BDT 50 in the sandbox. Existing unpriced Lab orders still follow their original workflow.
- This deployment uses SSLCommerz's documented test store and sandbox endpoints. Use only the provider's test card and OTP. Successful payments are validated by Oralyn's backend against the sandbox before assignment or Lab processing. [SSLCommerz sandbox documentation](https://sandbox-gw.sslcommerz.com/docs)
- Synthetic Patient, Doctor and Lab sign-ins are stored privately under the active checkout's `.local/secrets/` directory. Keep the file off Git and outside presentation materials. Use the synthetic accounts and images during the demonstration.
- Production serves the public pages on the stable domain. Private workflows still require Clerk, role checks and scoped Supabase access. Preview deployment protection remains in place. The stable callback accepts gateway traffic and verifies the transaction and amount with SSLCommerz.
- If the stable domain times out before an HTTPS connection, retry on another network. In the workstation check, DNS returned valid Vercel addresses, but two edge addresses timed out at TCP connect. Both addresses returned by the Cloudflare Private DNS hostname `one.one.one.one` served the same hostname over HTTPS. Android users can test with mobile data or Private DNS while retaining the same app server URL. [Cloudflare Android Private DNS](https://developers.cloudflare.com/1.1.1.1/setup/android/)
- The current web build matches the Flutter app's navy and blue palette. The release applied the two updated stylesheets and Clerk appearance to the previous Production source and verified that Vercel built both services before assigning the existing domain. [Previous production build](https://vercel.com/siam-kabir-2s-projects/oralyn-unified-preview/BHpmV1y1echh3ZxzQk83EcrBYhqT)
- The responsive layout and per-tab Admin verification are live on both domains. The existing 15-minute proof remains bound to the Clerk session. The release kept the existing FastAPI source and Vercel Services routing. [Previous web release](https://vercel.com/siam-kabir-2s-projects/oralyn-unified-preview/ABy9EGcJFgNpUhzwtkoYbnYnduku)
- On 2026-12-06, the Grad-CAM release began applying EXIF orientation before inference. Authenticated synthetic portrait and landscape tests matched physically upright inputs, including the conditional verification model. Both History routes returned the same new screening, and its archived original retained the exact upload bytes. Older overlays remain as saved. The previous Production deployment is `dpl_AkBBg3RJceZU6Fa7KuKYQYvyhsMd` if a rollback is required.
- Verified live with synthetic data. Both models and Grad-CAM passed, including a 5.41 MB private upload. Both SSLCommerz test payments settled. Patient history and feedback, Doctor review, messaging, Admin TOTP, Lab queue and reporting, and both private PDFs passed. The demo keeps one synthetic paid case for use in the presentation. Temporary privileged test access was removed.

This university demo uses free-tier hosting and a development Clerk instance. Before any use with real patient information, complete the applicable privacy and clinical review, separate demo and patient data, review database grants, and implement operating controls for staging retention, abuse limits, backups and monitoring. The benchmark and estimated free-tier limits below still apply.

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

## Production-readiness verification

On 2026-12-05, the [protected readiness Preview](https://oralyn-unified-preview-1inqhe389-siam-kabir-2s-projects.vercel.app) built `ef75989` as deployment `dpl_8uscbw3WHWvjzY14BFZR7WesSjt4`. Both services are present and use the same two checkpoint hashes. The follow-up on 2026-12-06 used the same protected Preview and a disposable synthetic case. Production cutover remains blocked. [Deployment and build inventory](https://vercel.com/siam-kabir-2s-projects/oralyn-unified-preview/8uscbw3WHWvjzY14BFZR7WesSjt4)

### Cloud benchmark

| Measurement | Observed result |
| --- | --- |
| Vercel platform startup | 1,777 ms for the sampled cold health invocation. The first prediction entered a prestarted Python service and still had to load both models. |
| First model-backed prediction | 11.238 s end to end over authenticated HTTPS. Vercel recorded 10.650 s function duration and 7.267 s CPU. |
| Model initialization | 8.055–8.335 s elapsed, 5.119–5.557 s process CPU across three newly loaded Python processes. |
| Six sequential warm predictions | Median 2.183 s end to end, range 1.936–2.716 s. Vercel attributed 0.602–0.754 CPU seconds per call. |
| Four overlapping small inferences | All scores and Grad-CAM JPEG SHA-256 values matched their sequential references. Batch completed in 6.428 s including CLI startup. Vercel reported a 1,772 MB peak against 2,048 MB provisioned. |
| Two overlapping near-limit inferences | Synthetic PNGs of 9,990,384 and 10,276,452 bytes returned HTTP 200 in 17.527 and 18.266 s. Both overlays decoded at the expected sizes and had different hashes. Vercel attributed 4.248–4.546 CPU seconds and up to 1,596 MB peak. |
| Per-process readiness | `/api/health` returned 503 on a separately routed prewarmed instance after the inference batch. Keep `/api/live` as the liveness probe and treat model readiness as instance-local. |
| Checkpoint cache | Three observed processes fetched four parts each, totaling 566,283,486 response bytes with Supabase CDN `HIT` headers. The process used for the 11-request inference benchmark downloaded one set and reused the in-memory models for subsequent calls. |
| 5.41 MB private image | Two synthetic completions took 21.161–23.389 s end to end. The original was returned byte-for-byte. A first Grad-CAM download returned 503. A subsequent fixture returned the overlay from both web and legacy API routes. |

Supabase's edge logs independently reported 16 checkpoint GETs and 755,044,648 cached response bytes in the first filtered test window. The follow-up window showed another 188,761,162 cached checkpoint bytes and 20,266,836 uncached staging bytes for the two near-limit images. The five checkpoint downloads totaled 943,805,810 cached bytes across the two windows. These are bucket-level response measurements. Supabase bills aggregate usage at the organization level.

### Direct upload and shared history

- A web or Flutter image over 4,000,000 bytes can request a signed direct upload to the private development bucket `screening-upload-staging`. The client uses the single-object Storage URL without a Clerk token or cookies. The application ticket expires after 15 minutes and binds the object, byte count and optional save idempotency key to the original Clerk user and session.
- FastAPI rechecks the session and account restrictions, limits the downloaded body to the declared size, validates the decoded image, and uses the existing screening and persistence services. Existing multipart endpoints still accept their original contracts. An already saved idempotency key returns the existing record.
- The staging bucket accepts up to 10 MiB and the application allows up to four million decoded pixels. The two size limits apply independently. The direct upload capability is enabled by a Preview-only `ORALYN_UPLOAD_TICKET_KEY` containing at least 32 bytes of random material. Preview telemetry is enabled through `ORALYN_SCREENING_METRICS=1`.
- A signed Supabase Storage upload URL can remain write-capable for two hours. FastAPI deletes completed and invalid staging files. Run [Prune-Oralyn-Screening-Staging.py](../scripts/Prune-Oralyn-Screening-Staging.py) first in dry-run mode and then with `--apply` to delete expired objects older than three hours. Set the intended project's Storage origin and server secret in the process environment. Automated cleanup and a shared grant issuance limit are cutover gates.
- Live checks rejected unsigned grants, completion from another Clerk session, completion before upload, and anonymous staging access. A 5,408,811-byte synthetic PNG saved idempotently and appeared in both route families. A second patient received 404 for the record and its original image. The Flutter prediction and history repositories ran in a host-side test against Preview. They saved a large fixture and the Next.js API client read the same record before deletion. The test supplied Preview authentication only to its Vercel transport. A physical Android device and the browser sign-in flow remain separate checks.

### Capacity planning

- Vercel Hobby includes 14,400 active CPU seconds per month. Reserving 25% for other traffic, 0.9–1.3 CPU seconds per small screening gives an estimated 8,300–12,000 single-pass calls per month. The two near-limit measurements imply a CPU-only ceiling of about 2,400–2,500 such calls under the same reserve. Flutter can use two model passes when it predicts and then saves. Cold model loads and other workflows further reduce capacity. [Vercel Hobby](https://vercel.com/docs/plans/hobby)
- Each cold model process serves 188.76 MB of checkpoint traffic. Budget about 19 cold process downloads in either 5 GB egress pool with roughly one quarter held back for other traffic. A process that starts every day will exceed one pool in a month at that rate. Supabase cached and uncached quotas are independent.
- The 5.41 MB fixture plus its 1.21 MB overlay requires about 6.62 MB of retained Storage. With a 25% reserve and the two checkpoints already present, about 84 comparable fixtures fit before other stored assets. One staged download plus viewing the original and overlay once uses about 12.03 MB of Storage egress. Under the same reserve about 310 such sessions fit into 5 GB before uncached cold downloads or other organization usage. Existing usage, real image mix and record retention reduce those figures.

### Live role and payment verification

| Workflow | Live result |
| --- | --- |
| Patient and Doctor | Owner history and assigned case passed. Doctor saved and submitted a review. Patient received feedback. An unrelated user could not access the screening, and sharing without consent was rejected. |
| Admin | A real development Clerk browser password sign-in provided recent first-factor proof. The Admin enrolled and verified TOTP, then loaded the synthetic facility's staff list. The same request without Admin proof returned 403. |
| Lab | Doctor created an order. Lab staff accessed their scoped queue, started a legacy fixture and submitted the report. An unpaid synthetic order with a price returned 402. The live catalog uses an older function and returns 403 to Lab staff. The checked-in `202611280005_lab_portal_catalog.sql` is the intended version. Verify and align the shared development schema before repeating the full Lab UI. |
| Messaging | Patient and Doctor exchanged two persisted messages. A retry returned the same message, and an unrelated user received 404. |
| Prescriptions and PDFs | Doctor issued the synthetic prescription. Patient downloaded prescription and lab-report PDFs, then re-fetched identical bytes. An unrelated user received 404 for both. |
| Sandbox payment | Quote returned 503 with sandbox checkout disabled. The unsigned IPN request redirected to Vercel Authentication. All five active Lab tests had no configured checkout price. A hosted checkout requires the approved sandbox merchant, agreed test prices, and a callback that the gateway can reach while the Preview remains protected. |

The scoped test case, its Lab orders, messages, prescription, PDFs, role profiles and Admin authenticator were removed. Disposable Clerk sessions and accounts were revoked and removed. The Preview test credential was revoked and unsigned access still requires Vercel Authentication.

### Security and release gates

- Keep Vercel Authentication, development Clerk credentials and private Supabase Storage on Preview. Verify web and native JWT issuer, audience and authorized parties with actual client sessions before enabling stricter audience or origin enforcement. Document required key rotation, audit evidence, incident ownership, deletion and restore drills and access review before cutover.
- Supabase confirmed that screening, staging, models and care-document buckets are private. The staging bucket has no dedicated client policy. The database advisor flagged 18 signed-in `SECURITY DEFINER` functions. Review their grants and actor predicates individually during cutover, along with private API cache headers. The npm production dependency audit reported zero advisories at verification time. [Supabase security advisor](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)
- Complete the actual Android app check, full Lab catalog workflow and gateway checkout, callback, and reconciliation. Investigate the one transient Grad-CAM download failure and repeat larger concurrent request tests at the intended throughput. Enable automated staging cleanup and distributed grant quotas before patient use.
- On Hobby, use personal non-commercial research data. Confirm the laws and clinical governance that apply to the intended deployment. For HIPAA-regulated data, Vercel requires prior written approval and Supabase requires a signed BAA and its HIPAA add-on. [Vercel Hobby terms](https://vercel.com/docs/plans/hobby) · [Vercel healthcare guidance](https://vercel.com/kb/guide/hipaa-compliance-guide-vercel) · [Supabase HIPAA projects](https://supabase.com/docs/guides/platform/hipaa-projects)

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
