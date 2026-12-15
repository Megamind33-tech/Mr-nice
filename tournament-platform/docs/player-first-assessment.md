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
| 5 Portfolio and intelligence | **Mostly done.** Portfolio `/p/GSN-XXXXXX`, printable football CV, invite link, connections (browser-tested, 15 checks). **Player footage upload and analysis** (`/player/footage`): a player with no club sends their own video; analysis jobs can now belong to a player instead of a club (migration 0084). The system follows the figures, then the player must say which side is theirs and which figure is them (the human confirmation) before any number is made; a player can only link themselves. Results are private (training-type, shown on My game data, never public, never on the portfolio), limited to 4 videos a month and one waiting at a time (`ANALYSIS_PLAYER_MONTHLY_VIDEOS`), under-18s need guardian confirmation, and the player can erase their footage with its video files. Browser-tested at 390 px: rights tick, limits, ownership (other players get 404), guardian block, identification and the numbers path (with a seeded finished analysis, because this environment has no GPU worker; a real worker run is still needed). The five-minute rule is kept: a figure seen for under five minutes gets no rating. **Not done:** analysis ratings on the portfolio, captain invites and recommendations, a development workspace beyond the coach-side one |
| 6 Safeguarding, verification, notifications | **Done for the recruitment flow** (browser-tested, 20 checks incl. admin; the last check, "applying again after a team block", was a placeholder, so 19 real ones). Team verification: a team asks with evidence, an admin approves or declines at `/admin/teams`, verification can be removed; verified teams show a label, can recruit under-18s and see "verified teams only" players. Reporting: opportunities can be reported from the player page; three open reports take one down automatically and it lands in the existing admin reports queue (remove or restore). Blocking both ways (player blocks team, team blocks player): hides the team's opportunities for that player, stops applications and messages, and hides that player from the team's search. Player finder with backend privacy: `/find-players` (public: adults who chose "anyone") and `/dashboard/recruitment/players` (adds "verified only" players for verified teams); never minors, never hidden players, no contact details or birth date. Audit log: every recruitment, verification, block and moderation action is recorded and listed at `/admin/audit`. Under-18 rules: minors only apply to verified teams, only after guardian confirmation, never public, connect only with under-18s or teammates. Notifications: in-app notices for applications, status changes, messages, connection requests, verification decisions. **Not done:** a consent-records screen (consents are stored: guardian confirmation, data-terms time, rights ticks, but there is no single page listing them); email or SMS notification settings for these events (in-app only, plus the existing notification emails opt-out); a guardian copy of messages to a minor; automatic scanning of uploaded files |
| 7 Mobile, acquisition tracking, testing | done: /still-looking landing (no invented testimonials), consent banner, UTM attribution only after consent, Meta pixel only after consent, optional Conversions API (needs META_PIXEL_ID / META_CAPI_TOKEN; untested against Meta without credentials), /admin/acquisition funnel. 14 browser checks at 390 px. Not done: real Meta delivery, consent-records page |
