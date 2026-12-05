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
- The Vercel CLI was signed out. Local Vercel Dev detected both services but hit a Windows symlink error. The first attempt wrote roughly 57 MB to its default Windows builder cache on C:. The retry used D:. A hosted preview, project eligibility check and hosted workflow verification remain open. See the [deployment runbook](VERCEL_DEPLOYMENT.md) for local evidence and next deployment checks.
