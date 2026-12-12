# Feature preservation matrix

Paths are relative to `tournament-platform/`. "Basis" says how the status was established:
**E2E** = exercised in a browser against the built app during this audit; **T** = covered by `npm test`;
**B** = compiles in `next build`; **R** = code path read end to end.
Every row is "preserve": nothing here is to be removed. "Improve" and "Missing" feed the roadmap.

| # | Feature | Frontend | Backend | Data | Status | Basis | Depends on | Improve / missing |
|---|---|---|---|---|---|---|---|---|
| 1 | Accounts, sign-in, sessions, password reset | `/register`, `/signup`, `/login`, `/forgot`, `/reset/[token]` | `actions/auth.ts`, `lib/auth.ts` (scrypt, hashed sessions) | users, sessions, password_resets, rate_events | WORKING | E2E, B | rate.ts, email.ts | Email verification missing |
| 2 | Multi-workspace switcher | `components/workspace/frame.tsx` | `lib/brand-data.ts` `myWorkspaces` | — | WORKING | E2E, R | all workspaces | Add sponsor/supplier dashboards as roles grow |
| 3 | Club studio and squad | `/dashboard`, `/dashboard/squad`, `/dashboard/staff` | `actions/club.ts`, `actions/staff.ts`, `lib/club-studio.ts` | clubs, players, club_staff, teams | WORKING | E2E | guard.ts | Training attendance, documents, club finances missing |
| 4 | Free club website (3 skins, news, team, tickets, shop, donations, sponsors) | `/clubs/[slug]/*`, `/dashboard/site` | `actions/site.ts`, `lib/site-club.ts` | posts, products, ticket_events, campaigns, sponsors | WORKING | R, B | storage.ts | Sponsors are free text, not linked to brands |
| 5 | Club subdomains and custom domains | `proxy.ts` | `actions/domain.ts`, `/api/internal/domain` | clubs.domain fields | PARTIALLY_WORKING | R | DNS/TLS outside app | TLS automation outside the app |
| 6 | Match results with video evidence, confirm/dispute | `/dashboard/results`, `/matches/[id]` | `actions/match.ts`, `/api/matches/[id]/video` | matches, match_players, match_videos | WORKING | R, B | storage, video-process | Not linked to fixtures (D: disconnected) |
| 7 | Under-18 safeguarding (hidden until guardian consent) | all public pages | `getPlayerById`, feed and ranking filters | players.dateOfBirth, guardianConsent, hidden | WORKING | R, T | — | Keep as a shared rule for every new module |
| 8 | Player market and rankings | `/players` | `lib/data.ts` | players, matches | WORKING | R, B | #6 | — |
| 9 | Public player profile | `/players/[id]` | `lib/player-channel.ts`, `talent-data.ts` | players, clips, follows, representations | WORKING | E2E | #7 | Career history, CV missing |
| 10 | Player studio | `/player/*` | `actions/player.ts`, `lib/player-studio.ts` | players.userId, clips | WORKING | R, B | claim flow `/claim/[token]` | — |
| 11 | Clips feed, likes, follows | `/feed`, `/api/feed` | `actions/clips.ts`, `lib/feed.ts` | clips, clip_likes, player_follows | WORKING | R, T | storage | — |
| 12 | Video library, watch, channels, comments, likes, chapters | `/videos`, `/watch/[id]`, `/channel/[slug]` | `actions/video.ts`, `lib/library.ts` | match_videos, video_* | WORKING | R, B | video-process | No adaptive streaming (HLS) |
| 13 | Server video processing | — | `lib/video-process.ts` | video_renditions | PARTIALLY_WORKING | R | ffmpeg on server | Optional; skipped without ffmpeg |
| 14 | Live matches (embeds, manual score, timeline) | `/live`, `/live/[id]`, `/clubs/[slug]/live` | `actions/live.ts`, `lib/live.ts` | live_matches, live_events | PARTIALLY_WORKING | R | YouTube/Facebook | Platform streaming, link to fixtures missing |
| 15 | Club-run tournaments (cup, league, seeded draw) | `/tournaments/*` | `actions/tournament.ts`, `lib/tournament.ts` | tournaments, tournament_* | WORKING | R, B | Elo | Separate from governance competitions |
| 16 | Club Elo ratings | `/clubs` | `lib/elo.ts` | matches, tournament_matches | WORKING | R | #6, #15 | Fixture results do not count |
| 17 | Organiser HQ: seasons, competitions, members, invites | `/organisers/register`, `/org/*` | `actions/org.ts`, `actions/competition.ts`, `lib/governance.ts` | organizations, seasons, competitions, … | WORKING | T (governance-db), B | — | Officials, online entry fees missing |
| 18 | Entries, affiliations, player registrations, fixtures, tables | `/dashboard/competitions`, `/org/[slug]/*`, `/competitions/[id]` | `actions/entries.ts`, `lib/edition-fixtures.ts` | competition_entries, fixtures, player_registrations | WORKING | T, B | #17 | Fixture result → matches/stats not connected |
| 19 | Venue production engine (record, upload, replays, health, AI suggestions) | `/org/[slug]/production/*` | `actions/production.ts`, `/api/production/v1/*`, `production-engine/` | production_*, cameras, replays, ai_events | WORKING (sessions already link to fixtures; replays not yet to match records) | T (32 Python tests), B | venue hardware | Link sessions to fixtures; broadcast output |
| 20 | Sponsor (brand) workspace, shortlist, offers, messages | `/brands/register`, `/brand/[slug]/*`, `/offers/*` | `actions/brand.ts`, `lib/sponsor.ts` | brands, sponsorship_offers, offer_messages | WORKING | T (sponsor), B | notify | Inventory, exclusivity, deliverables, reports missing |
| 21 | Platform billing (plans, prices, vouchers, checkout, webhooks, ledger, refunds, receipts) | `/pricing`, `/billing/*`, `/admin/billing` | `actions/billing*.ts`, `lib/billing/*`, `/api/payments/[provider]/webhook`, `/api/cron/billing` | billing_*, audit_log | PARTIALLY_WORKING | T (billing), R | provider | **Test provider only; no real provider connected** |
| 22 | Fan home: following, liked, tickets and orders | `/me/*` | `lib/fan.ts` | orders, follows | WORKING | R, B | #4 | Memberships, loyalty missing |
| 23 | Shop, tickets, donations (request + manual payment) | `/clubs/[slug]/shop`, `/tickets`, `/support`, `/order/[id]` | `actions/site.ts` | orders | PARTIALLY_WORKING | R | club confirms payment | Online payment, QR ticket check-in missing |
| 24 | Notifications (in-app, email) | header bell, `/notifications` | `lib/notify.ts`, `actions/notifications.ts` | notifications, emails | WORKING (after D1 fix) | R, B | email | Push missing |
| 25 | Email delivery | — | `lib/email.ts` | emails | PARTIALLY_WORKING | R | Resend keys | Not tested live |
| 26 | Object storage | `/media/[key]` | `lib/storage.ts` | — | PARTIALLY_WORKING | R | S3 keys | Not tested against a live bucket |
| 27 | Moderation and reports, admin queue | report buttons, `/admin` | `actions/report.ts`, `lib/admin.ts` | reports | WORKING | R | ADMIN_EMAILS | Listings not reportable (D4) |
| 28 | Newsletter | club site footer, dashboard | `actions/newsletter.ts` | subscribers, emails | WORKING | R | email | — |
| 29 | Kit designer (2D layers, 3D preview) | `/dashboard/kit/studio/*` | `src/lib/kit`, `actions/kit.ts` | kit_designs | WORKING | T (kit), B | fabric, three | — |
| 30 | Kit print orders to local printers | `/dashboard/kit/orders/*`, `/printer/[token]`, `/admin/printers` | `actions/kit.ts` | kit_orders, kit_printers | WORKING | T, R | — | Printers are not marketplace providers yet |
| 31 | Player enquiries (old contact form) | profile aside | `actions/market.ts` | inquiries | WORKING / overlaps #32 | R | — | Candidate to fold into transfer offers |
| 32 | Transfer offers: offer, counter, accept, consent, complete | `/transfers/*`, `/dashboard/transfers`, `/player/transfers` | `actions/talent.ts` `moveTransfer` | transfer_offers, transfer_events | WORKING | **E2E** (offer → counter → accept → consent → complete; player moved), T | registrations | Career history entry on completion |
| 33 | Agents and scouts: agency signup, reports, shortlist, representation with consent, admin verification | `/agencies/register`, `/agency/*`, `/dashboard/agents`, `/player/agents`, `/admin/agencies` | `actions/talent.ts` | agencies, representations, scout_reports | WORKING | E2E (pages 200), T, B | admin | Not yet exercised: full representation flow in browser |
| 34 | Player growth: season stats, tests, coach reports, audience | `/dashboard/development/*`, `/player/growth`, profile | `talent-data.ts`, `components/growth.tsx` | player_tests, player_assessments, clip_view_days | WORKING | **E2E** (test recorded), T | #6 | Fixture stats not counted |
| 35 | Marketplace: merch, services, second-hand gear, enquiries | `/market/*`, `/me/listings` | `actions/talent.ts` | market_listings, market_enquiries | WORKING | **E2E** (listing → enquiry → seller sees it) | products | RFQ/quotes/bookings missing |

