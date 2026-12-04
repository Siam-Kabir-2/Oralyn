# Oralyn Phase 4 manual testing guide

This guide tests the development workflow only. Use the existing Clerk and
Supabase **development** projects, synthetic accounts and a generated image.
Do not use a production project, real patient information or a real clinical
image. Do not paste Clerk sessions or Supabase keys into screenshots, chat,
terminal history or the Flutter application.

## Current readiness

The local Python environment, both model checkpoints, Cloudflare tunnel tool,
Flutter SDK and private backend `.env` exist. The configured Supabase project
`arokswvcjddbzwthtqkh` has the Phase 3B schema and the Phase 3C migration.
The migration and authorization suite were verified in that development-only
project on 2026-11-12. The separate Doctor onboarding migration was applied
to the same project on 2026-11-14; its 13 assertions and the existing 26
Phase 3C assertions both passed afterward. The current backend exposes the
Doctor routes. The complete phone workflow remains for manual verification.

Mobile sign-in waits for FastAPI to confirm the account role. If role lookup
fails, enter the current tunnel URL in **Screening server settings**, then
retry. Doctor cases open after the server confirms a verified Doctor role.
Saved History refreshes without reopening the app. Sign-out returns to the
Patient/Doctor choice screen. An Admin account receives web portal instructions.

The Doctor preference, Patient assignment, and case messaging migrations were
applied to this development project. On 2026-11-17, all 88 rollback-only SQL
assertions passed. The current local code defaults to automatic private saving
and offers immediate, consented assignment to a verified Doctor plus private
case messages. See [the rollout notes](CASE_MESSAGING_AND_ASSIGNMENT.md).
Do not rerun any of the applied migrations. The full Android workflow still
needs manual verification.

### Android icon check (2026-11-19)

An earlier APK omitted all Flutter assets and displayed unreadable fallback
glyphs in place of Material icons. Version `1.6.1+10` was rebuilt with the
complete icon font; the APK inspection found 341 Flutter assets and a
1,645,184-byte Material Icons font. The project owner installed this build on
Android and reported that the icons now look normal. This confirms the icon
repair on that device only. The Patient-to-Doctor workflow remains unverified.

### Live Phase 3C verification record

- The transaction-wrapped migration completed with `Success. No rows returned`.
- All 26 pgtap assertions ran through `ok 26`; `finish()` returned no failure
  diagnostics.
- The SQL test transaction rolled back successfully. Read-only follow-up checks
  found zero test profiles, screenings and Storage objects.
- All six Phase 3C schema probes and all nine expected Phase 3C RPCs were
  present. The prerequisite checker completed with every item marked `OK`.
- This record applies only to Supabase project `arokswvcjddbzwthtqkh`. It does
  not establish that the Android Patient-to-Doctor workflow has passed.

Run the read-only prerequisite checker at any time:

```powershell
cd 'D:\System Project'
powershell -ExecutionPolicy Bypass `
  -File .\scripts\Test-Oralyn-Phase4Prerequisites.ps1
