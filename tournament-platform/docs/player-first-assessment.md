# GSN player-first directive: Phase 1 assessment

Checked against the repository, not against the marketing copy. "Works" means code exists with a backend and was exercised; "Partial" means it exists but cannot yet serve a player who has no club.

## What already works and will be reused

| Area | Where | Notes |
|---|---|---|
| Accounts, sessions, rate limiting | `auth`, `sessions`, `rate_events` | Reused as is |
| Player record, claim by invite, guardian-consent flag, hidden flag | `players` | `club_id` is already nullable, so a player without a club is possible in the schema |
| Player studio (light theme, mobile shell) | `/player/*`, `player-shell.tsx` | Works for a clubless player (`myPlayer` handles "No club") |
| Public player page / channel, clips, follows, fans | `/players/[id]` | Respects hidden and under-18 rules |
| Video analysis chain, player data page, moments, questions, export, erase | `/player/data`, `analysis_*` | Real worker pipeline (needs a GPU worker); the club uploads, see gaps |
| Club to player approach: trial, contract offer, enquiry; accept / decline / withdraw; notifications; audit | `player_approaches`, `actions/approaches.ts` | Real, but only a registered **club** can start one |
| Club to club transfer negotiation with player and guardian consent | `transfer_offers`, `/transfers/*` | Real; stays as the formal transfer layer |
| Agencies, representation, scouting reports, shortlists | `agencies`, `representations`, `scout_reports` | Real |
| Identity: keyed ID hash, duplicate search by ID | `players.id_hash`, `/transfers/find` | Real |
| Reports of clubs, players, matches, comments; audit log; notifications | `reports`, `audit_log`, `notify.ts` | Real, thin: reports have no moderation queue for recruitment, no blocking |
| Clubs: sites, news, events, tickets, competitions, registrations | many | Must not regress |
| Club "needs" board | `club_needs`, `/demand` | Anonymous demand for goods and services, **not** player vacancies |

## What exists only in part

| Gap | Today | Needed |
|---|---|---|
| Player sign-up | "I play" door goes to fan sign-up, then the player must be **claimed** from a club invite or an agency | Self-registration with no invite, no club |
| Independent teams | Everything hangs off `clubs` (needs an owner, appears as a club) | A team kind that can exist alone and link to a club |
| Recruitment from the player side | Players can only wait for an approach | Browse vacancies, apply, track |
| Availability | `open_to_offers` boolean, club-wide meaning | Status, visibility level, per-player |
| Under-18 independent players | Consent flag set by a club | Guardian confirmation by link, contact restrictions |
| Footage upload by a player | Upload needs a club coach seat | Player upload to their own analysis |
| Connections / invitations | Follows only; claim links | Player invites, captain invites, recommendations |

## What does not exist

Self-registration and onboarding fields (nationality, alternate positions, foot, height, level, previous teams, achievements, aspirations, contact preferences); player ID code and share URL; football CV export; vacancies and applications; trials directory with verification; recruiter directory with privacy; blocking; moderation queue for recruitment; campaign landing page; Meta Pixel / Conversions API; registration, profile-completion and application tracking; development workspace beyond the existing growth page.

## Decisions taken to avoid duplicate records and a second architecture

1. **One record per kind of thing.** A person is one `players` row. An independent team is a `clubs` row with a `kind` (club, academy, community, amateur, university, independent) and an optional `parent_club_id`, so a team can live alone and link to an organisation later. No second "teams" table.
2. **Player movement is built on `player_approaches`** (club to player) plus new `team_vacancies`, `vacancy_applications`, and one unified status vocabulary, not a parallel system. Club-to-club transfers stay on `transfer_offers`.
3. **Privacy is enforced in queries**, one shared predicate for "who may see this player", used by search, public pages and recruiter views.
4. **Nothing simulated.** Analysis results exist only when the worker produced them. Where figure identification needs a human, the player is told.

## Phases and honest status

See the ledger at the bottom of this file, updated as each phase lands.

## Ledger
| Phase | State |
|---|---|
| 1 Audit | Done (this file) |
| 2 Independent registration and dashboard | **Done** for registration, profile edit, guardian confirmation, player ID, profile completion. Tested in a real browser at 390 px (adult with no club, under-18 with guardian). The studio navigation is only partly reshaped: the Career items (Player Movement, Find a Team, Opportunities, My Applications, Connections) arrive with their phases |
| 3 Player Movement Centre | **Done** (first version, browser-tested at 390 px, 29 checks). Availability with public / verified-only / private visibility (minors never public); Find a Team with search and filters; apply or show interest; My Applications with a message thread; the status ladder (interest, applied, seen, shortlisted, trial invited, trial confirmed, discussion, agreed, registered) where a team cannot skip stages and only the player can complete registration; payment and guaranteed-contract wording refused; unverified teams cannot recruit or accept under-18s. **Incomplete:** applications do not yet carry attached clips; players already at a club must use the formal transfer process, so `registered` is refused for them; the existing club-to-player approaches (`player_approaches`) are still a separate inbox and are not folded into this ladder yet; there is no admin screen yet to verify a team (Phase 6) |
| 4 Team recruitment and opportunities | **Done** (browser-tested at 390 px, 10 checks). `/join/team`: a community, amateur, university, academy or independent team registers free under a signed-in account, optionally linked to a parent club; starts unverified. Publish and pipeline at `/dashboard/recruitment`. Public directory `/opportunities` and detail pages need no login and only show open, adult-only opportunities. Team representatives reuse the existing staff roles (team manager, secretary, coach have squad access). **Incomplete:** a team owner cannot yet invite a representative from this screen (use Staff); verification is Phase 6 |
| 5 Portfolio and intelligence | **Partly done** (browser-tested at 390 px, 15 checks). Shareable portfolio `/p/GSN-XXXXXX` and a printable football CV (print or save as PDF), with player-written facts kept apart from facts recorded by clubs, and hidden or unconfirmed-minor players returning 404; a minor's page is minimal (no town, team or availability). Invite link (`/join/player?ref=`) with a count of players who joined. Player connections (request and accept; under-18s can only connect with under-18s or teammates). **Not done:** (1) player-side footage upload and analysis: analysis jobs belong to a club, so a player with no club cannot upload; doing it properly needs a player-owned job type and a human step to confirm which figure on the pitch is them, and I have not built it rather than fake it; (2) analysis ratings on the portfolio; (3) captain invites and recommendations; (4) a development workspace beyond the existing coach-side Player development |
| 6 Safeguarding, verification, notifications | not started |
| 7 Mobile, acquisition tracking, testing | not started |
