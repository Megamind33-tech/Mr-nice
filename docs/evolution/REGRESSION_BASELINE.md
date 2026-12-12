# Regression baseline

Recorded 2026-12-12 on branch `ccr-dcb7d11e-wwu8au`, after commit `ef98da0` plus the `/notifications` fix.
Environment: Linux container, Node 22, embedded PGlite database (fresh copy of the dev data), production build served
with `next start`, Chromium via Playwright.

## Automated checks

| Check | Command | Result |
|---|---|---|
| Unit and rules tests (incl. migrations applied to in-memory Postgres) | `npm test` (tournament-platform) | **71 tests, 71 pass, 0 fail** |
| Venue box tests | `python3 -m pytest -q tests` (production-engine) | **32 pass** |
| Type check | `npx tsc --noEmit` | clean |
| Lint | `npx eslint src tests` | 0 errors, 1 warning (`<img>` in `/market`, same pattern as existing pages) |
| Production build | `npx next build` | **succeeds** |

## Browser journeys (script: run against `next start`)

| Journey | Result |
|---|---|
| Register two clubs (Seller FC, Buyer FC) | pass, both land on `/dashboard` |
| Add a player to the squad, open to offers | pass |
| Record a physical test on Player development | pass ("Result added.") |
| Player appears on the public transfer market | pass |
| Buyer offers 20,000 → seller counters 30,000 → buyer accepts → seller records the player's signed consent → buyer completes | pass; status completed |
| Player is in the buyer's squad and gone from the seller's | pass |
| List a service in the marketplace; another account sends an enquiry; seller sees it in My listings | pass |
| HTTP 200 for `/notifications`, `/me`, `/feed`, `/videos`, `/clubs`, `/players`, `/tournaments`, `/live`, `/matches`, `/pricing`, `/dashboard`, `/dashboard/squad`, `/dashboard/site`, `/dashboard/kit`, `/dashboard/transfers`, `/dashboard/agents`, `/dashboard/scouting`, a player profile, `/market?tab=gear`, `/agencies/register` | all 200 |

## Known failures, recorded separately (existed before this work)

- D6: the server logs "unstable value Date.now() while prerendering" for `/tournaments/new`, `/subscriptions`,
  `/videos`, `/players`, `/matches`. The pages render and return 200. To fix in Stage 1.1.
- D2: the README's "Not built yet" sections are out of date.

## Not covered by this baseline (must be added before Stage 1 changes these areas)

- Organiser flow (season → competition → entries → fixtures → results → table) in a browser (rules are unit-tested).
- Brand offer flow, billing checkout with the test provider, kit print order, live match scoring, video upload, under-18
  visibility on every public list, agent representation with guardian consent.
- Mobile layouts (375 px) for the new pages.
- Real email, real S3 bucket, real payment provider: not available in this environment.

These journeys become the committed Playwright suite in Stage 1.8.

## After Stage 1 (2026-12-12)

| Check | Result |
|---|---|
| `npm test` | 73 pass, 0 fail (2 new: events grouping) |
| `tsc`, `eslint` | clean (1 existing `<img>` warning) |
| `next build` | succeeds |
| `tests/e2e/journeys.mjs` | **all 11 journeys and 27 page checks pass** |
| Server log during the run | **0 errors** (D1 and D6 fixed, plus 7 more pages with the same defect found by the new journeys) |

Journeys now covered: clubs, squad, growth test, transfer offer to completion, marketplace listing/enquiry/report,
organiser season → competition → entries → approvals → fixtures, live match linked to a fixture, official result →
match record → club scorers, events list, sponsorship accepted → brand on the club site.
Still not covered: billing checkout, kit order, video upload, agent representation with guardian consent, under-18
visibility, mobile widths.
