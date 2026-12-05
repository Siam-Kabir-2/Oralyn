# Oralyn development log

Add an entry after each project change. Include the date, affected areas, decisions that matter for future work, verification performed, and any outstanding checks. Update the same entry when completing related follow-up work. Keep credentials and private records out of this file.

## 2026-12-05 — Next.js website migration and redesign

- Migrated `website/portal/` from Vite to the Next.js App Router on port 5173. Updated the package scripts and lockfile, removed the Vite entry point, and documented the Next.js build and deployment commands.
- Retained public, Clerk, workspace, case, and sandbox payment return URLs. The shared role layout preserves in-memory state when changing workspace sections. FastAPI remains responsible for authorizing record access.
- Redesigned the homepage, screening guide, care teams page, sign-in and access pages, and the Patient, Doctor, Lab, and Admin workspaces. The design uses Geist, existing Oralyn illustrations, a dense feature grid, a carousel of follow-up examples, a pausable services marquee, and GSAP scroll effects with reduced-motion support.
- The public connection variables are now `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `NEXT_PUBLIC_ORALYN_API_ORIGIN`. The previous names remain a fallback for existing installations.
- Verification passed for the production build, all 14 API and routing tests, and browser checks at seven viewport widths. Browser checks covered mobile navigation, the carousel, reduced motion, direct case links, legacy redirects, and HTTP 404 responses. The development Clerk instance rendered the sign-in form.
- Browser tests with synthetic sessions and records covered Admin authenticator state and lab setup, Doctor draft text across case tabs, lab ordering and reporting, prescription issuance, patient PDF downloads, role restrictions, and checkout return routing. Full authentication with a real account and hosted sandbox payment completion were outside this verification.

## 2026-12-05 — Unified Vercel preview preparation

- Created the isolated `feature/vercel-unified-deployment` worktree and recorded the active website and shared FastAPI baseline. Kept the local launcher and original working checkout in place.
- Added a Vercel Services configuration with a same-origin `/api` path, root API compatibility for existing Flutter clients, and allowlisted deployment sources.
- Locked the Linux CPU dependencies and prepared both original checkpoints for private Storage. Added verified, atomic reassembly, deferred model loading in deployment mode, and streaming for large authorized file downloads.
- The lock installed to 1,266,721,111 bytes before Vercel packaging. The candidate requires Large Functions. Hobby's 4.5 MB request limit remains below the existing local image limit and blocks production parity for larger uploads.
- The website production build, 14 web tests, 73 backend tests, and 77 Flutter tests passed. Four generated fixtures matched the existing predictions and Grad-CAM bytes. A local Storage fixture reassembled both real checkpoints and served a prefixed prediction with BMIOCD verification.
- Local Vercel Dev detected both services but hit a Windows symlink error. The first attempt wrote roughly 57 MB to its default Windows builder cache on C:. The retry and subsequent deployment work used D:. See the [deployment runbook](VERCEL_DEPLOYMENT.md) for the measurements and hosted checks.

### Protected Preview investigation

- Verified through the authenticated CLI that the GitHub-triggered Preview built one FastAPI function because the existing Vercel project uses the `backend` root and FastAPI preset. Authenticated HTTP requests returned 500, and Vercel runtime logs identified a missing Clerk issuer.
- Set non-secret environment values for the feature branch in Preview. Tested deployment-level root and framework overrides without changing the existing production target. Vercel still failed to discover both services.
- With authorization, bootstrapped the isolated `oralyn-unified-preview` Hobby project with a protected placeholder and configured the repository root, Services preset and Node 22. Set application variables for Preview, including the Clerk issuer and development secrets. The existing production target remained in place.
- Uploaded four checkpoint parts to the approved private development bucket. Anonymous access was rejected. A download and reassembly matched both original SHA-256 hashes.
- Confirmed independent Next.js and FastAPI builds in Vercel. Replaced the homepage fallback with the Services wildcard documented by Vercel after the first unified deployment returned 404 at `/`.
- Verified the corrected protected Preview. The homepage, role page, API liveness, authenticated screening, both ResNet50 models, conditional chaining and Grad-CAM all passed. Readiness moved from HTTP 503 to 200 after inference. Removed the temporary Clerk test user and revoked the CLI verification credential. See the [deployment runbook](VERCEL_DEPLOYMENT.md#verified-preview) for the deployment ID and results.