## Comparison: existing → target

| Existing functionality | Target functionality | Required change | Risk | Priority |
|---|---|---|---|---|
| `fixtures` results, `matches`, `live_matches`, `tournament_matches` separate | One match record feeding stats, tables, Elo, media, live, sponsorship | **Connect**: add nullable `fixture_id` to matches/live_matches/production_sessions; on fixture result create or link a `matches` row | Medium (core tables, additive columns) | P1 |
| Club-run tournaments + association competitions | One events list and calendar, sport-agnostic | **Connect**: a read model (view) over both; no table merge | Low | P1 |
| `sponsors` (logos) + brand offers | Sponsorship network with inventory and exclusivity | **Connect** accepted offer → club sponsor row; **build** `sponsorship_assets` + reservations with exclusivity constraint, deliverables, evidence | Medium | P2 |
| Shop/tickets/donations manual payment | Online payment, QR tickets, attendance | **Build** ticket QR + check-in (no payment needed); **connect** orders to billing once a real provider exists | Medium; payments blocked on provider | P2 (QR), P3 (payment) |
| `market_listings` enquiries; `kit_printers` | Resource exchange with RFQ, quotes, comparison, bookings, verified providers | **Build** resource_requests, quotes, bookings; **connect** kit printers as a provider kind | Medium | P2 |
| `transfer_events`, players per club | Career history, trials, free agents | **Build** career_entries written on squad add and transfer completion | Low–medium | P3 |
| Brand workspace | Advertising inventory, campaigns, reports | **Extend** brand workspace; reuse sponsorship assets | Medium | P5 |
| Production engine (record, replays; sessions linked to fixtures) + live embeds | Broadcast system, graphics, virtual audience | **Integrate** existing streaming (MediaMTX → SRT/RTMP → YouTube/own HLS); graphics overlay from fixture data | High | P4 |
| None | Media studio graphics from real data | **Build** server-rendered graphics (reuse kit/canvas stack) | Low | P4 |
| `inquiries` + `transfer_offers` | One recruitment pipeline | **Connect**: show enquiries as "pre-offer" conversations; keep the table | Low | P3 |
| Test payment provider | Real payments | **Integrate** a provider (Flutterwave/DPO etc.) via the existing `PaymentProvider` interface | Medium; needs merchant account and keys | Blocked on user decision |

