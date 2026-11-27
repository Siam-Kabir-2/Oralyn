# Oralyn patient and doctor portals

The React portals share the Flutter app's Clerk instance, FastAPI service, and Supabase records. They use the existing screening and review contracts. The Patient portal saves screenings, requests a review from a verified doctor, and displays submitted feedback. The Doctor workspace opens assigned cases and saves or submits a structured review.

## Run locally

1. Use the repository's [FastAPI setup](../README.md#start-fastapi). The development API needs the current `main` migrations, including patient profile sync and patient-selected doctor assignment.
2. Set `ORALYN_WEB_ORIGINS=http://localhost:5173` in the backend environment and restart it. Supply a comma-separated list if serving more than one browser origin. Include `http://127.0.0.1:8081` if you also use the legacy prototype. Leave the default in place for that prototype when running it by itself.
3. In this directory, copy `.env.example` to `.env.local`. Set `VITE_CLERK_PUBLISHABLE_KEY` to the public key for the same Clerk instance used by the app. Set `VITE_ORALYN_API_ORIGIN` to the backend's browser-accessible origin. Use the full HTTPS origin when hosting the website over HTTPS. Vite's client environment contains public configuration only.
4. Run `npm ci` and `npm run dev` with Node 22. Open `http://localhost:5173/patient` or `http://localhost:5173/doctor`.

For a deployed portal, configure the web host to serve `index.html` on both portal paths and set the backend browser allowlist to the portal's actual origin. If the backend has a Clerk authorized-party allowlist, include the web origin and verify both app and web sign-in.

## Verify a cross-client case

Use a synthetic patient, a verified test doctor, and a synthetic image in an authorized development environment.

1. In Flutter, save a screening, select the test doctor, and consent to share the screening.
2. Sign in to the Doctor workspace and open the assignment. Save a draft, reload the case, then submit the review.
3. Refresh feedback on Flutter and on the Patient portal with the same patient account. Confirm both show the submitted review.
4. Repeat with the screening created on the Patient portal. Verify the selected doctor can open it, and check that a different doctor cannot open the assignment or its images.

Run `npm test` for the browser client's API contract tests and `npm run build` for the production bundle.
