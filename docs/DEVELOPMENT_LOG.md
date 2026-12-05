# Oralyn development log

Add an entry after each project change. Include the date, affected areas, decisions that matter for future work, verification performed, and any outstanding checks. Update the same entry when completing related follow-up work. Keep credentials and private records out of this file.

## 2026-12-05 — Next.js website migration and redesign

- Migrated `website/portal/` from Vite to the Next.js App Router on port 5173. Updated the package scripts and lockfile, removed the Vite entry point, and documented the Next.js build and deployment commands.
- Retained public, Clerk, workspace, case, and sandbox payment return URLs. The shared role layout preserves in-memory state when changing workspace sections. FastAPI remains responsible for authorizing record access.
- Redesigned the homepage, screening guide, care teams page, sign-in and access pages, and the Patient, Doctor, Lab, and Admin workspaces. The design uses Geist, existing Oralyn illustrations, a dense feature grid, a carousel of follow-up examples, a pausable services marquee, and GSAP scroll effects with reduced-motion support.
- The public connection variables are now `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `NEXT_PUBLIC_ORALYN_API_ORIGIN`. The previous names remain a fallback for existing installations.
- Verification passed for the production build, all 14 API and routing tests, and browser checks at seven viewport widths. Browser checks covered mobile navigation, the carousel, reduced motion, direct case links, legacy redirects, and HTTP 404 responses. The development Clerk instance rendered the sign-in form.
- Browser tests with synthetic sessions and records covered Admin authenticator state and lab setup, Doctor draft text across case tabs, lab ordering and reporting, prescription issuance, patient PDF downloads, role restrictions, and checkout return routing. Full authentication with a real account and hosted sandbox payment completion were outside this verification.
