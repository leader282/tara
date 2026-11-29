# Tara store data deletion

Public pages, ready to redeploy with the invite site:

- Privacy policy: `https://tara-invite.vercel.app/privacy` (`web/invite/privacy.html`)
- Data deletion: `https://tara-invite.vercel.app/delete-account` (`web/invite/delete-account.html`)
- In-app path: Settings, Account and safety. Type `DELETE`. Cancel from the same screen while the request is still scheduled.
- Support path if they can't open the app: the developer email on the Play listing, subject "Delete my Tara account", plus the email they used to sign in. After it is confirmed, deletion finishes within 7 days.
- What is deleted after 7 days: the account, profile, that person's answers, pulses, game answers, map notes, live share, and the photos and videos they uploaded. The shared space closes for both people.
- What is kept: a deletion record with the account removed, and the partner's account plus the photos the partner uploaded.
- In-app copy of written data: Settings, Account and safety, Save a copy. Photos and videos are not in the file.

Still required before `eas submit`:

- Redeploy the invite site so those two URLs resolve.
- Deploy `process-account-deletion-requests` from the same commit, with `ACCOUNT_DELETION_DRY_RUN` unset, and record one controlled deletion.
- Put the developer email on the Play listing. That address is the support path named above.
- Paste the Data safety answers below into Play Console.

## Google Play Data safety answers

Answer from what the app does today.

| Question | Answer |
| --- | --- |
| Does the app collect or share user data? | Yes, collected. Shared only with the other person in the couple space. Not sold. |
| Account info (email, name) | Collected, required for the account. Not shared outside the couple. |
| Photos and videos | Collected when someone adds them to a ritual answer or capsule. Shared with their partner. |
| App interactions / in-app content | Pulses, ritual answers, capsules, and game answers. Shared with their partner. |
| Location, precise | Collected. A live share reads precise location and stores a spot rounded to about a kilometer until the share ends. A pinned note stores a precise place for 7 days. Shared with their partner. Background location is used only while a share is on. |
| Device or other IDs | Push token, if notifications are allowed. Used to deliver notifications. |
| Crash logs | Collected if Sentry is enabled. Private content is stripped before send. |
| Data encrypted in transit | Yes. |
| Users can request deletion | Yes. In the app, and at `https://tara-invite.vercel.app/delete-account`. |
| Ads or tracking | No. |

## Play Console permission declaration

Background location (`ACCESS_BACKGROUND_LOCATION`) is used so a share can keep updating the partner's map when Tara is not on screen. The in-app disclosure runs before the system permission. The feature video for Play should show: start a share, leave the app, the other phone still sees the spot, then stop the share.