```

It prints only file/configuration presence and schema status. It never prints
keys and never changes the database. The six Phase 3C schema checks should now
all report `OK`.

## 1. Check the development database

This step changes the selected Supabase database. In the Supabase Dashboard,
check the project name and URL carefully and continue only if it is the
existing Oralyn development project. Stop if there is any doubt.

Phase 3C and Doctor onboarding are already applied to project
`arokswvcjddbzwthtqkh`. **Do not run either migration there again.** The
Dashboard may label its `main` branch **PRODUCTION** even though the owner
confirmed this project contains disposable development data. On the Free plan
there are no scheduled backups. Verify the project reference before running
even read-only checks. A fresh development project would need both migrations
in order, with separate authorization and a backup assessment.

Use this read-only query if you want to recheck the Doctor schema. All three
booleans should be `true`, and
the constraint definition should contain `admin`:

```sql
select
  exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'doctor_profiles'
      and column_name = 'workplace') as has_workplace,
  to_regprocedure('public.apply_doctor_candidate(text,text,text,text,text,text)')
    is not null as has_application_function,
  to_regprocedure('public.update_my_doctor_profile(text,text,text,text,text,text)')
    is not null as has_profile_function,
  (select pg_get_constraintdef(oid) from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_application_role') as role_constraint;
```

On 2026-11-14, the Doctor onboarding migration returned `Success. No rows
returned`; the new 13-assertion suite reported `ALL 13 PASSED`, and the
Phase 3C suite reported `ALL 26 PASSED`. Both test transactions rolled back.
A read-only check found zero test profiles, Doctors, screenings and Storage
objects. To rerun the rollback-only 13-assertion test in this development
project, copy it into a new SQL Editor query:

```powershell
Get-Content '.\supabase\tests\doctor_onboarding_checks.sql' -Raw |
  Set-Clipboard
```

The existing Phase 3C authorization suite can also be rerun after the new
migration. It contains 26 assertions and rolls back its synthetic rows:

```powershell
Get-Content `
  '.\supabase\tests\phase3c_authorization_checks.sql' `
  -Raw | Set-Clipboard
```

Paste it into a new SQL Editor query and run it. Expected result: all 26 pgtap
assertions pass, `finish()` reports no failures and the final `rollback`
removes all synthetic rows. The assertions cover Patient ownership, blocked
role changes, blocked self-assignment, verified/unverified/suspended Doctors,
active/revoked assignments, stale review versions, finalized feedback, and
Patient/Doctor private Storage RLS.

If `pgtap` cannot be created, enable the pgtap extension for the development
project and rerun the test query. Use this read-only query to inspect the
Phase 3C prerequisite objects:

```sql
select
  to_regclass('public.doctor_profiles') as doctor_profiles,
  to_regclass('public.review_requests') as review_requests,
  to_regclass('public.case_assignments') as case_assignments,
  to_regclass('public.doctor_reviews') as doctor_reviews,
  to_regclass('public.case_audit_events') as case_audit_events,
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'application_role'
  ) as profiles_has_application_role;
```

## 2. Private backend configuration

The backend reads `D:\oralyn-backend\.env`; it is ignored by Git. Keep these
values there, using keys from the existing development dashboards:

```dotenv
SUPABASE_URL=https://YOUR-DEVELOPMENT-PROJECT.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SECRET_KEY=sb_secret_...
SUPABASE_STORAGE_BUCKET=screening-images
```

`Start-Oralyn-Server.ps1` supplies the existing public Clerk development
issuer when `CLERK_ISSUER` is not already set. `CLERK_AUTHORIZED_PARTIES` and
`CLERK_AUDIENCE` are optional claim restrictions; set them only to values that
match the existing Clerk session tokens. Never put `SUPABASE_SECRET_KEY` or a
Clerk secret key in Flutter or in a `--dart-define`.

Supabase Authentication → Third-Party Auth must show the existing Clerk
development domain as enabled. Clerk's Supabase integration must add
`role: authenticated` to session tokens. Otherwise PostgreSQL will not apply
the authenticated policies to Clerk sessions.

## 3. Start FastAPI and the HTTPS tunnel

From a PowerShell window:

```powershell
cd 'D:\System Project'
powershell -ExecutionPolicy Bypass -File .\Start-Oralyn-Server.ps1
```

The script starts Uvicorn at `http://127.0.0.1:8000`, waits for both models,
then starts a Cloudflare Quick Tunnel. Expected result:

- `FastAPI is healthy.` appears.
- Cloudflare prints a new `https://...trycloudflare.com` URL.
- `http://127.0.0.1:8000/health` returns `{"status":"healthy"}`.

Keep that window open. A Quick Tunnel URL usually changes after a restart.
Backend logs are `oralyn-server.log` and `oralyn-server-error.log`; they are
ignored by Git. Stop the tunnel and server with **Ctrl+C** when testing ends.

## 4. Prepare Android

This workstation has the Android SDK at `O:\.tooling\android-sdk` and JDK 17
at `O:\.tooling\jdk-17`. Check the configuration before connecting a phone:

```powershell
cd O:\
& 'O:\.tooling\flutter\bin\flutter.bat' config `
  --android-sdk 'O:\.tooling\android-sdk'
& 'O:\.tooling\flutter\bin\flutter.bat' config `
  --jdk-dir 'O:\.tooling\jdk-17'
& 'O:\.tooling\flutter\bin\flutter.bat' doctor -v
```

