# Oralyn web portals

The React portals share the Flutter app's Clerk instance, FastAPI service, and Supabase records. They use the existing screening and review contracts. The Patient portal saves screenings, requests a review from a verified doctor, and displays submitted feedback. The Doctor workspace opens assigned cases and saves or submits a structured review.

## Run locally

1. Use the repository's [FastAPI setup](../README.md#start-fastapi) and apply the tracked migrations to your development database in order, including `202611280002_lab_and_prescriptions.sql`. Install the backend requirements to enable PDF generation.
2. Set `ORALYN_WEB_ORIGINS=http://localhost:5173` in the backend environment and restart it. Supply a comma-separated list if serving more than one browser origin. Include `http://127.0.0.1:8081` if you also use the legacy prototype. Leave the default in place for that prototype when running it by itself.
3. In this directory, copy `.env.example` to `.env.local`. Set `VITE_CLERK_PUBLISHABLE_KEY` to the public key for the same Clerk instance used by the app. Set `VITE_ORALYN_API_ORIGIN` to the backend's browser-accessible origin. Use the full HTTPS origin when hosting the website over HTTPS. Vite's client environment contains public configuration only.
4. Run `npm ci` and `npm run dev` with Node 22. The portal paths are `/patient`, `/doctor`, `/admin`, and `/lab`.

For a deployed portal, configure the web host to serve `index.html` on the portal paths and set the backend browser allowlist to the portal's actual origin. If the backend has a Clerk authorized-party allowlist, include the web origin and verify both app and web sign-in.

## Admin portal

A trusted database operator provisions an Admin by assigning `profiles.application_role = 'admin'` to a known Clerk account. FastAPI checks the current database role on every Admin API request. The Admin writes recheck that role inside the same transaction as the change and audit event.

- **Doctors** supports reviewing pending applications, suspending verified doctors, and reinstating suspended doctors. Suspension blocks access to assigned case records, messages, and images during the suspension. Reinstatement restores access to existing active assignments.
- **Patients** supports restricting and restoring screening and review requests. A restricted patient can read their existing saved results and submitted feedback.
- **Consultation fees** are configured per doctor in BDT and stored in minor units. A blank fee clears the configured amount.
- **Activity** shows the operator, record reference, action, and time. Use administrative reasons for rejections, suspensions, and patient restrictions.

Run `supabase/tests/admin_portal_checks.sql` on a disposable development database after applying the migration. Its synthetic records roll back at the end.

## Lab and prescription workflow

A trusted database operator registers facilities in `oralyn_private.lab_facilities`, assigns the `lab_staff` application role to the appropriate existing Clerk profiles, and creates their active `oralyn_private.lab_staff_memberships`. Each membership supplies the provider name recorded on reports. Tests are loaded from the shared lab catalog. Facilities control where orders can be sent and who can process them.

1. In Flutter's assigned case detail or the Doctor workspace, select a facility and one or more tests and send the order.
2. In the Lab workspace, open the order, start it, and publish the findings and summary.
3. In the Doctor workspace or Flutter, refresh the case documents and issue the clinician's prescription.
4. In the Patient portal or Flutter History, open the same screening, check its lab status, and save the two PDFs.

The report and prescription records retain their authors and content. FastAPI generates their PDFs on the first authorized download and caches them in the private `care-documents` bucket. Each download checks current ownership, doctor assignment, or lab membership. Lab orders created with a sandbox payment requirement enter the lab queue after payment verification.

Run `supabase/tests/lab_and_prescriptions_checks.sql` on a disposable database to check facility isolation, current case access, retries, and report publication with rollback-only fixtures.

Apply `202611280005_lab_portal_catalog.sql` after the sandbox migrations to give active Lab staff access to the **Catalog** tab. It shows the diagnostic tests from the same catalog doctors use for referrals, the staff member's active facilities, and any configured sandbox test prices. Verify access with `supabase/tests/lab_portal_catalog_checks.sql`.

## SSLCommerz sandbox checkout

Apply `202611280003_sandbox_checkout.sql` and `202611280004_sandbox_withdrawals.sql` in order after the lab migration. Both checkout flags default to off and the existing free case flow stays available. Use a disposable staging database, synthetic accounts, SSLCommerz sandbox credentials, and publicly reachable HTTPS origins.

| Server variable | Value |
| --- | --- |
| `ORALYN_SSLCOMMERZ_SANDBOX_STORE_ID` | Sandbox merchant store ID |
| `ORALYN_SSLCOMMERZ_SANDBOX_STORE_PASSWORD` | Sandbox merchant secret |
| `ORALYN_PAYMENT_CALLBACK_ORIGIN` | Public HTTPS origin of FastAPI |
| `ORALYN_PAYMENT_PATIENT_ORIGIN` | HTTPS origin serving the Patient portal and payment status |

Configure SSLCommerz IPN at `/payments/sandbox/ipn` on the callback origin. Use doctor consultation fees and `oralyn_private.lab_test_catalog.checkout_price_minor` values between 1,000 and 50,000,000 paisa for paid services. A trusted database operator enables the relevant row in `oralyn_private.checkout_settings` after verifying the sandbox callback. A zero or unset consultation price can continue through the direct review flow.

FastAPI validates payment directly with SSLCommerz before settling. The database attaches a case entitlement or releases an order and writes one ledger entry in the same transaction. The ledger records the sandbox consultation split of 80% doctor and the balance to the platform. Sandbox lab proceeds are recorded without referral credits. A validated payment that cannot be fulfilled, or that the gateway marks high risk, is recorded as held for manual review. Interrupted initialization requires reconciliation with the sandbox merchant before reopening it. The same order or screening never creates a second gateway transaction automatically.

Verified doctors can open Sandbox earnings on web or Flutter and request a simulated withdrawal. Pending requests reserve test credits. The web Admin Finance section records an approval or a rejection with the operator and time. Rejection releases the reserve and requires a reason. All balances and decisions use sandbox credits.

In Flutter, return to Oralyn after the hosted checkout. The payment screen checks the existing receipt as the app resumes, then refreshes the case when you go back. Test a delayed callback by returning before verification and waiting for the next status check.

Run `supabase/tests/sandbox_checkout_checks.sql` in a disposable database for rollback-only tests. For the full browser check, complete one hosted sandbox checkout and compare the verified receipt, case access or lab queue, and ledger entry. Send the same IPN again and confirm there is still one ledger entry. For a consultation, submit a sandbox withdrawal and verify the reserve, Admin decision, and updated doctor balance. [SSLCommerz integration guide](https://developer.sslcommerz.com/doc/v4/)

## Verify a cross-client case

Use a synthetic patient, a verified test doctor, and a synthetic image in an authorized development environment.

1. In Flutter, save a screening, select the test doctor, and consent to share the screening.
2. Sign in to the Doctor workspace and open the assignment. Save a draft, reload the case, then submit the review.
3. Refresh feedback on Flutter and on the Patient portal with the same patient account. Confirm both show the submitted review.
4. Repeat with the screening created on the Patient portal. Verify the selected doctor can open it, and check that a different doctor cannot open the assignment or its images.
5. Open **Private case messages** on a saved screening or an assigned case. Send a synthetic message on the web and reply in Flutter. Confirm both show the same thread. If the assignment is revoked, the patient can read the archive and the doctor loses access.

Run `npm test` for the browser client's API contract tests and `npm run build` for the production bundle.
