# Google Play: what to enter

Answers for Play Console, based on what Tara does in 1.7.0 (`versionCode` 12). Play's wording and
menu names change, so match by meaning. If a question isn't covered here, don't guess: check it first.

## Store listing (Grow users → Store presence → Main store listing)

**App name**

```
Tara
```

**Short description** (80 characters at most)

```
A private space for two: daily rituals, little games, songs, and where you are.
```

**Full description**

```
Tara is a small private space for exactly two people: you and your partner. No feed, no followers, no strangers.

Stay close through the day
• Send a little pulse when you're thinking of them
• Answer a shared ritual, then reveal both answers together
• Seal a memory capsule to open later
• Count down to the next time you see each other

Play together
• Connect Four, dots and boxes, doodle and guess, Two Truths, Memory Match, and more
• Watch each other's doodle as it's drawn

Listen together
• Play the same song at the same moment and pick a song of the day

Share where you are, only when you choose
• Turn on a live share so your partner can see roughly where you are
• A share can keep updating while Tara is closed or not in use, until it ends or you stop it
• Tara keeps a spot rounded to about a kilometre and no route history
• Pin a note to a place for your partner to find

Made to be calm
• Quiet hours, gentle notifications, no read receipts, no last-seen
• No ads

Tara is for adults in a relationship who both want to be here. You pair with an invite code, and either of you can unpair, report, block, or delete your account at any time.
```

**Graphics** (in `store/`)

- App icon: `store/icon-512.png`
- Feature graphic: `store/feature-graphic-1024x500.png`
- Phone screenshots: the five files in `store/screenshots/`, in number order

## Store settings

- App category: **Lifestyle**
- Contact email: `chakrabortyaritra.2002@gmail.com`
- Website: leave empty

## App content (Policy and programs → App content)

| Form | Answer |
| --- | --- |
| Privacy policy | `https://tara-invite.vercel.app/privacy` |
| Ads | No ads |
| App access | Some features are restricted. Add both review accounts (below) |
| Target audience | **18 and over** only. It does not appeal to children |
| News app | No |
| Government app | No |
| Financial features | None |
| Health features | None |
| Advertising ID | No |

### App access instructions

Passwords are in `store/review-accounts.local.txt`, which is not committed.

```
Tara pairs exactly two people. Two review accounts are already paired with sample content.
Sign in with the first account. To see the partner's side, sign in with the second on another
device. No invite code or email confirmation is needed.
```

### Content rating (IARC questionnaire)

- Category: the communication or social option
- Violence, profanity, drugs, gambling: **No**
- Sexual content: **No** to nudity, sexual activity and explicit material. **Yes** if asked about mild
  suggestive or romantic references: the "Spicy" Heart to heart deck asks about kisses, attraction and
  "a lazy morning in bed together"
- Users can interact or exchange content: **Yes** (only with their one partner)
- Shares the user's location with other users: **Yes**
- Digital purchases: **No**
- Reporting and blocking available: **Yes**

### Data safety

Play counts data as "shared" when it goes to a third party. Sending it to your partner is something
the user asks for, and Supabase, Sentry, Google and Expo act as service providers, so answer
**collected: yes, shared: no**.

To fill the form by import, open **Data safety**, choose **Import from CSV** and pick
`store/data-safety.csv`, which holds the answers below. It was filled in from this app's own **Export to
CSV** file (Google's sample file is missing required questions). If the form gains questions, export
again and fill that. Importing replaces earlier answers.

- Data encrypted in transit: **Yes**
- Account creation: **email and password**
- Deletion URL: `https://tara-invite.vercel.app/delete-account`

| Data type | Collected | Required or optional | Purpose |
| --- | --- | --- | --- |
| Name | Yes | Required | App functionality |
| Email address | Yes | Required | App functionality, account management |
| User IDs | Yes | Required | App functionality, account management |
| Other personal info (birthday, city, country) | Yes | Optional | App functionality, personalisation |
| Approximate location | Yes | Optional | App functionality |
| Precise location | Yes | Optional | App functionality |
| Photos | Yes | Optional | App functionality |
| Videos | Yes | Optional | App functionality |
| Other in-app messages (pulses, notes) | Yes | Optional | App functionality |
| Other user-generated content (answers, capsules, game answers, reports) | Yes | Optional | App functionality, fraud prevention and safety |
| Crash logs | Yes | Required | Analytics |
| Diagnostics | Yes | Required | Analytics |
| Device or other IDs (push token) | Yes | Optional | App functionality |

None of it is processed only in memory, used for advertising, or sold.

## Permission declarations

### Background location

Main purpose of the app:

```
Tara is a private app for two partners to stay close: shared rituals, games, music, and seeing where each other is when they choose to share.
```

Feature that needs background location:

```
Live location share. A user starts a share for their partner. It keeps updating while Tara is closed or in the background, so the partner sees the current spot, until the chosen time ends or the user stops it. An in-app disclosure appears before the system permission. Nothing is collected when no share is on.
```

### Foreground service (location)

Use: **user-initiated location sharing**.

```
When the user starts a live share, a foreground service with a visible notification keeps the partner's view up to date. It stops when the share ends or the user stops it.
```

### Precise location

```
A pinned note saves the exact place the user is standing so their partner can find it on the map. A live share also reads precise location, then stores a spot rounded to about a kilometre. Precise location is read only for actions the user starts.
```

Check this against the wording of the form when it appears. Google may ask why approximate location
is not enough for the live share.

### Demo video (unlisted YouTube link)

Record on a real phone, about 30 to 60 seconds:

1. Open the Location tab and start a share.
2. Let the in-app "Share where you are?" message stay on screen long enough to read, then tap Continue.
3. Grant location, choosing **Allow all the time**.
4. Press Home. Pull down the notification shade to show the sharing notification.
5. Show the partner's phone seeing the spot.
6. Stop the share.

## Testing → Closed testing

1. Create a closed track and choose countries. Under **Testers**, choose **Google Groups** and add
   `tara-app-tester@googlegroups.com` (a group at groups.google.com that anyone on the web can
   join). People on an email list must join the group too. Anyone who opted into internal testing
   must opt out of it first. The link to share is `https://tara-invite.vercel.app/test`.
2. Upload the newest production `.aab`.
3. Send for review, then send testers the opt-in link. Each one must accept and install.
4. Keep at least 12 opted in for 14 days in a row, then **Apply for production** on the Dashboard.

Keep notes on what testers tell you. The production application asks about it.

Under **Testers → Feedback URL or email address**, enter the feedback form:
`https://docs.google.com/forms/d/e/1FAIpQLScD0rad3D4KjRDE0EGxN1FHykX0Sovhy2lIu0pOnUI9PpF12w/viewform`.
The tester page links to it too. Answers are in the form's **Responses** tab.

Release notes:

```
<en-US>
First test release of Tara, a private space for two. Pair with an invite code, then try pulses, rituals, games, songs, capsules and live location sharing.
</en-US>
```

Message for testers:

```
I made Tara, a private app for two 💜 Looking for Android testers (18+) for 14 days. Bring your partner or a friend:
https://tara-invite.vercel.app/test
```

## Reviewing reports

Reports appear only in the database. In the Supabase dashboard, open **Table editor →
`user_reports`** regularly and act on anything there. Removing an account is done from
**Authentication → Users**.