## Change by product decision (12 Dec 2026): scores come from officials only

The product owner ruled that match scores may only come from match officials or official online systems, never from the clubs playing.

| Feature | Before | Now | Data |
|---|---|---|---|
| Club posts a result (`/dashboard/results`) | Any club could post a score | Retired. The page explains who records scores | Existing club-posted matches kept, labelled "Club-posted, not official" |
| Opponent confirms or disputes | Opponent club confirmed or disputed | Retired | Statuses kept as they were |
| Scorers on a competition match | Each club entered its own scorers | The competition's officials (members who can confirm results) enter scorers for both sides | Existing scorer rows kept |
| Live stream score | Club changed the score on any stream | Not editable on streams linked to a competition fixture; viewers see "vs" and the official result comes from the organiser. Unlinked streams keep a score marked "Broadcast score, not official" | Unchanged |
| Competition and tournament results | Organiser records | Unchanged | Unchanged |

Built next (same day): the **match official** role. A referee coordinator or admin appoints an official to each fixture (`/org/<slug>/officials`). The official, or the organisation's results staff, runs the game from `/officiate/<fixture>`: kick-off, goals with scorer and assist, own goals, cards, half time, then full time, which writes the official result and the scorers through the same path as the organiser's result form. The public competition page, the linked stream and the match page show the official's score. Migration `0028_match_officials` adds `fixture_events` and three nullable fixture columns, and widens the role check; nothing is removed.

Still to build: an import from official online systems.
