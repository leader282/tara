# Tara Manual Test Checklist (Phase 14F)

Use this checklist for internal QA on real devices. Complete with at least two users (Partner A and Partner B) and preferably one outsider account.

## Pre-test setup

- [ ] Build installed from internal profile (`development` or `preview`), not Expo Go.
- [ ] Partner A and Partner B accounts are available.
- [ ] Devices have distinct timezones for notification/quiet-hours checks (recommended).
- [ ] Optional outsider account is ready for isolation checks.

## 1) Auth (sign-up, sign-in, sign-out)

- [ ] Partner A can sign up and land in onboarding.
- [ ] Partner A can sign out and is redirected to auth flow.
- [ ] Partner A can sign in again and session restores correctly.
- [ ] Invalid credentials show calm, non-sensitive error copy.

## 2) Onboarding

- [ ] Profile step saves display name/timezone/city/country/birthday.
- [ ] Emotional preferences step saves tone, preferred love signals, and notification tone.
- [ ] Quiet hours step validates required times when enabled.
- [ ] Complete step returns user to root and routes to invite/couple gate correctly.

## 3) Couple create/invite/accept

- [ ] Partner A can create a couple and receives an invite code.
- [ ] Partner A waiting state appears until Partner B joins.
- [ ] Partner B can accept invite and both land in paired state.
- [ ] Invalid/expired/used code is rejected with non-enumerating messaging.
- [ ] Third-user join attempt is rejected.

## 4) Couple home/countdown

- [ ] Paired home loads partner card, local time card, and reunion countdown card.
- [ ] Edit meetup updates countdown date/location and persists.
- [ ] Home actions route correctly to rituals, capsules, timeline, and settings.

## 5) Presence pulses/realtime

- [ ] Partner A sends pulse; Partner B sees realtime incoming pulse toast while online.
- [ ] Recent pulses list updates for both partners.
- [ ] Outsider cannot observe couple pulses through app UI.

## 6) Rituals/reveal behavior

- [ ] Today ritual renders for both partners.
- [ ] Partner A can submit a ritual response.
- [ ] Partner B cannot see Partner A response text/media before completing own response.
- [ ] After both complete, both responses become visible.

## 7) Memory capsules/unlock

- [ ] Partner A can create capsule with future unlock date.
- [ ] Locked capsule metadata is visible to partner, but private content is not.
- [ ] Creator can still view own pre-unlock content preview.
- [ ] Capsule cannot open before unlock time.
- [ ] Capsule opens after unlock and both partners can view opened content.

## 8) Timeline

- [ ] Timeline loads in paired state and supports refresh/pagination.
- [ ] Presence, ritual, capsule, and countdown entries appear with safe summaries.
- [ ] Timeline item taps navigate to expected destination screens.
- [ ] No private locked capsule note text appears in timeline cards.

## 8b) Play (two phones, both signed in to the same couple)

