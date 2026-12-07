# Oralyn development log

Add an entry after each project change. Include the date, affected areas, decisions that matter for future work, verification performed, and any outstanding checks. Update the same entry when completing related follow-up work. Keep credentials and private records out of this file.

## 2026-12-05 — Next.js website migration and redesign

- Migrated `website/portal/` from Vite to the Next.js App Router on port 5173. Updated the package scripts and lockfile, removed the Vite entry point, and documented the Next.js build and deployment commands.
- Retained public, Clerk, workspace, case, and sandbox payment return URLs. The shared role layout preserves in-memory state when changing workspace sections. FastAPI remains responsible for authorizing record access.
- Redesigned the homepage, screening guide, care teams page, sign-in and access pages, and the Patient, Doctor, Lab, and Admin workspaces. The design uses Geist, existing Oralyn illustrations, a dense feature grid, a carousel of follow-up examples, a pausable services marquee, and GSAP scroll effects with reduced-motion support.
- The public connection variables are now `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `NEXT_PUBLIC_ORALYN_API_ORIGIN`. The previous names remain a fallback for existing installations.
- Verification passed for the production build, all 14 API and routing tests, and browser checks at seven viewport widths. Browser checks covered mobile navigation, the carousel, reduced motion, direct case links, legacy redirects, and HTTP 404 responses. The development Clerk instance rendered the sign-in form.
- Browser tests with synthetic sessions and records covered Admin authenticator state and lab setup, Doctor draft text across case tabs, lab ordering and reporting, prescription issuance, patient PDF downloads, role restrictions, and checkout return routing. Full authentication with a real account and hosted sandbox payment completion were outside this verification.

## 2026-12-06 — Protected Preview production-readiness check

- Added optional direct upload for large screening images in the Next.js and Flutter clients and the integration FastAPI checkout. FastAPI binds the ticket to the Clerk session, validates the private staged object, and reuses the existing inference and save path. The local server still defaults to multipart and its current model startup behavior. Added an expired-staging cleanup command with a dry-run default.
- Benchmarked protected Preview `ef75989`. The first prediction took 11.238 seconds end to end. The six warm sequential calls had a 2.183-second median. Four overlapping small requests matched their control results, and two near-limit images returned distinct valid Grad-CAM overlays. The peak observed Vercel allocation was 1,772 MB of 2,048 MB.
- Verified both checkpoint cache reuse and Supabase edge egress. The two selected test windows served about 944 MB of cached model bytes. The near-limit test fetched about 20.27 MB of uncached staging bytes.
- The live Flutter API client saved a large synthetic image and the live Next.js API client read the same record. Ran 77 Flutter tests, 15 web tests and a Next.js build in the active checkout. The backend suite passed with 69 existing tests and the new upload-session regression passed separately.
- Used a disposable clinical case to verify Doctor review, Patient feedback, messages, Admin authenticator, Lab queue and report, prescriptions, and private PDF downloads. Verified role and Storage access denials. Removed those fixtures and revoked the Preview test credential.
- Cutover remains blocked by hosted Lab catalog drift, device sign-off, Sandbox payment configuration and callback access, and privacy and retention controls. See the [deployment runbook](VERCEL_DEPLOYMENT.md#production-readiness-verification) for the timings, usage assumptions, and individual workflow results.

## 2026-12-06 — University demo deployment

- Deployed the verified unified build to the existing project's Production environment at `https://oralyn-unified-preview.vercel.app`. The existing backend production and protected Preview were kept in place.
- Applied the Lab catalog migration. Adjusted the existing Lab pricing trigger to preserve unpriced orders and enabled sandbox-only checkout on the existing development project. Added a clearly labeled sandbox Lab test. The gateway validated a successful synthetic consultation and assigned the Doctor on callback.
- Pointed Flutter's default screening server at the stable domain. Kept the existing server override for local development and documented how to restore the default on an existing installation.
- Created restricted synthetic Patient, Doctor and Lab sign-ins for the demo. Verified Patient browser sign-in and saved history on the stable domain. See the [deployment runbook](VERCEL_DEPLOYMENT.md#university-demonstration) for demo setup and limitations.
- Verified the Production models and Grad-CAM, a 5.41 MB private upload, both SSLCommerz sandbox settlements, Doctor review, Patient feedback, messaging, Admin TOTP, Lab reporting and both PDFs. Kept the synthetic case for the demo and removed the temporary Admin and unrelated test users.
- Built Android 1.6.9 build 22 for the demo. Verified its signature, required Flutter assets, Production endpoint in all three bundled Android ABIs, and 12 targeted Flutter tests. A physical Android device was unavailable for installation verification.

## 2026-12-06 — Android Google authentication

- Moved Google authentication into a shared Android flow and added **Sign up with Google** to Create Account. Existing Clerk verification controls and role checks still apply to Google accounts.
- Kept the external browser and Android callback checks. A callback that contains a Clerk nonce completes the OAuth attempt through Clerk. A callback that arrives without a nonce now refreshes the Clerk client outside the SDK's auth lock before checking the session or continuing registration.
- All 79 Flutter tests passed. The widget regressions cover both callback forms, rejection of an unexpected callback, handoff to two-step verification, and continuation of a new Google registration. A real Google-account sign-in on an Android device remains to be checked.
- Built Android 1.6.9 build 23. Verified both Google button labels, the Production API origin, Flutter assets and the same signing certificate as build 22. The changed Dart files passed analysis.

## 2026-12-06 — Hosted account access on Android

- The Android app now falls back to the hosted default if the saved URL is invalid or matches the retired Oralyn tunnel. A deliberate custom server still works and can be reset from the connection screen.
- The post-sign-in account check distinguishes a rejected session or denied access from a connection failure. A confirmed Admin gets instructions to use the web and a direct link to the hosted Admin portal.
- All 82 Flutter tests passed. The targeted checks cover URL fallback, preserving an intentional override, access-denied states, Admin portal routing, Patient and Doctor access, and Google registration.
- Verified the Production `/live` endpoint and the Patient and Lab staff roles through authenticated requests to both `/me` and `/api/me` using synthetic accounts. Revoked both temporary test sessions.
- Built [Android 1.6.9 build 24](../releases/oralyn-1.6.9-build24-hosted-access.apk). Dart analysis passed for the changed files. Verified Flutter assets, the Admin portal URL and connection reset controls in all three Android ABIs, and the same signing certificate as build 23. No Android device was attached for installation or live Google sign-in.

## 2026-12-06 — Clerk email registration verification

- Used the same Dart Clerk SDK and development instance as build 24 to start a synthetic email/password signup, prepare the email verification code and complete verification. The instance offers email code verification for this flow. Confirmed the SDK received a signed-in user and the Clerk Backend API listed the new user with a verified email. Removed the disposable account after the check.
- Clerk test mode simulated code delivery. The phone UI and delivery to a real email inbox were outside this check. No app build or Clerk settings changed.

## 2026-12-06 — Matched the web palette to the Flutter app

- Applied the Flutter navy, blue, ice and surface colors to public pages, the Clerk forms and workspace chrome. Kept the existing layout and status colors. Reviewed the desktop and mobile website in Chrome.
- Staged the previous Production source with only the two stylesheets and Clerk appearance changed. The new Vercel build included both Next.js and FastAPI. Assigned the existing stable domain to deployment `dpl_ABy9EGcJFgNpUhzwtkoYbnYnduku`. Verified the alias, removed the temporary CLI automation access and confirmed the previous deployment still redirects to Vercel Authentication.
- Re-ran all 82 Flutter tests and all 15 web tests. The Next.js production build passed. Confirmed the existing Android build 24 still has the verified release SHA-256. No new APK was required for the website palette change.
- On the live domain, checked the new colors at desktop and phone widths, rendered the Clerk email forms and Google buttons, and opened all four role entry pages. Synthetic Production checks confirmed Patient, Doctor and Lab roles, the Lab catalog, matching app and web screening history, record isolation, both ResNet50 models, conditional chaining and Grad-CAM. Revoked the four disposable sessions and removed the test account. No Android device was connected for hands-on testing.

## 2026-12-06 — Android Google account registration and network diagnosis

- Clerk logged `external_account_not_found` after multiple Android Google callbacks. The app now reads the exact Clerk sign-in attempt on return, including callbacks without a nonce. This avoids discarding a changed attempt when its client timestamp stays the same. When Clerk reports an unregistered Google identity, the app requests Clerk's transfer of that verified attempt to sign-up.
- Verified that the live development Clerk API accepts the exact attempt lookup from the Android SDK and refuses the transfer before Google verification. The unchanged timestamp and unregistered Google identity regressions passed, along with all 82 Flutter tests. Dart analysis passed for both changed Dart files. Existing callback checks and Clerk session, role and verification requirements still apply.
- The Production hostname resolved while TCP requests to two of its DNS answers timed out. The same hostname returned HTTP 200 over reachable Vercel edges, with normal TLS validation. Documented the mobile network and Private DNS workarounds. Production routing and device-wide DNS settings were not changed.
- Built [Android 1.6.9 build 25](../releases/oralyn-1.6.9-build25-google-registration.apk). Verified its version, assets, compiled Admin portal controls and the same signing certificate as build 24. No Android device was attached to finish a real Google sign-up.

## 2026-12-06 — Reserved the Oralyn custom subdomain

- Attached `oralyn.siam-kabir.com` to the Production environment of the existing `oralyn-unified-preview` Vercel project. Vercel verified domain ownership and requested the `oralyn` CNAME at Namecheap BasicDNS, pointing to `ea8c4e9cd6a07b6b.vercel-dns-017.com`.
- DNS publication and HTTPS verification are pending. Keep the current domain in the Android build until the new domain serves the homepage, `/api/live` and Clerk-authenticated requests. The portfolio root and `www` remain on the portfolio project.
- The Namecheap CNAME was published and Vercel issued the HTTPS certificate. The new domain serves the existing Production deployment. Verified HTTP 200 for the homepage, sign-in page and `/api/live`, HTTP 401 for anonymous `/api/me`, and HTTP 200 for a synthetic Patient's authenticated API request and web screening history. Revoked the browser test session. The portfolio returned HTTP 200. Build 25 still defaults to `oralyn-unified-preview.vercel.app`.

## 2026-12-06 — Doctor app layout, prescriptions and Admin refresh

- Redesigned the Flutter Doctor dashboard with the Patient theme and the existing case illustration. Added clinical action and status cards, easier access to prescription and Lab actions, and side-by-side screening images when space allows.
- Kept all prescription fields mounted in the scroll view so submission validates fields above the visible area. Improved keyboard actions and focus, kept remaining medication drafts intact when a row is removed, and marked review drafts dirty on text edits.
- Refined the web hero, tablet layout, navigation, dashboard gutters and case tabs. The Admin gate keeps the existing server proof in per-tab storage until its original expiry, bound to the active Clerk session. A session change or server rejection clears the saved proof.
- Dart analysis, all 83 Flutter tests, all 16 web tests and the local Next.js production build passed. Chrome checked public pages at 320–1440 px and synthetic workspaces, including Admin refresh, expiry and proof rejection.
- The changes are in the integration workspace. This work did not produce a new APK or change the live deployment.

## 2026-12-06 — Doctor app previews and responsive web release

- Rendered the Flutter Doctor dashboard, assigned cases and prescription form at 390 × 844 logical pixels using synthetic records and the app's Manrope font and existing artwork. The release APK remains build 25. Android build approval is pending.
- Staged the six edited web files against the previous Production source. Compared the staged files to confirm the backend and deployment routing matched the previous release. Vercel built both Next.js and FastAPI, and the approved web update was promoted as `dpl_AkBBg3RJceZU6Fa7KuKYQYvyhsMd`.
- Verified both existing production domains point to the new release. Chrome confirmed the responsive pages and served Admin session code over the custom domain. The public liveness endpoint returned 200, and unauthenticated identity and Admin activity requests returned 401. The deployment-specific URL still requires Vercel Authentication. Admin refresh, expiry and rejection were exercised through the synthetic browser fixture.
- Signed in to the live custom domain with the synthetic Patient account, confirmed the authenticated API response and screening history, and revoked the test session.

## 2026-12-06 — Android release for the Doctor workspace

- Changed Flutter's hosted API and default Admin Portal to `https://oralyn.siam-kabir.com` for the approved new Android release. Explicit server overrides still work. Resetting the server setting uses the custom domain.
- The custom domain returned 200 for `/live`, `/api/live` and the Admin portal, and 401 for anonymous `/me`, with TLS validation through the reachable Vercel edge. The workstation's default route timed out at the time of this check.
- Built [Android 1.6.9 build 26](../releases/oralyn-1.6.9-build26-doctor-workspace.apk) with the approved Doctor UI and prescription form. All 83 Flutter tests and Dart analysis passed. Verified the APK version, the custom domain, Doctor and Admin controls and Flutter assets in the release package. Its signing certificate matches build 25. No phone was connected for installation or Google sign-in.

## 2026-12-06 — Grad-CAM orientation and app image reference

- Applied EXIF orientation when FastAPI decodes a screening image. Model inference and Grad-CAM use the same upright pixel matrix. The saved original keeps the exact uploaded bytes and EXIF metadata.
- All 71 backend tests passed. A local run with both original ResNet50 checkpoints compared tagged portrait and landscape JPEGs, a 180° JPEG, and an untagged JPEG against physically upright controls. The predictions and Grad-CAM images matched on `/predict`, multipart history save, and staged upload. History reads returned the original bytes and the generated overlay through private asset endpoints.
- Confirmed that the Flutter test renderer decoded the EXIF-tagged image and its overlay at the same 320 × 480 dimensions. The default-motion widget checks passed. A reduced-motion debug run exposed a separate Flutter animated-size assertion on History detail.
- Exported the complete [Oral Health Care Guide](ORAL_HEALTH_CARE_GUIDE.md) and checked all 30 guide strings against the Flutter source. Packaged 33 synthetic app screenshots, bundled artwork, and the Android launcher images in the [app image reference](../releases/oralyn-app-images.zip).
- Older Grad-CAM assets are retained as saved. The first verification used local model checkpoints and a Flutter widget renderer.

## 2026-12-06 — Live Grad-CAM correction and History accessibility

- Copied the last verified Vercel source and applied only the two EXIF edits. The deployed request routing still strips the FastAPI mount prefix as before. Vercel built both Next.js and FastAPI in deployment `dpl_8GioP3ZjrbMVP29eVRT5UZcwenqt`. Verified the protected candidate before assigning both public domains.
- Verified the custom-domain homepage, FastAPI liveness and model health, authenticated model chaining, and upright Grad-CAM from tagged portrait and landscape images. Both production aliases resolve to the new deployment. A temporary synthetic screening was readable through the Flutter and web History routes, and its original matched the uploaded bytes. Anonymous asset access returned 401. Removed the screening and revoked the temporary Clerk session and Vercel automation credential. The deployment URL still requires Vercel Authentication.
- Updated Flutter History to expand or collapse the image immediately when the device disables animations. Added a regression for expanding and closing that heatmap. All 84 Flutter tests passed.
- Packaged the [original Flutter and Android artwork](../releases/oralyn-app-original-artwork.zip). The five Flutter graphics match the build 26 and 27 APKs byte for byte.
- Built and verified [Android 1.6.9 build 27](../releases/oralyn-1.6.9-build27-history-accessibility.apk). The APK has the same signing certificate as build 26 and embeds the live API and Admin URLs in all three Android architectures. No physical Android device was attached for installation or Google sign-in verification.

## 2026-12-06 — Flutter illustration replacement

- Registered four supplied PNGs in `pubspec.yaml` and routed all thirteen placements through `AppArtwork`, including the Doctor workspace profile card. Removed the four corresponding WebP entries from the Flutter asset manifest.
- Converted the opaque clipboard backgrounds to alpha using the original artwork pixels. Retained the navy engraving and cream fills, and centered the artwork on 960 × 960 PNG canvases. Adjusted the illustration sizes for onboarding, compact and wide Home cards, screening stages, the guide, the Doctor directory, and profile cards. Each image uses `BoxFit.contain` with the Ocean Blue card styling.
- Rendered and visually checked eleven affected screens at widths of 320 and 390 logical pixels, plus a scrolled compact Home capture for the care cards. The [screenshot ZIP](../releases/oralyn-updated-illustration-screenshots.zip) contains 23 full-resolution captures. All 84 Flutter tests and Dart analysis of the edited files passed.
- Built [Android 1.6.9 build 28](../releases/oralyn-1.6.9-build28-illustrations.apk) with the same signing certificate as build 27. Verified the new PNGs and original logo byte for byte, the Production API and Admin URLs in all three Android ABIs, and APK SHA-256 `6b746489b3f198ffe089c1ec4fb5410d4b3db92f0cefffaa7f385d4613d54083`. A physical device was unavailable for an install test.

## 2026-12-06 — Illustrated Oral Health Guide and Patient Chat unread dot

- Matched and renamed ten supplied artworks by subject. Registered the original alpha PNGs in `assets/images/oral_health_guide/` and decode them at their display width. Home → Oral health now opens the illustrated guide with four swipeable self-check steps, expandable topics, a prevention grid, always-visible urgent guidance and educational notice, and four expandable references with the original links.
- The oral-changes illustration includes a checkmark beside a sore. The guide explicitly frames the art as showing where to look and directs readers to a clinician for assessment. Flag this symbol for clinical review before use with patients.
- The Patient bell and Chat navigation now share an account-specific feed. The bell shows submitted Doctor reviews and the newest incoming Doctor message per conversation. The separate Chat dot tracks incoming messages until the conversation shows them. The existing foreground refresh interval is 45 seconds, with an immediate check on resume. Seen markers are local to the account on the device. Android push delivery and server read receipts are outside this implementation.
- Synthetic checks covered the unread marker, failed refresh, self-sent messages, opening and reading a conversation, offstage conversations, and restoring account-specific state. Verified swipe and step buttons, warning and notice visibility, and expanded references at compact width. See the [seven-screen guide preview](../releases/oralyn-oral-health-guide-preview.png).
- All 86 Flutter tests passed and Dart analysis of the edited files was clean. Built [Android 1.6.9 build 29](../releases/oralyn-1.6.9-build29-guide-chat.apk) with the same signing certificate as build 28. Verified all ten guide PNGs byte for byte and confirmed the Chat marker and live URLs in all three Android ABIs. APK SHA-256 `fe0cd62527029c30bbde3862293d1bb826eeff73fd6116a8f353af2c4f8ba0a3`. No physical Android device was attached for installation.

## 2026-12-06 — Week 10 and Week 11 university reports

- Prepared separate print PDFs for [Week 10](../releases/Oralyn_Week_10_Progress_Report_Print.pdf) and [Week 11](../releases/Oralyn_Week_11_Progress_Report_Print.pdf). Week 10 covers deployment and web and app integration. Week 11 covers final UI changes, synthetic workflow tests and the signed Android build.
- Rendered and reviewed all eight A4 pages. Verified that the opening website and app screenshots are aligned, all 23 figures are numbered within their reports, and both PDFs have zero embedded links. The final report records the physical-device test gap.

## 2026-12-06 — Final CSE 3200 project report

- Prepared the [final report PDF](../releases/Oralyn_Final_Project_Report.pdf) with the system architecture, role and data diagrams, app and web screens, synthetic workflow checks, concise Colab results, impact chapter and declaration pages. The report uses the department's seven-chapter structure.
- Rendered and reviewed the 32 A4 pages. Verified the Roman and Arabic page sequences, contents and figure/table indexes, 15 figure captions and 10 table titles. The report describes the assigned Admin workstream separately from the recorded integration commits and leaves signature lines for the authors and supervisor.
- Added the [editable Word version](../releases/Oralyn_Final_Project_Report.docx) with native text, headings, tables and page-reference fields. Opened and rendered it in Microsoft Word and checked all 32 A4 pages against the PDF.
- Revised the [print PDF](../releases/Oralyn_Final_Project_Report.pdf) against the rendered KUET template. Matched the cover and title-page author separator, supervisor indentation and paragraph spacing, and added the RACI work plan. Split Admin and Laboratory into separate sections with browser captures of synthetic data. The browser fixture verified the lab report appeared in Patient view after publication.
- Checked all 34 revised A4 pages, 17 figures, 11 tables and the regenerated contents and page numbers. The Word file remains the previous revision pending the user's Word review.
- Rebuilt the [Word report](../releases/Oralyn_Final_Project_Report.docx) from the revised PDF's source. It includes the corrected cover and title page, native RACI table and separate Admin and Laboratory sections. Refreshed the page references in Microsoft Word and compared all 34 A4 pages with the revised PDF. Figures are embedded, and the text, headings and 11 tables are editable.
- Applied the authors' section-by-section text revisions to the [print PDF](../releases/Oralyn_Final_Project_Report.pdf) and the [revised Word report](../releases/Oralyn_Final_Project_Report_Revised.docx). Added the figure overview alongside the page index and corrected the cross-references to the Admin and Lab screenshots. Kept the evidence and measured values tied to their test scope. Both outputs were rendered and checked page by page at 34 A4 pages. The earlier Word file was in use, so the updated Word report has a separate filename.

## 2026-12-07 — Final report wording revisions

- Replaced the supplied headings and paragraphs in sections 2.1, 3.3–3.5 and 4.1–4.3 and refreshed the contents in the PDF and revised DOCX. Verified the replacement text and 34-page layout in both files. Compared the 26 unaffected PDF pages with the previous edition and confirmed that they match visually.
- Added dotted leaders to all 85 entries across Contents, List of Tables and List of Figures. Verified the four index pages in both formats, with native dotted tabs and page-reference fields in Word. Both reports remain 34 pages, and the 30 other PDF pages are visually identical to the preceding version.
- Replaced the separate figure overview and original index entries with a single three-column List of Figures using the supplied descriptions. Rendered the revised page in PDF and Word and checked all 17 entries against their caption pages. Both reports remain 34 pages. The other PDF pages match the previous version pixel for pixel, and the other Word pages retain the same text and page breaks.
- Moved Figure 4.2 and its caption between the two paragraphs in Section 4.4 and changed the reference in the second paragraph to “The example above”. Checked the layout in PDF and Word. The figure remains on printed page 12, and both reports remain 34 pages.
- Removed the opaque background from the “Failed” arrow label in Figure 3.3 and centered it in the gap between the two boxes. Verified both box outlines and the retry arrow on printed page 7 in PDF and Word. The other PDF pages are visually identical, and both reports remain 34 pages.
- Changed the Acknowledgment sign-off on page ii to “Authors” to match the KUET template. Verified 12 pt bold right alignment in PDF and Word. Both reports remain 34 pages.

## 2026-12-08 — Repository cleanup

- Prepared `codex/oralyn-repository-cleanup` from the active integration revision. Committed the working Flutter app, shared FastAPI and database changes, Next.js portal, and project documentation in separate commits. Preserved the deployment branch as a separate snapshot because its service configuration and several shared files differ from the active workspace.
- Moved ignore rules for environment backups, dependency caches, and local tool state into the shared `.gitignore`. Kept the portal's example configuration, dependency lockfiles, migrations, tests, and workspace guide in Git.
- Verified Git exclusions for private environment files and generated outputs. A fresh local clone includes the app, API, portal, migrations, and workspace guide. All 86 Flutter and 71 FastAPI tests passed. A clean portal install from the D: npm cache passed all 16 tests and produced the production build with the placeholder configuration.
- Resolved three constructor lint findings in the Flutter history and result screens. Analysis of `lib/` and `test/` and all five related Flutter tests passed.
- Promoted the verified repository cleanup to local `main` by fast-forward. The integration checkout remains the active development workspace. Removed trailing spaces from two font license files so the full promotion diff passes Git's whitespace check.
