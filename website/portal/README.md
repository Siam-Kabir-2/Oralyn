# Oralyn website and workspaces

The public site is at `/`. Use `/workspace` to sign in and open the workspace for your verified role. Direct entry points include `/patient/screenings`, `/doctor/cases`, `/lab/orders`, and `/admin/labs`. The Next.js App Router website shares the Flutter app's Clerk instance, FastAPI service, and Supabase records. The standalone portals remain in Git history on `oralyn-web`.

Patients can create their account from the Patient portal. New doctors sign in or create an Oralyn account at `/doctor/apply`, submit their registration details, and check the application status at `/doctor/cases`. Lab staff use the account an Admin has linked to a facility.

## Run locally

1. Use the [shared FastAPI setup](../../README.md#start-fastapi) from this checkout. Apply its migrations to your development database, including `202611280002_lab_and_prescriptions.sql` and `20261128002413_admin_lab_provisioning.sql` for the Lab and staff workflows. Install the backend requirements to enable PDF generation.
2. Set `ORALYN_WEB_ORIGINS=http://localhost:5173,http://127.0.0.1:5173` in the backend environment before starting it. Include `http://127.0.0.1:8081` if you also use the legacy prototype. The API's `/openapi.json` should include `/admin/labs`, `/lab/orders`, and `/doctor/cases/{assignment_id}/prescriptions`.
3. In `website/portal/`, copy `.env.example` to `.env.local`. Set `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` to the public key for the same Clerk instance used by the app. Set `NEXT_PUBLIC_ORALYN_API_ORIGIN` to the backend's browser-accessible origin. Use the full HTTPS origin when hosting the website over HTTPS. Both values are public. The previous `VITE_` variable names are read as a fallback for existing local setups. Next.js reads `.env.development.local` in development and `.env.production.local` in production.
4. Run `npm ci` and `npm run dev` with Node 22. Use `http://localhost:5173`. In the Windows `D:\System Project` workspace, set these process variables before running npm so temporary files and caches stay on the authorized drive.

   ```powershell
   $env:TEMP = 'D:\System Project\.tmp'
   $env:TMP = $env:TEMP
   $env:TMPDIR = $env:TEMP
   $env:npm_config_cache = 'D:\System Project\.tooling\npm-cache'
   ```

For deployment, run `npm run build` with the production environment and run `npm start`, or deploy through a host that supports the Next.js App Router. The server handles deep links such as `/doctor/cases/<id>/lab-orders`. Set the backend browser allowlist to the portal's actual origin. If the backend has a Clerk authorized-party allowlist, include the web origin and verify both app and web sign-in. Set Flutter's `ORALYN_ADMIN_PORTAL_URL` to the deployed HTTPS `/admin` URL so authorized Admin accounts can open it from the app.

For the unified Vercel preview, use the repository-root Services configuration and `NEXT_PUBLIC_ORALYN_API_ORIGIN=/api`. The [deployment runbook](../../docs/VERCEL_DEPLOYMENT.md) covers routing, private model staging, preview verification and rollback.

The `app/` directory owns the routes and page metadata. The shared role layout preserves active workspace state during navigation, including the Admin authenticator session and Doctor case tabs. FastAPI authorizes workspace operations and serves private records. Develop public pages in `app/`, the shared public shell in `src/site.jsx`, and the portal behavior in `src/PortalRuntime.jsx` and the role components. Record changes in the [development log](../../docs/DEVELOPMENT_LOG.md).

## Admin portal

A trusted database operator provisions an Admin by setting `profiles.application_role = 'admin'` for the Clerk user ID matched to a verified account. Sign in with that verified account and open `/admin/overview`. FastAPI checks the current database role on every Admin API request. Admin writes recheck that role in the same transaction as the change and audit event.

Apply `202612050001_admin_authenticator.sql` and set the backend-only `ORALYN_ADMIN_TOTP_KEY` before deploying the updated backend and portal. Generate a dedicated Fernet key with `python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"` in a private terminal and store it in the server's secret manager. Every backend replica needs the same key. Keep it across deployments so existing enrollments remain readable.

For the Windows development installation, the launcher can read the machine user's DPAPI-protected key from `.local/secrets/admin-totp.dpapi`. Start the portal's local backend with `./Start-Oralyn-Server.ps1 -Port 8001 -WithoutTunnel`.

After signing in to Clerk, the Admin opens `/admin/overview`, scans a newly issued QR code with Google Authenticator or a compatible app, and enters a 6-digit code. On later visits the Admin gives a fresh code to open the workspace for 15 minutes. If an Admin loses their device, a trusted database operator verifies their identity and removes the matching enrollment from `oralyn_private.admin_authenticators` by `admin_reference`, then the Admin signs in and enrolls again.

- **Doctors** supports reviewing pending applications, suspending verified doctors, and reinstating suspended doctors. Suspension blocks access to assigned case records, messages, and images during the suspension. Reinstatement restores access to existing active assignments.
- **Patients** supports restricting and restoring screening and review requests. A restricted patient can read their existing saved results and submitted feedback.
- **Consultation fees** are configured per doctor in BDT and stored in minor units. A blank fee clears the configured amount.
- **Activity** shows the operator, record reference, action, and time. Use administrative reasons for rejections, suspensions, and patient restrictions.

Run `supabase/tests/admin_portal_checks.sql` on a disposable development database after applying the migration. Its synthetic records roll back at the end.

## Lab and prescription workflow

After applying the `admin_lab_provisioning` migration and deploying the backend and website from the same branch, open **Admin → Labs**. This migration depends on the Admin and Lab migrations. Create a facility, select it, and enter the verified email of a dedicated Oralyn account. The account holder signs in to Oralyn once so its verified email can be looked up. Review the match, enter the name to print on reports, and choose **Grant facility access**.

Existing patient screenings and doctor records stay with their original accounts. When staff membership ends, choose **Remove access** on that facility's staff list. The Admin Activity page records facility creation, assignment, and removal. Facilities control where orders can be sent and who can process them.

1. In Flutter's assigned case detail or the Doctor workspace, open the case and choose **Order lab tests**. Choose a facility and one or more tests, then send the order. If the catalog has tests and no facilities, create an active facility under **Admin → Labs and staff**, then refresh the Doctor's catalog. At least one staff member needs facility access to process its orders.
2. In the Lab workspace, open the order, start it, and publish the findings and summary.
3. In the Doctor workspace or Flutter, refresh the case documents and issue the clinician's prescription.
4. In the Patient portal or Flutter History, open the same screening, check its lab status, and save the two PDFs.

The report and prescription records retain their authors and content. FastAPI generates their PDFs on the first authorized download and caches them in the private `care-documents` bucket. Each download checks current ownership, doctor assignment, or lab membership. Lab orders created with a sandbox payment requirement enter the lab queue after payment verification.

Run `supabase/tests/lab_and_prescriptions_checks.sql` on a disposable database to check facility isolation, current case access, retries, and report publication with rollback-only fixtures.

Apply `202611280005_lab_portal_catalog.sql` after the sandbox migrations to give active Lab staff access to the **Catalog** tab. It shows the diagnostic tests from the same catalog doctors use for referrals, the staff member's active facilities, and any configured sandbox test prices. Verify access with `supabase/tests/lab_portal_catalog_checks.sql`.

## SSLCommerz sandbox checkout

Apply `202611280003_sandbox_checkout.sql`, `202611280004_sandbox_withdrawals.sql`, and `202612050002_sandbox_finance_views.sql` in order after the lab migration. Both checkout flags default to off, so the finance dashboard can open independently of hosted checkout. Use a disposable staging database, synthetic accounts, SSLCommerz sandbox credentials, and publicly reachable HTTPS origins for hosted checkout.

| Server variable | Value |
| --- | --- |
| `ORALYN_SSLCOMMERZ_SANDBOX_STORE_ID` | Sandbox merchant store ID |
| `ORALYN_SSLCOMMERZ_SANDBOX_STORE_PASSWORD` | Sandbox merchant secret |
| `ORALYN_PAYMENT_CALLBACK_ORIGIN` | Public HTTPS origin of FastAPI |
| `ORALYN_PAYMENT_PATIENT_ORIGIN` | HTTPS origin serving the Patient portal and payment status |

Configure SSLCommerz IPN at `/payments/sandbox/ipn` on the callback origin. Use doctor consultation fees and `oralyn_private.lab_test_catalog.checkout_price_minor` values between 1,000 and 50,000,000 paisa for paid services. Once the sandbox credentials and HTTPS origins are configured, a trusted database operator enables the relevant row in `oralyn_private.checkout_settings` on staging to run the hosted test. A zero or unset consultation price can continue through the direct review flow.

FastAPI validates payment directly with SSLCommerz before settling. The database attaches a case entitlement or releases an order and writes one ledger entry in the same transaction. The ledger records the sandbox consultation split of 80% doctor and the balance to the platform. Sandbox lab proceeds are recorded without referral credits. A validated payment that cannot be fulfilled, or that the gateway marks high risk, is recorded as held for manual review. Interrupted initialization requires reconciliation with the sandbox merchant before reopening it. The same order or screening never creates a second gateway transaction automatically.

Verified doctors can open Sandbox earnings on web or Flutter and request a simulated withdrawal. Pending requests reserve test credits. The web Admin Finance section shows doctor balances, withdrawal requests, and the transaction ledger. It records approvals and rejections with the operator and time. Rejection releases the reserve and requires a reason. All balances and decisions use sandbox credits.

In Flutter, return to Oralyn after the hosted checkout. The payment screen checks the existing receipt as the app resumes, then refreshes the case when you go back. Test a delayed callback by returning before verification and waiting for the next status check.

Run `supabase/tests/sandbox_checkout_checks.sql` in a disposable database for rollback-only tests. For the full browser check, complete one hosted sandbox checkout and compare the verified receipt, case access or lab queue, and ledger entry. Send the same IPN again and confirm there is still one ledger entry. For a consultation, submit a sandbox withdrawal and verify the reserve, Admin decision, and updated doctor balance. [SSLCommerz integration guide](https://developer.sslcommerz.com/doc/v4/)

## Manual verification

### Connect the app and website

1. Use the same development Clerk instance and FastAPI origin in both clients. In Flutter, set **Profile → Screening server** to that FastAPI origin. On the website, set `NEXT_PUBLIC_ORALYN_API_ORIGIN` and restart Next.js. The backend must allow the exact browser origin in `ORALYN_WEB_ORIGINS`.
2. Use separate browser profiles or sign out when switching roles. Prepare a test patient, a verified test doctor, an Admin, and a Lab staff account with active membership in a test facility. Use a synthetic screening image. Start the first pass with both sandbox checkout flags off.

### Check the case, lab workflow, and prescription

1. As the patient in Flutter, save a screening. Open it in **History**, choose **Assign a verified Doctor**, select the test doctor, and consent. Confirm that the same screening and assignment status appear under `/patient` when signed in as the same patient.
2. As the doctor on `/doctor`, open **Assigned cases** and select that case. Save a draft, reload to confirm it persisted, then submit the review. Check the same feedback on the patient website and in Flutter.
3. Open **Private case messages** on the web case. Send a synthetic message and reply from Flutter. Confirm both messages appear in the same thread. Open the doctor workspace under a different doctor account and confirm that account cannot open the case or its messages.
4. In the Doctor case, select **Order lab tests**, choose the test facility and a catalog test, and submit. As the Lab account on `/lab`, open **Orders**, select the order, start it, and publish a synthetic report. Check that the order appears only for the assigned facility. Open **Catalog** to check the facility and active tests once migration `202611280005` is installed.
5. As the doctor, select **Write prescription** and enter English fixture text for the diagnosis, medication directions, care advice, and follow-up. As the patient, open the original case and download the lab report and prescription from both clients. The prescription should show the patient, prescriber and registration number, issue date, medication table, and follow-up. For a multi-page sample, verify that continued directions carry the medication name.
6. As the Admin on `/admin`, open **Doctors**, **Patients**, and **Activity**. Perform a change on a dedicated test record and confirm that **Activity** lists it. Check that the patient and doctor accounts cannot open the Admin workspace.

### Check sandbox payments

Run this pass after the SSLCommerz staging setup above. Use sandbox payment details and a new screening.

1. Set a nonzero fee on the test doctor, enable consultation checkout in staging, and request a review from Flutter. Check the quoted amount. Before completing checkout, confirm the case has not reached the doctor.
2. Complete the hosted sandbox checkout and return to Flutter. The payment screen should show **Sandbox payment verified** after the callback. Tap **Back to case** and confirm the assignment appears for the doctor. Refresh the browser receipt and confirm that retrying the same callback leaves one ledger entry.
3. Set a sandbox price on the lab test, enable lab checkout in staging, and create a lab order. Confirm it stays out of the Lab queue until the patient completes checkout. Use `/patient` for this pass and confirm that the paid order then appears in the queue.
4. As the doctor, open **Sandbox earnings** and request a simulated withdrawal. Confirm the pending amount is reserved. Review the request under **Finance** on `/admin` and check the updated balance on the doctor account.

Run `npm test` for the browser client's API contract tests and `npm run build` for the production bundle.