- [ ] Guess my answer: Play no longer shows a This or That tile. A round opens with two quick two-way picks, then three four-option questions. A plays; B gets a notification (if the app is closed) and sees "Your turn" on Play; A's answers stay hidden from B until B plays; both see the cards flip to reveal who knew whom. A finished This or That round from before still opens from Recently played, and its "Play another round" starts Guess my answer.
- [ ] Guess my answer: both play; each card flips to show answers and whether each guess was right.
- [ ] Doodle and guess: A picks a word and draws; B sees the drawing replay and the blanks, never the word; a wrong guess shakes, a right one (plural forgiven) celebrates; the word shows for both once it ends.
- [ ] Doodle tools: 16 colors, an eraser (paints over strokes in white), four brush sizes, undo, and clear all work, and the replay on B's phone matches what A drew.
- [ ] Doodle round settings: with a 30-second drawing time, the timer counts down and the doodle sends itself at zero (or says nothing was drawn). With "Pick from 4", B sees four word buttons and has one try. With a 30-second guess timer, B's timer starts the first time B opens the round, and at zero both phones show "Time ran out" with the word.
- [ ] Doodle live: with B on the Play tab, A starting to draw shows B a green "drawing for you right now" banner. B taps it and sees each stroke appear (and undo or clear) within a second or two, plus the blanks. When A sends, B's phone moves straight to guessing. With B away, A's "Invite to watch" sends a notification that opens the watch screen. During B's quiet hours it says so instead of sending.
- [ ] Connect Four and dots and boxes: moves appear on the other phone within a second or two; out-of-turn taps do nothing; closing a box gives another line; winning lines and results show on both phones; Rematch starts a new game.
- [ ] Play hub: games sit under "Get to know each other", "Draw and guess", "Head to head", and "Right now, together". There is no Tic-tac-toe tile; an old tic-tac-toe game still opens from Recently played, and its Rematch starts Connect Four.
- [ ] Connect Four: tapping anywhere in a column drops the piece to the lowest open slot on both phones; a full column does nothing; four in a row (across, down, or diagonal) glows and ends the game.
- [ ] Memory match: flipping one card shows it on both phones; a missed pair stays up for about two seconds, then turns back over and the turn passes; a found pair stays up in the finder's color, scores a point, and keeps the turn; the higher score wins when all 8 pairs are found.
- [ ] Heart to heart: choose Light, Deep, or Spicy; both answer the same three questions in writing; answers stay hidden until both have sent; the reveal shows both answers side by side and the timeline moment names the level.
- [ ] Finish my sentence: each finishes three sentences for themselves and guesses the partner's endings; after both send, each rates the other's guesses (Not quite, Close, Nailed it); each score appears once the partner has rated.
- [ ] Two truths and a lie: A writes three statements and marks the lie; B picks one; both see which was the lie and what B guessed. Only one round can wait at a time.
- [ ] Petals: A picks a word (or a suggestion) and an optional hint; B taps letters, and each wrong letter drops one of six petals; a wrong full-word guess also costs a petal; solving or running out shows the word on both phones.
- [ ] Tap together: presence shows "is here" only while both have the screen open; each sees the other's touch; holding together for 3 seconds blooms with a heartbeat haptic; a "Held on together" moment lands on the timeline.
- [ ] Tap together invite: notifies the partner; during the partner's quiet hours it says so and sends nothing.
- [ ] Ending a round early from the header keeps the other partner's hidden answers hidden.
- [ ] Turning off Games in notification settings stops game notifications.
- [ ] With the system's Reduce Motion on, bursts and loops don't play and everything still works.

## 8c) Location (two phones on 1.4.1, both signed in to the same couple)

Needs the 1.4.1 build, with a Google Maps key in the build. On an emulator, set a location with `adb emu geo fix <longitude> <latitude>` before starting a share. Background updates and the persistent notification need a real phone.

