# Tara Privacy Policy

The public page is `web/invite/privacy.html`, served at `https://tara-invite.vercel.app/privacy` after the invite site is redeployed. The HTML page is the authoritative text. Terms of use are `web/invite/terms.html`. Contact: chakrabortyaritra.2002@gmail.com.

## Product scope

Tara is a private space for exactly two partners. Tara has no public profiles, followers, discovery, public sharing, or payments.

## What Tara collects

- The email and account details used to sign in, and the profile someone chooses to fill in.
- What the two partners create: pulses, ritual answers, memory capsules, photos, videos up to five seconds, and the reunion countdown.
- A push token, if notifications are allowed.
- Location, only when that person chooses it. A live share reads the phone's precise location so Tara can show the partner a spot rounded to about a kilometer. That precise reading is not stored, and Tara does not keep a route. The spot is deleted when the share ends or they stop it. "Until I stop" keeps sharing in the background until they stop it. Their partner cannot turn it off.
- A note pinned on the map, including the precise place where it was pinned. Both partners see it for 7 days, then it is deleted. The author can delete it sooner.
- Records of a data export or an account deletion request.
- Reports of a partner (reason, details, both accounts) and blocks.
- Crash and reliability reports, with private notes, answers, and media stripped out.

## Services Tara uses

Supabase (accounts and content), Google Maps and Firebase Cloud Messaging, Expo (notifications and updates), Sentry (crash reports), and YouTube API Services (Listen together, Song of the day).

## What Tara does not do

- No public profile, followers, or discovery.
- No read receipts and no last-seen.
- No ads, payments, or subscriptions.
- No AI reading of memories, rituals, or capsules.
- Notifications name the kind of moment, never notes, answers, photos, or an exact place.

## How long Tara keeps it

- Today's ritual and the five before it. Older rituals, answers, and their photos and videos are deleted every day.
- Timeline entries older than seven days are deleted every day.
- Uploads that were never sent are deleted after one day.
- Capsules and their photos and videos stay until the account that owns them is deleted.
- Photos are re-encoded before upload, which removes embedded location data.

## A copy, and account deletion

Settings, then Account and safety. Save a copy downloads a file of what that person wrote. Photos and videos are not in that file.

Delete account waits 7 days, and the same person can cancel until then. After that, Tara deletes the account, that person's answers, and the photos and videos they uploaded. Their partner keeps their account. The shared space closes for both people.

If someone can't open Tara, they email chakrabortyaritra.2002@gmail.com, with the subject "Delete my Tara account" and the email they used to sign in. After that request is confirmed, the account is deleted within 7 days.

The public steps are `web/invite/delete-account.html`, served at `https://tara-invite.vercel.app/delete-account`.