This workstation has `O:\` as the space-free alias of `D:\System Project`.
Flutter's native-asset hook fails when it invokes the SDK through the path
containing a space. If `O:\` is ever missing, recreate the alias in an
Administrator PowerShell window with `subst O: 'D:\System Project'`, then use
`O:\` for all Flutter commands.

On the phone, enable Developer options and USB debugging, select **File
transfer**, connect the USB cable and accept the RSA authorization prompt.
Then run:

```powershell
& 'O:\.tooling\flutter\bin\flutter.bat' devices
```

Expected result: the Android phone appears with a device ID. If it says
`unauthorized`, unlock the phone and accept the prompt. If no Android device
appears, try another data-capable cable/USB port and confirm Windows Device
Manager shows an Android ADB interface.

Start the app with the current tunnel URL so a clean installation does not
start with an expired default URL:

```powershell
cd O:\
& 'O:\.tooling\flutter\bin\flutter.bat' pub get
& 'O:\.tooling\flutter\bin\flutter.bat' run `
  -d YOUR_ANDROID_DEVICE_ID `
  --dart-define=ORALYN_API_BASE_URL=https://YOUR-TUNNEL.trycloudflare.com
```

The app adds `/predict` automatically. If the tunnel changes later, use
**Profile → Screening server** as a Patient, or the server icon in the Doctor
workspace. The account-profile error screen also links to **Screening server**.
Paste only the HTTPS tunnel origin, save it, return, and tap **Try again**.

## 5. Create synthetic accounts

Use three Clerk development accounts: Patient A, Patient B and Doctor A. Use
invented names, no personal email content and unique temporary test passwords.
The existing Clerk development instance supports its reserved test-email
flow; an address containing `+clerk_test` can use the test verification code
`424242`. If that dashboard feature is disabled, use controlled development
inboxes instead.

For each Patient account:

1. Register in Oralyn and complete email verification.
2. Confirm the protected home screen opens.
3. Record its Clerk `user_...` ID from Clerk Dashboard → Users. Do not record
   or share its session token.
4. Sign out before creating the next account.

Expected result: new Patient accounts remain Patients. For Doctor A, use
**Apply as Doctor** in the app, complete Clerk registration and verification,
then submit synthetic full name, registration number, qualification,
specialization and workplace. Do not use `enroll_doctor_candidate` for this
onboarding test: that older trusted RPC would skip the new app application
flow. Expected result: **Application pending**, with no case data. Record
Doctor A's `user_...` ID from Clerk Dashboard → Users. Confirm the pending
record in Supabase SQL Editor:

```sql
select display_name, specialization, qualification, workplace,
       verification_state
from public.doctor_profiles
where clerk_user_id = 'user_REPLACE_WITH_DOCTOR_ID';
```

Only after confirming that pending record, verify the synthetic Doctor using
the trusted operator function in Supabase SQL Editor:

```sql
select public.set_doctor_verification(
  'user_REPLACE_WITH_DOCTOR_ID',
  'verified',
  'phase4-manual-test'
);
```

Tap **Refresh status** or sign out and back in. Expected result: the existing
Doctor workspace opens with **Verification active**. Doctor verification
remains read-only in the app. Editing a verified professional profile should
return it to pending until a trusted operator verifies it again.

## 6. Create and load a synthetic image

Generate a plain, non-identifiable PNG on the computer:

```powershell
Add-Type -AssemblyName System.Drawing
$syntheticImage = Join-Path $env:TEMP 'oralyn-synthetic.png'
$bitmap = New-Object System.Drawing.Bitmap 512,512
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.Clear([System.Drawing.Color]::FromArgb(180,120,115))
$graphics.FillEllipse([System.Drawing.Brushes]::LightPink,120,160,272,180)
$bitmap.Save($syntheticImage,[System.Drawing.Imaging.ImageFormat]::Png)
$graphics.Dispose()
$bitmap.Dispose()
$syntheticImage
```

Copy it to the connected phone after the Android SDK is installed:

```powershell
$adb = 'O:\.tooling\android-sdk\platform-tools\adb.exe'
& $adb push $syntheticImage /sdcard/Download/oralyn-synthetic.png
```

The generated pattern is only a transport and workflow test. Its model output
has no clinical meaning.

## 7. Patient screening and review request

Sign in as Patient A and perform these steps:

1. Tap **Start screening** and select the generated PNG from Downloads.
   **Save this screening privately** is on by default; turn it off only when
   deliberately testing an unsaved result.
2. Continue through preview, quality and analysis.
3. Expected: a real AI-assisted result appears with a primary class, score,
   existing guidance and Grad-CAM when available. The secondary model runs
   only for `OPMD` or `Oral_Cancer` primary output.
4. Expected: saving runs automatically before the result appears; the result
   says **Saved to your private History**. If saving fails, the result remains
   visible with **Retry saving**. An unsaved screening can be saved manually,
   or tapping **Send to a verified Doctor** saves it first before consent.
5. Open **History**, then the saved record. Expected: original image, result
   and private visual explanation load.
6. Tap **Send to a verified Doctor** on the result, or **Assign a verified
   Doctor** in History detail. Choose a live verified Doctor, read the sharing
   explanation, then tap **Consent and assign**. A pending or suspended Doctor must not
   be selectable; no dummy Doctor should appear on an API failure.
7. Expected: status becomes **Assigned to Doctor**, and the selected Doctor
   receives case access immediately. Reopening the record must show the same
   request rather than a duplicate. If the older pending preference is present,
   tapping Assign again uses it and asks for explicit sharing consent.

In Supabase SQL Editor, find the synthetic request without exposing image data:

```sql
select rr.id, rr.screening_id, rr.status, rr.created_at
from public.review_requests rr
where rr.patient_id = 'user_REPLACE_WITH_PATIENT_A_ID'
order by rr.created_at desc;
```

## 8. Doctor review, messages, and revocation

Sign in as Doctor A and refresh Cases. Expected: the newly assigned case
appears without an operator SQL assignment. Open it and verify:

- the original private image loads;
- the AI class, score breakdown and guidance match the saved Patient record;
- secondary verification appears only when it was performed;
- Grad-CAM is labelled as a visual explanation, not lesion segmentation;
- no unrelated Patient record appears.

Open **Messages** from the Doctor tab bar or the case detail. Send an obviously
synthetic message such as `Synthetic case question`. Sign in as Patient A,
open the saved History record, and reply with `Synthetic case reply`.
Expected: each party sees the other's message after refresh or within the
ten-second thread poll. Patient B and an unrelated Doctor cannot open the
conversation or send a message.

Enter obviously synthetic text, for example `Synthetic workflow observation`,
`Synthetic workflow recommendation`, and `Synthetic follow-up only`. Tap
**Save draft**. Expected: success message, no duplicate review, and the case
state becomes `in_review` after returning to the refreshed case list.

Test revocation before final submission. Find the active assignment:

```sql
select ca.id, ca.review_request_id, ca.doctor_id, rr.status
from public.case_assignments ca
join public.review_requests rr on rr.id = ca.review_request_id
where ca.review_request_id = 'REPLACE_WITH_REVIEW_REQUEST_UUID'::uuid
  and ca.revoked_at is null;
