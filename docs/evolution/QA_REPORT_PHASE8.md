# Phase 8: QA and regression report (12 Dec 2026)

This covers the dashboard redesign (phases 1–7) and the fan-side changes: the video-app home, the Fan Lounge and cast-to-TV.

## What was run

| Check | Result |
|---|---|
| TypeScript (`tsc --noEmit`) | Clean |
| ESLint (all of `src` and `tests`) | Clean |
| Unit tests (`npm test`) | 83 of 83 pass |
| Production build (`next build`) | OK |
| Browser journeys (`tests/e2e/journeys.mjs`, Playwright, production build, throwaway database) | 68 of 68 checks pass |
| Server log during the journeys | 0 errors |
| Migrations | 30 files, all additive. 0029 adds `users.display_name` and `lounge_messages`. |
| CI on PR #2 | Green on every pushed commit before this one. This commit's run is reported separately. |

## What the browser journeys now cover

- **Club and sponsor deals:** club registration, a sponsorship offer, and a transfer between clubs.
- **Organiser and results:** organiser sign-up, a season, a competition, club entry, and the fixtures page.
- **Score rules:** clubs cannot enter scores. Officials record results and scorers.
- **Match official:**
  - An official is appointed and runs the live console: kick-off, goals, a card, full time.
  - The public competition page shows the game as live while it runs.
  - Discipline appears on the league overview.
- **Player profile:** a player claims their profile and opens the player studio.
- **Fan home:** shows clips, match videos and the lounge.
- **Fan Lounge:**
  - An email is refused as a lounge name.
  - A message is posted and seen by another fan under the lounge name, never the email.
  - Other fans can report it, and the author can delete it.
  - Unknown rooms are closed.
- **Admin:** the overview, reports, agencies, print shops and billing open. Non-admins see "Not available".
- **Pages load:** 30 public and signed-in pages return without an error.
- **Phone layout (new in this phase):** every dashboard is checked at 375 px for sideways scrolling.

## Defects found in this phase and fixed

1. **The player studio was 102 px too wide on a 375 px phone.** The follower chart forced its grid column wider. Fixed by giving the grids a minimum-width setting (`grid-cols-1` and `minmax(0, …)`). The same pattern was fixed on six other pages that had it: the club dashboard, league overview, agency player page, player development, kit order and player channel.
2. **The fan home was 37 px too wide on a phone.** The shelf headers couldn't wrap, and the lounge list grid sized itself to its longest room name. Both fixed.
3. **The admin reports page logged an error on each visit.** It read the database before marking itself as per-request (`connection()`). Fixed.
4. **The new "restore" branch for lounge reports broke the existing if/else chain.** Found in review before shipping and fixed.

## What is still unfinished

Each of these is a gap in the product, not a hidden fault. Where a page touches one, it says so rather than showing invented figures.

**Money**
- Payments are not connected. The PayPal provider is planned for the existing billing provider interface, configured by environment variables only.
- Premium is granted by hand on the admin overview.
- Ticket, shop and donation orders are requests until payments arrive.

**Sponsors**
- Clubs can't publish sponsorship packages with prices.
- There is no campaign deliverable or performance tracking.

**Realtime**
- Live pages refresh on a timer: lounge every 5–15 s, live match 20 s, console 30 s.
- Push updates (server-sent events fed by Postgres notify) are designed in `DASHBOARD_REDESIGN.md` but not built.

**Casting**
- Uses the browser's built-in cast support (the Remote Playback API): Chromecast in Chrome and Android, AirPlay in Safari. The button hides where the browser can't cast.
- Firefox has no support.
- Streams embedded from YouTube or Facebook cast from that platform's own player button.
- There is no custom TV app.

**Fan Lounge**
- Text only: no images, reactions or replies.
- Rooms cover all of GSN, followed clubs and live matches only.
- No per-room moderators. The GSN admin team moderates.
- No block or mute between fans.

**Match officials**
- Friendlies can't request an official yet (an open question for the product owner).
- Suspensions from cards are not tracked.

**Clubs**
- No verification badge.
- No trial invitations.
- Accommodation, catering and training facilities aren't in the marketplace; the club dashboard marks them "Not on GSN yet".

**Admin**
- No moderation history or audit-log viewer.
- No per-user actions (suspending a user, resetting sign-in).

**Media**
- Uploads are stored on the server's disk with no CDN, and no image sizes are generated.
- Stock scene photos stand in until clubs upload their own.

## How to repeat this report

```
npm test && npx tsc --noEmit && npx eslint src tests && npx next build
# then start the production server on a copy of the dev database with
#   ADMIN_EMAILS=admin-e2e@example.test npx next start -p 3311
# and run
E2E_ADMIN_EMAIL=admin-e2e@example.test BASE_URL=http://localhost:3311 node tests/e2e/journeys.mjs
```

Set `SHOTS_DIR` to also save desktop and 375 px screenshots of every dashboard.
