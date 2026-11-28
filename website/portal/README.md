# Oralyn web portals

The React portals share the Flutter app's Clerk instance, FastAPI service, and Supabase records. They use the existing screening and review contracts. The Patient portal saves screenings, requests a review from a verified doctor, and displays submitted feedback. The Doctor workspace opens assigned cases and saves or submits a structured review.

## Run locally

1. Use the [shared FastAPI setup](https://github.com/Siam-Kabir-2/Oralyn/blob/codex/oralyn-integration/README.md#start-fastapi) from the app and backend integration branch. Apply that branch's migrations to your development database, including `202611280002_lab_and_prescriptions.sql` and `20261128002413_admin_lab_provisioning.sql` for the Lab and staff workflows. Install the backend requirements to enable PDF generation.
2. Set `ORALYN_WEB_ORIGINS=http://localhost:5173` in the backend environment and restart it. Supply a comma-separated list if serving more than one browser origin. Include `http://127.0.0.1:8081` if you also use the legacy prototype. Leave the default in place for that prototype when running it by itself.
3. In `website/portal/`, copy `.env.example` to `.env.local`. Set `VITE_CLERK_PUBLISHABLE_KEY` to the public key for the same Clerk instance used by the app. Set `VITE_ORALYN_API_ORIGIN` to the backend's browser-accessible origin. Use the full HTTPS origin when hosting the website over HTTPS. Vite's client environment contains public configuration only.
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

After applying the `admin_lab_provisioning` migration and deploying the backend and website from the same branch, open **Admin → Labs**. This migration depends on the Admin and Lab migrations. Create a facility, select it, and enter the verified email of a dedicated Oralyn account. The account holder signs in to Oralyn once so its verified email can be looked up. Review the match, enter the name to print on reports, and choose **Grant facility access**.

Existing patient screenings and doctor records stay with their original accounts. When staff membership ends, choose **Remove access** on that facility's staff list. The Admin Activity page records facility creation, assignment, and removal. Facilities control where orders can be sent and who can process them.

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

Configure SSLCommerz IPN at `/payments/sandbox/ipn` on the callback origin. Use doctor consultation fees and `oralyn_private.lab_test_catalog.checkout_price_minor` values between 1,000 and 50,000,000 paisa for paid services. Once the sandbox credentials and HTTPS origins are configured, a trusted database operator enables the relevant row in `oralyn_private.checkout_settings` on staging to run the hosted test. A zero or unset consultation price can continue through the direct review flow.

FastAPI validates payment directly with SSLCommerz before settling. The database attaches a case entitlement or releases an order and writes one ledger entry in the same transaction. The ledger records the sandbox consultation split of 80% doctor and the balance to the platform. Sandbox lab proceeds are recorded without referral credits. A validated payment that cannot be fulfilled, or that the gateway marks high risk, is recorded as held for manual review. Interrupted initialization requires reconciliation with the sandbox merchant before reopening it. The same order or screening never creates a second gateway transaction automatically.

Verified doctors can open Sandbox earnings on web or Flutter and request a simulated withdrawal. Pending requests reserve test credits. The web Admin Finance section records an approval or a rejection with the operator and time. Rejection releases the reserve and requires a reason. All balances and decisions use sandbox credits.

In Flutter, return to Oralyn after the hosted checkout. The payment screen checks the existing receipt as the app resumes, then refreshes the case when you go back. Test a delayed callback by returning before verification and waiting for the next status check.

Run `supabase/tests/sandbox_checkout_checks.sql` in a disposable database for rollback-only tests. For the full browser check, complete one hosted sandbox checkout and compare the verified receipt, case access or lab queue, and ledger entry. Send the same IPN again and confirm there is still one ledger entry. For a consultation, submit a sandbox withdrawal and verify the reserve, Admin decision, and updated doctor balance. [SSLCommerz integration guide](https://developer.sslcommerz.com/doc/v4/)

## Manual verification

### Connect the app and website

1. Use the same development Clerk instance and FastAPI origin in both clients. In Flutter, set **Profile → Screening server** to that FastAPI origin. On the website, set `VITE_ORALYN_API_ORIGIN` and restart Vite. The backend must allow the exact browser origin in `ORALYN_WEB_ORIGINS`.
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