```

Revoke it:

```sql
select public.revoke_review_assignment(
  'REPLACE_WITH_ASSIGNMENT_UUID'::uuid,
  'phase4-manual-test'
);
```

Return to/reload the Doctor workspace. Expected: the case disappears. A stale
open detail must fail on the next API/image/save request. The Doctor also loses
message access. Patient A can read prior messages, but cannot send more on the
revoked assignment. The request returns to `pending_assignment`. Patient A
cannot undo operator revocation from the app. If testing another review, create
a **new synthetic screening** and assign that to Doctor A; this gives a fresh
assignment and review form. The revoked draft is not silently transferred.

Complete the new review and tap **Submit review**. Expected: the backend
confirms persistence, the form becomes read-only, and the case status is
`reviewed`. Repeated or stale writes must return a conflict instead of
overwriting the submitted review.

## 9. Patient feedback and isolation

Sign out and sign in as Patient A. Open the original History record. Expected:

- review status is **Reviewed**;
- Doctor name and specialization appear;
- observations, recommendations and follow-up match the submitted synthetic
  text;
- Doctor feedback is separate from the immutable AI output.

Sign in as Patient B. Expected: Patient A's screening and feedback do not
appear in Home or History. Patient B cannot request a review for Patient A's
screening because the record is not visible. The 26 SQL assertions provide the
direct RLS and Storage-policy checks for cross-Patient and assigned-Doctor
access.

Suspend Doctor A to verify immediate permission removal:

```sql
select public.set_doctor_verification(
  'user_REPLACE_WITH_DOCTOR_ID',
  'suspended',
  'phase4-manual-test'
);
```

Expected: after refresh, Doctor A receives verified-Doctor denial and cannot
read assigned private case data. Restore the synthetic test account only if
more testing is required:

```sql
select public.set_doctor_verification(
  'user_REPLACE_WITH_DOCTOR_ID',
  'verified',
  'phase4-manual-test'
);
```

### Doctor profile and communication checks

As verified Doctor A, open **My Doctor Profile**. Confirm the submitted
professional fields and verification status appear. Edit a synthetic
professional field and save. Expected: verification returns to **pending**,
the case workspace is restricted, and a trusted operator must verify the
record again. Repeat the `set_doctor_verification` call above only after
reviewing the changed test profile.

Patient A's saved screening has **Open messages** after assignment. The
Doctor workspace has a **Messages** tab. Both can send text on an active case;
Doctor access stops on suspension or revocation. There is no message approval,
push notification, attachment, or emergency response workflow. Structured
Doctor feedback remains separate from chat. Use the web Admin Portal for
administration. In a mobile build with `ORALYN_ADMIN_PORTAL_URL` configured,
verify that an authenticated Admin can use **Open Admin Portal**.

## 10. Automated verification commands

Run from the repository root:

```powershell
Push-Location 'D:\System Project\backend'
& 'D:\oralyn-backend\.venv\Scripts\python.exe' `
  -m unittest discover -s .\tests -v
Pop-Location

Push-Location O:\
& 'O:\.tooling\flutter\bin\flutter.bat' analyze
& 'O:\.tooling\flutter\bin\flutter.bat' test
Pop-Location

$env:ORALYN_MODEL_DIR = 'D:\oralyn-backend\models'
Push-Location .\backend
& 'D:\oralyn-backend\.venv\Scripts\python.exe' `
  .\backend_gradcam_smoke_test.py
