# Implementation roadmap, risk and rollback

Each stage is scoped, shipped, tested and **accepted by you before the next starts**. Stage 0 is this audit.

## Stage 1 — Repair and connect (no new product areas) — DONE, awaiting acceptance

Delivered: 1.1 prerender clock errors fixed on 13 pages (server log clean in the browser run); 1.2 README; 1.3 official
fixture results create or update a linked match record (`fixtures.match_id`, now unique), clubs add their own scorers,
official records cannot be disputed or deleted by a club; 1.4 live matches link to fixtures (`live_matches.fixture_id`),
"Watch live" on the competition page, the organiser is told the score at full time (the live score never becomes
official by itself); production sessions were already linked; 1.5 `/events` read model over fixtures, club tournaments,
live streams and ticket sales; 1.6 accepted club sponsorship adds the brand to the club site and a cancelled deal removes
it (`sponsors.brand_id`, `sponsors.offer_id`); 1.7 listings reportable, auto-hidden after 3 reports, admin hide/restore
(this also fixed "restore" un-suspending a club for unknown report types); 1.8 `tests/e2e/journeys.mjs`.
Migrations 0025–0027, all additive.


| Step | Change | Files | DB | Tests |
|---|---|---|---|---|
| 1.1 | Fix prerender clock errors: `/notifications` (done in this change), then `/tournaments/new`, `/subscriptions`, `/videos`, `/players`, `/matches` (D6) | those pages | — | server log clean in e2e |
| 1.2 | Update README status sections (D2) | READMEs | — | — |
| 1.3 | Link fixtures to matches: nullable `fixture_id` on `matches`; recording a fixture result creates/links the match so player stats, Elo and video work | `actions/competition.ts`, `lib/data.ts`, `lib/elo.ts` | additive column + unique index | governance-db test, e2e |
| 1.4 | Link live matches and production sessions to fixtures (nullable `fixture_id`); ending a live match proposes the fixture result to the organiser | `actions/live.ts`, `actions/production.ts` | additive columns | e2e |
| 1.5 | One events read model: `/events` listing tournaments and competition fixtures by date, sport, place | new `lib/events.ts`, `/events` | none (query only) | unit + e2e |
| 1.6 | Accepted sponsorship offer adds the brand to the club's `sponsors` (logo on site) | `actions/brand.ts` | additive `brand_id` on sponsors | e2e |
| 1.7 | Listings reportable (D4) | `report-button.tsx`, `actions/report.ts`, `/admin` | none (`target_type` is text) | e2e |
| 1.8 | Regression suite: Playwright journeys for the baseline (see REGRESSION_BASELINE.md) committed under `tests/e2e/` | new | — | — |

## Stage 2 — Shared infrastructure and resource exchange

`jobs` table + cron worker; providers (verified flag, categories incl. accommodation, transport, catering, medical,
facilities, kit makers; kit printers become a provider kind); resource requests (date, place, people, budget) →
matching providers notified → quotes (integer amounts) → comparison page → booking → completion; kit assistance
requests stay free; savings recorded only where a provider gives a reference price.

## Stage 3 — Sponsorship and commercial infrastructure

`sponsorship_assets` (club, team, fixture, tournament, player, kit position) and `asset_reservations` with an
exclusion constraint per asset and period and a category-conflict check; deliverables with evidence uploads; payment
tracking per deal (recorded, not taken, until a provider exists); performance report from real views/attendance.

## Stage 4 — Player recruitment and fans

Career entries; trials and free-agent status; QR tickets (signed token per order) with a check-in page for club staff,
attendance records; memberships and loyalty points from verified attendance only; fold `inquiries` into recruitment.

## Stage 5 — Media studio and broadcasting

Graphics rendered server-side from fixture/lineup/result/transfer data with club branding; broadcast output from the
venue box (MediaMTX → SRT/RTMP to YouTube or our HLS) with scoreboard overlay fed by live events; optional virtual
audience layer. Latency, recording and playback tested on real hardware before it is called done.

## Stage 6 — Advertising, analytics, international scale

Campaigns on top of sponsorship assets and video placements; youth protections (no targeting of minors' pages);
delivery evidence and reports; currency and locale work; queue (BullMQ/Redis) only if `jobs` volume needs it.

## Blocked on decisions from you

1. **Payment provider** (e.g. Flutterwave, DPO Pay, Stripe where available): merchant account and keys. Until then fan
   commerce stays manual and marketplace commissions cannot be collected.
2. **Commission rates** for marketplace bookings and sponsorship deals.
3. **Live streaming target**: YouTube/Facebook relay only, or our own HLS delivery (hosting cost).
4. **Brand name**: "Rondo" is a working name; the brief mentions "Viro Sports Live".

## Risk register and rollback

| Risk | Where | Mitigation | Rollback |
|---|---|---|---|
| Linking fixtures to matches double-counts stats or Elo | 1.3 | Unique `fixture_id`; idempotent create; recompute test | Column is nullable: stop writing it, `update matches set fixture_id = null` for linked rows created after the release tag; drop nothing |
| Migration fails on production Postgres | every stage | Only `CREATE`/`ADD COLUMN NULL`; run on a copy first; migrations reviewed for `DROP`/`ALTER TYPE` | Restore from the pre-release backup; app code of the previous tag still runs because columns are additive |
| Permission leak in a new workspace | 2–4 | Every action re-checks role server-side; e2e with a second account | Feature flag by env var per module; disable and redeploy |
| Safeguarding regression (minor shown) | any page listing players | Reuse shared filters; e2e checks with an under-18 player | Hide module; data unchanged |
| Payment granted without verification | billing extensions | Only `applySuccess` after provider `verify` (existing) | Refund path exists; entitlements reversible |
| Exclusive sponsorship double-sold | 3 | Database constraint, not only app logic | Constraint rejects; no data to repair |
| Broadcast hardware variability | 5 | Test on venue box with real cameras | Live embeds (existing) remain the fallback |

Every release is tagged; rolling back is redeploying the previous tag. Because migrations are additive, the previous
code runs on the newer schema.