- [ ] The tabs are Home, Play, Location, Capsules, Timeline. Home has no location card. Rituals open from Today's ritual on home.
- [ ] A chooses 2 hours. The system location prompt appears, then a persistent "Sharing where you are" notification, and the map shows A's spot. Not a path.
- [ ] B sees A's dot on the Location tab and gets one invitation. B does not start sharing just because A did, and B has no way to stop A's share.
- [ ] Moving A moves the same dot. It does not draw a route.
- [ ] A stops the share. The dot disappears on both, and nothing about it is left on the timeline.
- [ ] Turning off "Where you are" in notification settings stops the invitation. The share still shows when B opens Tara.
- [ ] Denying location leaves the share unstarted.
- [ ] Each person shows as an initials pin. When both are live, a dashed line joins them and the top chip shows how far apart they are.
- [ ] A pins "At the bus stand". It appears as a bubble with the time on both maps, B gets one "pinned a note" notification, and tapping the note in the list moves the map to it.
- [ ] Only A sees a delete button on A's note. Deleting it removes it from both maps.
- [ ] On a fresh install, opening Location asks for "while using the app" location once and centers on the blue dot without starting a share. Denying it leaves the map usable; a later open does not ask again, and "Open Settings" in the distance card goes to Tara's settings.
- [ ] With B live (or only B's latest note pinned), A's distance card shows "N km apart", "Kavya is live" (or "From Kavya's note, time"), rough walk/drive/flight chips, and B's local time with the time difference. The top chip shows the same distance.
- [ ] Directions opens Apple Maps (iOS) or Google Maps (Android) with B as the destination. Meet halfway drops a "Halfway" marker between you and reframes the map; "Cafés there" searches cafes around that point; Hide halfway removes the marker.

## 8d) Song of the day and Listen together (two phones, both signed in to the same couple)

Needs a new build: it adds `react-native-webview`, so an over-the-air update is not enough. Also redeploy the `process-notification-queue` function for the new `music` notification type.

- [ ] Home shows a Song of the day card. It reads "Pick a song for today" until someone picks, then shows the partner's song (or yours while you wait for theirs).
- [ ] In Music, paste a `youtu.be` link, then a `youtube.com/watch?v=` link, then a `music.youtube.com` link. Find song shows the thumbnail, title, and channel. A Vimeo link says it doesn't look like a YouTube link.
- [ ] A shares a song with a note. B gets one "picked a song for today" notification, and tapping it opens Music with A's song and note. Changing the song the same day does not notify again.
- [ ] Listen together on both phones: the dot turns green with "Kavya is listening with you". Play on A starts B within about a second. Pause, back 10 seconds, and forward 10 seconds move both phones.
- [ ] B joins while A is already playing: B starts at A's spot, not from the beginning, and A's song is kept.
- [ ] Play something else (a chip or a pasted link) switches the song on both phones.
- [ ] With B not on the screen, Invite sends one "wants to listen together" notification, and the tap opens Listen together. A second invite within ten minutes says it's already on its way.
- [ ] The screen doesn't sleep while listening. After backgrounding and coming back, the phone catches up to the partner.
- [ ] A video that can't be embedded shows the "doesn't let it play inside other apps" message with Open in YouTube.
- [ ] Turning off "Pulses and songs" stops both kinds of music notifications.

## 9) Media upload/access

- [ ] Photo picker flow works on both iOS and Android physical devices.
- [ ] Upload progress and failure states are surfaced clearly.
- [ ] Private image rendering uses signed URL access and loads for authorized user.
- [ ] Partner cannot access media tied to unrevealed ritual response.
- [ ] Partner cannot access media tied to locked capsule before open.

## 10) Notifications

- [ ] Notification permission prompt and denied/granted states are handled correctly.
- [ ] Push token registration succeeds when permission is granted.
- [ ] Notification preference toggles persist across app restart.
- [ ] Quiet-hours toggle and time windows persist.
- [ ] If worker environment is enabled, notification deep links route to expected screens.

## 11) Settings/profile/quiet hours

- [ ] Profile settings save and reload.
- [ ] Emotional settings save and reload.
- [ ] Quiet-hours settings save and reload.
- [ ] Couple settings save and remain unavailable for unpaired users.

## 12) Unpair

- [ ] Unpair confirmation requires exact `UNPAIR` text.
- [ ] Successful unpair returns user to invite flow.
- [ ] Couple-scoped content no longer appears after unpair.

## 13) Account deletion request/cancel

- [ ] Deletion request requires exact `DELETE` text.
- [ ] Request creates pending status with scheduled metadata.
- [ ] Pending request can be canceled.
- [ ] User cannot cancel another user's request.

## 14) Data export request

- [ ] Data export request action is available from account safety.
- [ ] Latest request status appears in account safety.
- [ ] UI clearly communicates placeholder behavior (no immediate file generation).

## 15) Offline/error states

- [ ] Network loss during auth/pairing/mutations shows recoverable errors.
- [ ] Retry controls work on key error states (home, rituals, capsules, timeline).
- [ ] App does not crash when reopening after temporary connectivity loss.

## 16) Sign-out cache clearing

- [ ] Sign out from paired state returns to auth flow.
- [ ] Sign in as a different user does not show previous user's couple data.
- [ ] Timeline/capsules/rituals queries are refreshed for the new session.
- [ ] Push token unregister is attempted during sign-out (best effort) and app sign-out still succeeds if it fails.
