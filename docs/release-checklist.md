# Tara Release Checklist (Phase 14F)

This checklist is for QA/release hardening only.  
Phase 14F does **not** include public store submission.

## 1.7.0 Google Play preparation

Listen together now pauses on a phone when Tara leaves the foreground, because YouTube does not
allow background play. `modules/tara-playback` and the iOS `audio` background mode are removed, and
the corner player is 200×200. Android push is restored: `app.config.js` sets `googleServicesFile`
again (dropped in 1.4.2). The location disclosure now says collection continues when the app is
closed or not in use. Version is `1.7.0` (Android `versionCode` 10, iOS `buildNumber` 10).
`production` no longer auto-increments, so bump `versionCode` in `app.json` before each Play upload.

Before the first Play upload:

- [x] Add `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` to the EAS `production` environment.
- [x] Install the 1.7.0 preview build on both phones (built from `9702fac` on `main`,
      [PR #3](https://github.com/leader282/tara/pull/3) merged, CI green; link expires 11 January 2027):
      https://expo.dev/accounts/leader282/projects/tara/builds/37821cda-3f5f-41ff-a37d-2f3b29d4e2e9
- [x] On a phone: an Android push notification arrives.
- [x] On two phones: lock one during Listen together. Only that phone pauses, and it rejoins on unlock.

First production `.aab` (1.7.0, `versionCode` 10), built from `29dbe34` on `main`, CI green:
https://expo.dev/accounts/leader282/projects/tara/builds/6f768dbb-7394-49e4-8a9f-c0cce3cfc0b8

- [x] Upload it to the Play internal testing track and add both partners as testers.
- [x] Install from Play and confirm the map loads.
- [ ] On the Play install, a notification arrives.

Preview build (1.7.0, `versionCode` 11) with terms acceptance, report and block, and the YouTube tap
change, built from `2eaab94` on `main`, CI green:
https://expo.dev/accounts/leader282/projects/tara/builds/3dceb416-b4c2-4ae6-af01-332fde1f4690

Checked on two emulators with that build: the sign-up checkbox, report with block, pairing refused
while blocked, unblock, and play and pause shared by tapping the YouTube video itself. It found that
"Today's ritual" could not load any library prompt whose id is an md5 hash (105 of 136). Fixed in
`161fbed`, built here:
https://expo.dev/accounts/leader282/projects/tara/builds/3d64d7ce-d7f7-45d6-bc6c-568aa63480e9

Closed testing production `.aab` (1.7.0, `versionCode` 11), built from `64d5063` on `main`, CI green:
https://expo.dev/accounts/leader282/projects/tara/builds/3d42941b-108f-47a5-b153-06be652fc9db

`versionCode` 12 adds "Forgot password?" and fixes the dead-end button on a failed email link. Upload
a build of 12 to closed testing, not 11. Checked on an emulator against local Supabase.
Preview build, from `83232af` on `main`, CI green:
https://expo.dev/accounts/leader282/projects/tara/builds/0d3c4cea-4e1d-4da3-b533-2ca985dd31b3
Closed testing production `.aab` (`versionCode` 12), built from `db95d38` on `main`, CI green:
https://expo.dev/accounts/leader282/projects/tara/builds/a45ae65a-b198-4610-a7be-4226826b594a

- [ ] Set up custom SMTP in Supabase. The built-in mailer only reaches project team members.
- [ ] On a phone with the preview build: sign up with an outside address, then reset its password.
      Password reset tested by the release owner on 30 December 2026. Sign-up with an outside address
      is still unconfirmed.

After the first upload, and before a public release:

- [ ] Add the Play app signing SHA-1 to the Maps API key restrictions.
- [x] Block the unused `SYSTEM_ALERT_WINDOW` permission (`android.blockedPermissions`).
- [x] Remove the tap-blocking layer over the YouTube player and sync taps on the video (`versionCode` 11).
- [x] Add a contact email and the third-party services to the privacy policy.
- [x] Add terms acceptance and a way to report or block a partner (`20261229120000_partner_safety`).
- [ ] Complete the background location, precise location, and foreground service declarations.
- [ ] Closed test with 12 testers opted in for 14 days, then apply for production access.

## 1.6.0 internal build

Listen together keeps playing with the screen off or Tara in the background: a local native
module (`modules/tara-playback`) runs an Android foreground service of type `mediaPlayback` and
switches iOS to the playback audio session (`UIBackgroundModes` gains `audio`). The new module
means 1.5.0 can't take this over the air. Also: tapping outside a field closes the keyboard, the
focused field scrolls above the keyboard, a solid play button, no in-page back buttons, Settings
copy without trailing full stops, and a rewritten first letter. Version is `1.6.0` (Android
`versionCode` 9, iOS `buildNumber` 9). No migrations or edge functions changed.

Before a Play listing, declare the media playback foreground service in the Play Console.

- [ ] Install the 1.6.0 Android preview build over 1.5.0 on both phones (rebuilt from `c7f4b6d` after the
      `f00fe4f` download expired, [PR #3](https://github.com/leader282/tara/pull/3), CI green; link expires 11 January 2027):
      https://expo.dev/accounts/leader282/projects/tara/builds/27c60855-dd3e-417b-930e-b852f1056ad0
- [ ] Play a song in Listen together, turn the screen off, and it keeps playing on both phones.
- [ ] A field near the bottom of a form scrolls above the keyboard; tapping outside closes it.

## 1.5.0 internal build

Adds Connect Four (replacing Tic-tac-toe), Two Truths, Heart to heart, Memory Match, Petals, and
Finish My Sentence. This or That is folded into Guess my answer. Also: Doodle 2.0 (16 colors,
timers, pick-from-four, and live watching), the ritual library, a distance card on the Location
page, and Song of the day with Listen together. Listen together adds `react-native-webview` and
`expo-keep-awake`, so 1.4.2 can't take it over the air. Version is `1.5.0` (Android `versionCode`
8, iOS `buildNumber` 8).

Already on the hosted project, applied from commit `9d4486c` ([PR #3](https://github.com/leader282/tara/pull/3), CI green):
`20261205120000_ritual_library`, `20261205130000_more_couple_games`,
`20261205140000_doodle_rounds_v2`, and `20261205150000_song_of_the_day`. `process-notification-queue`
is redeployed for the `music` notification type.

- [ ] Install the 1.5.0 preview build over 1.4.2 on both phones (built from `1adfce5`):
      https://expo.dev/accounts/leader282/projects/tara/builds/acba02df-c5c1-4730-8bdc-a33b97b29d82

Over-the-air update to the 1.5.0 `preview` channel, published from commit `cf63520` (PR #3, CI green):
https://expo.dev/accounts/leader282/projects/tara/updates/5bf140fe-9301-41e1-877b-6c96c98052b6
Fixes the Doodle start crash (one shared `doodle-live` channel), keeps Listen together playing
after leaving its screen (a corner player), and adds "The first letter" under Settings. Android
only; phones pick it up after opening the app twice.

On two physical phones (see `docs/manual-test-checklist.md`, sections 7 to 8d):

- [ ] Each new game finishes on both phones, and an old This or That or Tic-tac-toe round still opens from the timeline.
- [ ] Doodle: a timed pick-from-four round times out on the server, and the partner can watch it live.
- [ ] Location opens centered on this phone and shows the distance to the partner.
- [ ] Song of the day notifies once, and Listen together stays in step on both phones.

## 1.4.1 internal build

The Location tab replaces Rituals in the tab bar (Home, Play, Location, Capsules, Timeline).
A share is a live spot on a Tara-styled Google map. Only the person sharing can stop it.
The map is a native module and needs `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` at build time, so 1.4.0
cannot take it over the air.

Already on the hosted project: `20261128120000_location_shares`,
`20261128120100_location_share_workflows`, `20261128120200_location_share_until_stopped`, and
`20261129120000_location_share_own_stop_and_map`. `process-notification-queue` delivers
`location_share` and tells them to open the map. Version is `1.4.2` (Android `versionCode` 7,
iOS `buildNumber` 7). The 1.4.1 map was black because the Maps package removed the API key
from the Android app. In 1.4.2 it was still blank because the key is the Firebase-created
"Android key", which only allowed Firebase APIs. The Maps SDK for Android and iOS are now
allowed on that key in Google Cloud (project `tara-5c982`). If the key is ever recreated, allow
those Maps SDKs on it, or the map loads with no tiles and logcat says "Authorization failure".
The person pins are bitmaps in `assets/map/` because Android clips custom marker views.

- [ ] Install the finished 1.4.2 preview build over 1.4.1 on both phones:
      https://expo.dev/accounts/leader282/projects/tara/builds/5af04418-f660-4159-8786-469e7dc395a6

On two physical phones (see `docs/manual-test-checklist.md`, section 8c):

- [ ] Starting a share shows the persistent "Sharing where you are" notification and a dot on the map.
- [ ] The other phone sees the dot and not a route. Only the person sharing can remove it.
- [ ] Quiet hours don't deliver "they're sharing" after the share has already ended.
- [ ] Pinning a note shows it on both maps and sends one "pinned a note on the map" notification.

## 1.3.0 internal build

Adds the Play tab (This or That, Guess my answer, Doodle and guess, tic-tac-toe, dots and boxes,
and Tap together) and motion and haptics for key moments. It adds the haptics and SVG native
modules, so it needs a new build; 1.2.0 can't take it over the air.

Already done on the hosted project: `20261122120000_couple_games` and
`20261122120100_couple_game_workflows` are applied, and `process-notification-queue` (version 30)
delivers the `game_invite`, `game_turn`, and `game_result` types behind the Games preference. Both
are backward compatible, so 1.2.0 keeps working until the phones update.

- [ ] Version is `1.3.0` (Android `versionCode` 4, iOS `buildNumber` 4).
- [ ] `eas build --profile preview --platform android`, then install over 1.2.0 on both phones.

On two physical phones signed in as a couple (see `docs/manual-test-checklist.md`, section 8b):

- [ ] Each game plays through on both phones, with moves and reveals arriving without a refresh.
- [ ] Tap together shows the partner's touch and blooms with a heartbeat you can feel.
- [ ] Haptics feel light (selection ticks, a confirm on send, a soft heartbeat), and system touch
      feedback off silences them.

## 1.2.0 internal build

Adds up to five photos or 5-second videos per ritual answer or capsule (in-app camera, front lens
first), the first-use notification prompt, live updates for everything partners share, history
retention, and the copy and layout cleanup. It adds the camera, microphone, and video native
modules, so it needs a new build; 1.1.0 can't take it over the air.

- [ ] `supabase migration list --linked` includes `20261121170000_realtime_shared_tables`,
      `20261121170100_media_galleries_and_video`, and `20261121170200_history_retention`.
- [ ] `prune-couple-history` is deployed (`supabase functions deploy prune-couple-history`), its
      `prune-couple-history` cron job exists (`select jobname, schedule from cron.job`), and a manual
      run with the cron secret returns `ok: true`.
- [ ] The journey passes on a fresh release build. Emulator video recording crashes the Android
      emulator on macOS, so record a 5-second clip on a real phone instead.
- [ ] Version is `1.2.0` (Android `versionCode` 3, iOS `buildNumber` 3).
- [ ] `eas build --profile preview --platform android`, then install over 1.1.0 on both phones.

On two physical phones signed in as a couple:

- [ ] A fresh install asks for notification permission once after onboarding, never again after "No".
- [ ] The camera opens on the front lens, takes several photos in a row, and stops a video at 5 seconds.
- [ ] A library video longer than 5 seconds is refused with an explanation.
- [ ] An answer with several photos and a video reveals and plays on the other phone.
- [ ] A pulse, a ritual answer, a new capsule, and a profile edit show up on the other phone without a refresh.
- [ ] Deleting a capsule you made removes it, and its timeline moments, from the other phone without a refresh.

## 1.1.0 internal build

Ships the redesigned UI, the fixes found in two-device E2E testing, live couple updates, and the
new notification copy. Distribution stays internal; the public-store gates below still apply.

Already done on the hosted project: migrations through
`20261121152018_couple_live_updates.sql` are applied, and `process-notification-queue` runs the
new copy and sound rules. CI is green on `main`, and the two-device Maestro journey passed 32/32
on a release build (before live couple updates landed).

- [ ] `supabase migration list --linked` shows no local migration missing from the hosted project.
- [ ] The journey passes on a fresh release build: `npm run e2e:build:android`, install the APK on
      both emulators, then `npm run e2e:maestro:journey -- --build release` (see `.maestro/README.md`).
- [ ] Version is `1.1.0` (Android `versionCode` 2, iOS `buildNumber` 2). The runtime version follows
      the app version, so over-the-air updates for 1.1.0 never reach 1.0.0 builds.
- [ ] The EAS `preview` environment defines `EXPO_PUBLIC_SUPABASE_URL`,
      `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `EXPO_PUBLIC_SENTRY_DSN` (`eas env:list --environment preview`).
      EAS doesn't upload the gitignored `.env`, and the app stops at launch without the Supabase values.
- [ ] `eas build --profile preview --platform android`, then install over 1.0.0 on both partners' phones.
      iOS builds for devices need a paid Apple Developer account.

On two physical phones signed in as a couple:

- [ ] Pushes arrive for a pulse, a revealed ritual, an unlocked capsule, and the daily ritual reminder
      (13:30 UTC); only partner-initiated ones play a sound, and none show notes or answers.
- [ ] Quiet hours hold pushes until they end.
- [ ] A reunion edit and an unpair on one phone show up on the other without a refresh.
- [ ] A photo capsule uploads from the gallery and from the camera, and opens on the other phone.
- [ ] The new fonts, icons, and splash screen render correctly on iOS and Android.
- [ ] Sentry shows no new errors for release `tara@1.1.0`.

## Release scope confirmation

- [ ] This release includes documentation, QA hardening, and reliability validation only.
- [ ] No new product features were added as part of the release candidate.
- [ ] Product behavior changes are limited to bug fixes and safety/privacy corrections.
- [ ] Build metadata records who signed off and which commit/build was validated.

## 1) App config and branding assets

- [ ] `app.json` app identity fields are reviewed: `name`, `slug`, `scheme`, orientation, version.
- [ ] iOS metadata is reviewed: `bundleIdentifier`, `buildNumber`.
- [ ] Android metadata is reviewed: `package`, `versionCode`.
- [ ] `eas.projectId` is present and matches the intended Expo project.
- [ ] Icon assets exist and render correctly:
  - [ ] `assets/icon.png`
  - [ ] `assets/adaptive-icon.png`
- [ ] Splash asset exists and renders correctly:
  - [ ] `assets/splash-icon.png`
- [ ] Any placeholder branding is explicitly marked before store submission.

## 2) Observability and error reporting

- [ ] Sentry initialization is validated for the target environment (`EXPO_PUBLIC_SENTRY_DSN` set where expected).
- [ ] Sentry release/environment tagging is validated.
- [ ] Sentry symbol/source map upload secrets are configured only in EAS/CI secrets:
  - [ ] `SENTRY_AUTH_TOKEN`
  - [ ] `SENTRY_ORG`
  - [ ] `SENTRY_PROJECT`
- [ ] Logs and monitoring payloads are validated to avoid private content leakage.

## 3) Supabase backend readiness

- [ ] Supabase migrations are applied and verified in target environments.
- [ ] Schema drift check has been completed before internal QA signoff.
- [ ] RLS policy checks are executed (see `rls-test-plan.md`).
- [ ] Edge Functions required for current flows are deployed and verified:
  - [ ] `process-notification-queue`
  - [ ] `check-push-receipts`
  - [ ] `process-account-deletion-requests`
- [ ] Edge Function secrets are configured in function env only (`CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, optional `EXPO_ACCESS_TOKEN`). Leave `ACCOUNT_DELETION_DRY_RUN` unset in production.
- [ ] Service role keys are not present in app runtime envs.

## 4) Push and notifications readiness

- [ ] Push credentials are configured for iOS and Android internal builds.
- [ ] Notification permission flow works on physical devices.
- [ ] Push token registration/unregistration flow works and is user-scoped.
- [ ] Notification content remains privacy-safe (no notes, ritual responses, or locked capsule content).
- [ ] Quiet-hours behavior is verified for recipient-side scheduling rules.

## 5) Privacy, compliance, and store policy artifacts

- [ ] Privacy policy is live at `https://tara-invite.vercel.app/privacy` and linked from the privacy center. Source: `web/invite/privacy.html`.
- [ ] App Store Connect account deletion requirement is satisfied:
  - [ ] In-app account deletion request/cancel flow is present.
  - [ ] Support/help text and policy references match implemented behavior.
- [ ] Google Play data deletion requirement is satisfied:
  - [ ] In-app deletion path is present.
  - [ ] Public data deletion URL/process is documented for Play listing (evidence artifact: `store-data-deletion.md`).
- [ ] App Store privacy labels and Google Play Data Safety answers are updated to match real collection/use.
- [ ] Data safety discloses precise location: a live share reads it to store a coarse spot, and a pinned note stores a precise place for 7 days. Background location is declared for shares that stay on.

## 6) QA execution and signoff

- [ ] QA plan has been executed (`qa-plan.md`).
- [ ] Manual critical path checklist has been executed (`manual-test-checklist.md`).
- [ ] Privacy review checklist has been executed (`privacy-review-checklist.md`).
- [ ] RLS test plan has been executed (`rls-test-plan.md`).
- [ ] Internal distribution checklist has been executed (`internal-distribution.md`).
- [ ] Internal tester signoff is recorded for at least:
  - [ ] One physical iOS device
  - [ ] One physical Android device
  - [ ] Two-account paired flow

## 7) Known deferred items (must remain explicit)

- [ ] Data export saves a JSON file of what that person wrote. Photos and videos are not in the file.
- [ ] Account deletion deletes unless `ACCOUNT_DELETION_DRY_RUN=true`. One controlled run on the hosted project is still unrecorded.
- [ ] Notification worker scheduling/ops hardening remains tracked if not fully enabled in all environments.
- [ ] Full public-store submission checklist remains deferred to Phase 15.
- [ ] Any additional deferred item found during QA is added to release notes before signoff.

## 8) Post-MVP decision gate

- [ ] Internal tester feedback has been reviewed (`experiments.md` outputs consolidated).
- [ ] Privacy issues from internal testing are triaged with owners and severity.
- [ ] RLS test gaps found during internal validation are resolved or explicitly blocked with owner signoff.
- [ ] Deletion/export processor status is checked (including destructive-mode verification state and known limitations).
- [ ] Next feature phase is selected and documented based on validation evidence; default remains Phase 16 Comfort Kit unless the roadmap is explicitly re-scored.
- [ ] No unresolved S0 privacy/security debt remains before Phase 16 implementation starts.
- [ ] AI and monetization remain deferred research tracks with no implementation commitment in the next phase.
- [ ] No new feature work starts before unresolved Phase 14 blockers are closed or explicitly waived by product + privacy/security owners.

## 9) Do-not-submit-until list

Do **not** submit to public stores until all of the following are true:

- [ ] Couple isolation is verified (no cross-couple data access).
- [ ] No broad authenticated RLS reads on private tables.
- [ ] Locked capsule content does not leak before unlock/open.
- [ ] Unrevealed ritual response data does not leak before reveal.
- [ ] Push payloads and logs/Sentry contain no private content.
- [ ] Account deletion and cancellation flows work end-to-end.
- [ ] Data export request flow is available and clearly labeled.
- [ ] Apple account deletion requirement evidence is complete.
- [ ] Google Play data deletion requirement evidence is complete.
- [ ] Privacy policy + Data Safety/Privacy labels are finalized and accurate.
- [ ] Internal distribution signoff is complete and documented.
- [ ] Product owner approval explicitly allows moving beyond internal-only distribution.
