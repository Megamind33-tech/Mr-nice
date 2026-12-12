# Existing system audit (Stage 0)

Date: 2026-12-12 · Branch `ccr-dcb7d11e-wwu8au` (draft PR #2) · Commit `ef98da0` plus the `/notifications` fix.

This audit was written by reading the code, schema, migrations, tests and docs, and by running the test suites, the
production build and an end-to-end browser run. Where a status rests on reading the code alone, the matrix says so.

## 1. What the product is today

**Rondo** (working name, `src/lib/brand.ts`) is a football-first sports network. One Next.js application serves clubs,
players, fans, sponsors (brands), associations (organisers), agents and scouts, plus a separate venue-box program for
match recording.

| Part | Location | Stack |
|---|---|---|
| Web app (everything user-facing, server actions, API routes) | `tournament-platform/` | Next.js 16.5.1 (App Router, Cache Components), React 19.3, TypeScript, Tailwind 4, shadcn/base-ui, lucide |
| Database | `tournament-platform/src/db/schema.ts`, `drizzle/` | PostgreSQL via drizzle-orm 0.45. Dev: embedded PGlite in `.data/pglite`. Prod: `DATABASE_URL` (node-postgres) |
| Migrations | `tournament-platform/drizzle/0000…0024` (25 files) | drizzle-kit; applied automatically on first DB use |
| Venue box (recording, replays, camera health, AI suggestions) | `production-engine/` | Python 3.10+ standard library, MediaMTX, FFmpeg, SQLite |
| Kit designer | `src/lib/kit`, `/dashboard/kit/*` | fabric.js 2D, three.js 3D preview |
| Docs | `README.md`, `tournament-platform/README.md`, `tournament-platform/docs/payments.md`, `docs/football-production/phase-0-audit.md` | Markdown |

There is **no** NestJS, Redis, BullMQ, WebSocket server or Flutter app. Background work is done after the response
(`after()`), by cron-style HTTP endpoints (`/api/cron/billing`) or on the venue box. See TARGET_ARCHITECTURE.md for
why the plan does not add them yet.

## 2. Current architecture

```
                 Browser (all roles)                      Venue box (production-engine, Python)
                        │                                   │ HTTPS, device token
                        ▼                                   ▼
   ┌───────────────────────────── Next.js app ─────────────────────────────┐
   │ proxy.ts: custom domains, club subdomains, 404 pre-check              │
   │ Pages (≈140 routes)  ─ server components read via src/lib/*-data.ts   │
   │ Server actions (src/app/actions/*.ts, 24 files) ─ all writes          │
   │ API routes: media, video upload, clip/video views, feed,              │
   │   payments webhook, billing cron, production v1 (box)                 │
   │ Shared libs: auth (scrypt + hashed sessions), guard, rate limits,     │
   │   notify (in-app + email), storage (disk or S3), billing, governance  │
   └───────────┬────────────────────┬───────────────────┬─────────────────┘
               ▼                    ▼                   ▼
        PostgreSQL / PGlite   Disk or S3 bucket    Resend (email, optional)
        (89 tables)           (images, video)      Payment provider: test only
                                                   YouTube/Facebook embeds (live)
                                                   ffmpeg (optional, server)
```

### Roles and workspaces
One account can hold several workspaces (`myWorkspaces`, `src/lib/brand-data.ts`): fan home (`/me`), club studio
(`/dashboard`), player studio (`/player`), brand/sponsor (`/brand/[slug]`), organiser HQ (`/org/[slug]`), agency
(`/agency/[slug]`), plus platform admin (`/admin`, by `ADMIN_EMAILS`). Permissions are checked server-side in every
action (`guard.ts`, `clubForUser`, org role checks in `governance.ts`, `brand-data.ts`, `talent-data.ts`).

## 3. Database and integration map

89 tables, grouped by domain (names as in Postgres):

| Domain | Tables |
|---|---|
| Identity | users, sessions, password_resets, rate_events, audit_log |
| Clubs | clubs, club_staff, teams, posts, venues, subscribers, emails |
| Players | players, player_follows, player_registrations, player_tests, player_assessments |
| Matches and video | matches, match_videos, video_renditions, video_chapters, video_comments, comment_likes, video_likes, club_subscriptions, clips, clip_players, clip_likes, clip_view_days |
| Live and production | live_matches, live_events, production_devices, cameras, camera_health, production_sessions, recording_segments, replays, ai_events |
| Club-run tournaments | tournaments, tournament_entries, tournament_matches |
| Governance | sports, organizations, organization_members, organization_invites, seasons, club_affiliations, competitions, competition_seasons, competition_entries, fixtures |
| Fan commerce | products, ticket_events, campaigns (donations), orders |
| Sponsorship | sponsors (club-site logos), brands, brand_members, brand_shortlist, sponsorship_offers, offer_messages |
| Platform billing | billing_plans, billing_plan_features, billing_prices, billing_vouchers, billing_subscriptions, billing_payments, billing_ledger, billing_refunds, billing_webhook_events, billing_test_transactions |
| Kit | kit_designs, kit_printers, kit_orders, kit_order_lines, kit_order_events |
| Talent and transfers | agencies, agency_members, representations, scout_reports, agency_shortlist, transfer_offers, transfer_events, inquiries |
| Resource marketplace | market_listings, market_enquiries |
| Moderation and notifications | reports, notifications |

External integrations:

| Integration | Where | State |
|---|---|---|
| Email (Resend) | `src/lib/email.ts`, `emails` table | Sends only when `RESEND_API_KEY`, `EMAIL_FROM`, `APP_URL` are set; otherwise queued in the table. Not tested against live Resend in this audit. |
| Object storage (S3-compatible) | `src/lib/storage.ts` | Disk by default; S3 tested against the `s3rver` mock only, not a live bucket. |
| Payments | `src/lib/billing/providers/{test,types,index}.ts` | **Only the test provider exists.** No real money moves. Webhook, verification, ledger and refunds work against it. |
| Live streaming | `live_matches.youtubeUrl/facebookUrl` | Embeds YouTube/Facebook players; the platform does not carry video for live. |
| Video processing | `src/lib/video-process.ts` | Optional ffmpeg/ffprobe on the server: posters, 360p/720p MP4. No HLS. |
| Venue box | `production-engine/`, `/api/production/v1/*` | Recording, upload, replays, camera health, AI suggestions; device tokens. |
| Custom domains | `src/proxy.ts`, `/api/internal/domain` | DNS TXT verification; TLS and DNS for customer domains must be arranged outside the app. |

## 4. How domains connect today

```
 clubs ──< players ──< matches(+match_videos) ──► rankings (/players), Elo (/clubs), clips, feed
   │         │  └──< player_registrations ──► organizations/seasons (governance)
   │         ├──< transfer_offers ──► completion moves players.clubId and ends registrations
   │         ├──< representations ──► agencies (agents/scouts)
   │         └──< player_tests / player_assessments / clip_view_days ──► growth pages
   ├──< products / ticket_events / campaigns ──► orders (manual payment) ──► fan /me/orders
   ├──< live_matches (manual score, embeds)
   ├──< tournaments ──< tournament_matches          (club-run, separate from governance fixtures)
   ├──< competition_entries ──► fixtures            (association-run)
   ├──< sponsors (logos on club site)               (separate from brands/sponsorship_offers)
   └──< kit_designs ──► kit_orders ──► kit_printers
 brands ──< sponsorship_offers ──► clubs | players
 billing_* ──► entitlements for Player Pro / Club Premium
 production_* ──► venues ──► replays (not linked to matches/fixtures)
```

## 5. Disconnections and duplications found

These are the most important findings: much of the target can be reached by **connecting** what exists.

1. **Four representations of a match.** `matches` (club-posted result + video), `tournament_matches` (club-run cup),
   `fixtures` (association competitions) and `live_matches` (manual live score) do not reference each other. A
   fixture's result does not create a `matches` row, so it earns no player stats, video or Elo; a live match does
   not update the fixture when it ends. (Correction, Stage 1: `production_sessions` already had `fixture_id` and the organiser picks the fixture when planning a recording; `fixtures.match_id` existed but nothing set it.)
2. **Two competition systems.** Club-run `tournaments` and association `competitions/competition_seasons` overlap
   (draws, tables, results). Neither is deprecated; there is no shared "event" list or calendar.
3. **Two sponsorship systems.** `sponsors` (club-site logos the club types in) and `brands` + `sponsorship_offers`
   (deal workflow). An accepted offer does not add the brand to the club's sponsors; there is no inventory of
   sponsorable assets and so no exclusivity check.
4. **Two enquiry paths for players.** `inquiries` (old "contact the club" form) and the new `transfer_offers`.
   Both are live; the profile shows both.
5. **Fan commerce does not use billing.** Shop, tickets and donations are "requests" settled by manual payment and
   marked paid by the club. The billing module (ledger, webhooks) serves only platform plans.
6. **Tickets have no validation.** No QR code, no check-in, no attendance record.
7. **Resource marketplace is enquiry-only.** `market_listings` (services, second-hand gear) has no request-for-quote,
   quotes, bookings or verified providers. Kit printers are a separate supplier list (`kit_printers`).
8. **No career history table.** Moves are visible only through `transfer_events`; a player added by a new club
   starts a new `players` row (no global athlete identity across clubs).
9. **Notifications are in-app plus optional email.** No push, no queue.

## 6. Functional status report

Summary (details per feature in FEATURE_PRESERVATION_MATRIX.md):

| Status | Count | Examples |
|---|---|---|
| WORKING | 28 | Auth, club sites, results with video, rankings, video library, clips feed, tournaments, governance competitions, organiser HQ, brand workspace and offers, billing in test mode, kit designer and print orders, transfers, agencies, growth, marketplace listings |
| PARTIALLY_WORKING | 7 | Payments (test provider only), shop/tickets (manual payment), live (embeds, manual score), email (needs keys), S3 (mock only), server video processing (optional ffmpeg), custom domains (TLS outside the app) |
| DISCONNECTED (links between working parts) | 5 | Fixtures ↔ matches, live ↔ fixtures, club `sponsors` ↔ brand offers, production replays ↔ matches, `inquiries` ↔ transfers |
| BROKEN | 0 pages failing; 5 pages log prerender errors (D6) | `/notifications` had the same error and is fixed |
| MISSING | see section 7 | |
| DEPRECATED | 0 | Nothing is formally deprecated; `inquiries` is a candidate |

## 7. Missing functionality (against the master brief)

Checked by searching the whole code path, not just route names.

- Resource exchange: request for quotation, provider quotes, comparison, bookings, verified providers, negotiated discounts, savings measurement, accommodation/transport/catering categories as structured offers.
- Sponsorship: inventory of assets, exclusivity, deliverables and evidence, payment tracking per deal, performance reports, tournament/match sponsorship, shared programmes.
- Player economy: career history, trials, free-agent listing (players without a club), CV export.
- Media studio: generated matchday/lineup/result/transfer graphics from platform data.
- Broadcasting: platform-carried streaming, multi-camera switching, broadcast graphics overlay, virtual audience. (Recording and replays exist on the venue box.)
- Fan economy: QR tickets and check-in, attendance, loyalty rewards, memberships, communities.
- Events: friendlies, trials, camps as event types; one public calendar.
- Advertising: campaigns, inventory booking, delivery evidence, reports.
- Club operations: attendance (training), finances/ledger for clubs, documents, recruitment requirements.
- Online payment for fan commerce and marketplace commissions (blocked on a real payment provider).

## 8. Existing defects

| # | Defect | Where | State |
|---|---|---|---|
| D1 | `/notifications` read the clock during prerender ("unstable value Date.now()") because the list did not opt into request-time rendering | `src/app/notifications/page.tsx` | **Fixed** (`await connection()`), additive, one line |
| D2 | Top-level README lists features as "not built" that are built (market, tournaments, payments, password reset) | `tournament-platform/README.md` "Not built yet" | Open, docs only |
| D3 | A completed transfer reuses the same `players` row, so the old club's match history moves with the player record; per-club history is reconstructed only from `matches` | schema design | Open, needs career-history design (Stage 4) |
| D4 | Listings cannot be reported: the report system accepts club, player, match, comment only | `report-button.tsx`, `reports.targetType` | Open, Stage 2 |
| D6 | Same "unstable value Date.now() while prerendering" error logged by `next start` for `/tournaments/new` (15×), `/subscriptions` (14×), `/videos`, `/players`, `/matches` (1× each) during the browser run. The pages still return 200 and render; the error is in the server log | those pages | Open; same one-line fix as D1; Stage 1.1 |
| D5 | One `<img>` lint warning pattern is used across public pages (no `next/image`) | many pages | Accepted; not a functional defect |

No other failures appeared in tests, the build or the browser run (see REGRESSION_BASELINE.md).

## 9. Dependency map (what breaks what)

- `players` is the hub: matches, clips, follows, registrations, transfers, representations, growth, products (player merch), sponsorship offers. Any change to it is high risk.
- `clubs` owns sites, squads, commerce, kit, staff; suspension (`clubs.suspended`) hides content across all modules.
- Safeguarding depends on `players.dateOfBirth` + `guardianConsent` + `hidden`, applied in `getPlayerById`, feeds, rankings, merch, transfers, agencies. Every new module must reuse these filters.
- Billing entitlements gate Player Pro / Club Premium features only; basic access never depends on them.
- `notify.ts` is the single notification path (in-app + email); new modules must call it rather than add their own.
- `storage.ts` is the single media path; `/media/[key]` serves it.
- Governance rules (`governance.ts`) are pure and tested; fixtures and standings depend on them.