Pop-Location
```

The SQL suite is run in the Supabase development SQL Editor as described in
section 1. Do not describe it as passed until its pgtap output is visible.

## Troubleshooting

| Symptom | Likely cause and action |
| --- | --- |
| `Account profile is unavailable` | Phase 3C is absent, the tunnel URL is stale, or Supabase is unreachable. Run the prerequisite checker; use **Screening server**, then **Try again**. |
| Server never becomes healthy | Check `oralyn-server-error.log`; confirm both checkpoint files exist and port 8000 is free. Model startup can take about a minute on CPU. |
| App gets 401 | Sign in again. Check `CLERK_ISSUER` and Clerk/Supabase third-party auth. Do not reuse an old session token. |
| Doctor gets 403 | The database role is not Doctor, verification is pending/suspended, or the account needs to sign out/in after promotion. |
| Case/image returns 404 | The assignment was revoked, the case is not assigned to this Doctor, or RLS denied it. This is the expected privacy-safe response. |
| Review save returns 409 | Another save changed the review version. Leave and reopen the case before editing. |
| History/case service returns 503 | Check the private Supabase variables, migration, network and server logs. |
| SQL test plan fails | Do not change the expected plan count. Read the named failed assertion; the test transaction rolls back automatically. |
| Flutter sees no Android device | Install/configure the Android SDK, enable USB debugging, accept the RSA prompt and rerun `flutter devices`. |
| Images do not load after revocation | This is expected. Current assignment and verification are checked for each new metadata/Storage request. |
| Tunnel restarted | Copy the new HTTPS origin into **Screening server** for each app installation; do not append `/docs`. |
| Navigation icons appear as unrelated characters or crossed boxes | The APK was packaged without Flutter font assets. Rebuild with `scripts/Build-Oralyn-Apk.ps1`; its verification must report the Material Icons font before installing the new APK. |

## Final manual checklist

1. Confirm the selected Supabase project is development.
2. Confirm Phase 3C, Doctor onboarding, Doctor preference, Patient assignment, and case messaging migrations are already applied to the specified development project; do not rerun them.
3. The 15 assignment, 20 messaging, 14 preference, 26 Phase 3C, and 13 onboarding assertions passed on 2026-11-17. Rerun the rollback-only suites only if another check is needed.
4. Run the prerequisite checker and confirm every item is `OK`.
5. Start FastAPI and keep the Quick Tunnel window open.
6. Configure Android, connect the phone and run Oralyn with the tunnel URL.
7. Create Patient A, Patient B and Doctor A synthetic Clerk accounts.
8. Enroll Doctor A; confirm pending Doctors see no cases; then verify it.
9. Generate the synthetic PNG; screen and save it as Patient A.
10. Select verified Doctor A, confirm sharing consent, and ensure a retry creates no duplicate request or assignment.
11. Confirm Doctor A immediately sees only the assigned case; exchange synthetic messages with Patient A.
12. Save a draft, revoke the assignment and confirm Doctor case/message access disappears.
13. Use a fresh synthetic case to submit feedback and confirm the review is read-only.
14. Confirm Patient A sees feedback separate from the AI result.
15. Confirm Patient B sees none of Patient A's history or feedback.
16. Suspend Doctor A and confirm case access is denied.
17. Run backend tests, Flutter analysis/tests and the real-checkpoint smoke.
18. Stop the server/tunnel and remove temporary test accounts/data when the
    approved development cleanup procedure is available.
