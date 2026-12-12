# GSN: Global Sports Network

Free club websites, a video-backed player market and tournaments for any football club.
Built with Next.js 16 (Cache Components), Tailwind, shadcn/ui, Drizzle ORM and Postgres.

## What works today
- Landing page (`/`)
- Club registration and sign-in (`/register`, `/login`): email and password, scrypt hashing, hashed server-side sessions
- Automatic free club website for every club (`/clubs/[slug]`) with a "Powered by" badge
- Club dashboard (`/dashboard`): edit the website, add and remove players
- Club directory (`/clubs`)
- Post match results with scorers, upload video evidence (MP4, MOV, WebM up to 300 MB, content-checked, seekable playback), opponent confirmation or dispute (`/matches/[id]`)
- Under-18 footage is visible only to the posting club unless guardian consent is confirmed
- Safeguarding rule enforced in code: players under 18 are hidden from every public page until a guardian has consented

## Not built yet
Email verification at sign-up, a real payment provider (only the test provider exists; see `docs/payments.md`), push notifications, QR ticket check-in. The full status of every feature is in `../docs/evolution/FEATURE_PRESERVATION_MATRIX.md`.

## Regression journeys
`tests/e2e/journeys.mjs` drives a browser through the main journeys (clubs, transfers, growth, marketplace, organiser fixtures and results, live links, events, sponsorship). Run it against a started app on a throwaway database:
```bash
npm run build && npx next start -p 3311
BASE_URL=http://localhost:3311 node tests/e2e/journeys.mjs
```

## Run it
```bash
npm install
# Option A: embedded database, nothing to set up
npm run dev
# Option B: real Postgres (recommended, matches production)
cp .env.example .env.local   # set DATABASE_URL
npm run dev
```
Migrations in `./drizzle` are applied automatically on first database use. After changing `src/db/schema.ts`, run `npx drizzle-kit generate`.

The brand name lives in `src/lib/brand.ts`.

## Player market and club website designs

- `/players` ranks registered players from posted results with video evidence (3 points per goal, 2 per assist; opponent-confirmed results count in full, unconfirmed at half, disputed not at all). Under-18s appear only with guardian consent. Clubs can mark a player "open to offers"; other signed-in clubs can send one enquiry per player per week, which lands in the owner's dashboard inbox.
- Each club gets a full website engine with three skins (Stadium, Broadcast, Editorial): home, news, team (men, women, academy), tickets, shop, donations, contact and sponsors. Clubs manage everything in `/dashboard/site` and upload crest, hero and product photos.
- Shop, tickets and donations take **requests**: the buyer gets an order reference and the club's payment instructions (for example a mobile money number); the club marks it paid. Ticket capacity is enforced. **Online card or mobile-money payment is not connected yet** and needs a payment provider account.
- Not built: email notifications for orders, refunds, newsletter, custom domains, moderation.

## Live matches, safety and email

- `/live` lists matches live now, coming up and finished. Clubs schedule a match in `/dashboard/site?tab=live`, paste their YouTube and/or Facebook live links (only those hosts are embedded), then run the score and timeline. The public page auto-refreshes. **Streaming from this site is not built**: clubs create the live on YouTube/Facebook (using a multistream tool to feed both) and this page shows both streams with the score. Built-in broadcasting needs a streaming provider account.
- Players have photos (uploaded from the dashboard) and the landing page shows real top players once results with video exist.
- Safety: sign-in, sign-up, password-reset and report spam limits; public "Report" on players and club sites; admin queue at `/admin` for emails listed in `ADMIN_EMAILS` (hide a player, suspend a club); disputed results can be sent back for confirmation after the clubs agree the score.
- Email: password reset and order emails are recorded in the `emails` table and sent through Resend only when `RESEND_API_KEY` and `EMAIL_FROM` are set (plus `APP_URL`); otherwise they stay "queued". Email verification at sign-up is not built.

## Tournaments, ratings, moderation, newsletter, domains, storage

- **Tournaments** (`/tournaments`): any club organises a knockout cup or a league, other clubs enter, the organiser starts it and fixtures are drawn automatically (seeded by club rating; byes handled; league by round robin). The organiser records results; knockout winners advance (draws need a penalty winner); the league table and champions are calculated. Entry fees are tracked (organiser marks paid) but **no online payment**.
- **Club ratings**: Elo (start 1000, K 32, larger wins move it more) from opponent-confirmed results between registered clubs and finished tournament matches. Shown on the Clubs page and each club's About page. Player ratings are not built.
- **Footage moderation**: "Report this footage" on match pages. Three open reports hide the footage from the public automatically; admins (`/admin`) restore or remove it. Hidden footage earns no ranking points. The posting club still sees it.
- **Newsletter**: fans subscribe in the club site footer; clubs send from the dashboard (3 per day, unsubscribe link included). Messages are recorded and only delivered once an email provider is configured.
- **Custom domains** (premium): `club.<ROOT_DOMAIN>` works for every club; a premium club connects its own domain and verifies it with a DNS TXT record. A proxy routes the host to the club site. TLS certificates and DNS for the platform and customer domains must be provided by your hosting setup (for example a platform that issues certificates on demand). Premium is granted by an admin until payments exist.
- **Cloud storage**: set `S3_BUCKET` (and the other `S3_*` variables) to store images and videos in any S3-compatible bucket; otherwise local disk is used. Tested against an S3 mock, not yet against a live Cloudflare R2 bucket.

## Video library and match library

- `/videos`: YouTube-style grid of all public match videos (poster, length, views, club), search, competition chips, Latest / Most watched, "Show more".
- `/watch/[id]`: player with range seeking, title, club row (channel and website links), share, view count, score and details, player contributions, report button, and an "Up next" sidebar (same match, same club, then latest).
- `/channel/[slug]`: a club's channel with Videos and Matches tabs.
- `/matches`: the match library, every posted result grouped by month with filters (with video, confirmed only, competition) and search.
- Posters and video length are captured in the browser when a club uploads (no server video tools needed); clubs can add a title and description. Views count once per visitor per video per 30 minutes after play starts.
- Footage taken down by an admin, from a suspended club, or involving under-18s without guardian consent never appears in the library and gets no public poster.
- Engagement: likes, subscriptions (`/subscriptions` feed of followed channels), comments (500 characters, 10 per hour per account, author or video owner or admin can delete, three reports auto-hide a comment, admin queue can hide/restore) and chapters (the club adds `m:ss` moments; viewers jump to them, and `?t=seconds` links start mid-video). Commenting, liking and subscribing need a signed-in club account.
- Server-side processing (optional, needs `ffmpeg` and `ffprobe` on the server): after upload it reads length, makes a poster if the browser could not, creates 360p and 720p MP4 renditions below the source size, and a browser-friendly H.264 copy of uploads browsers cannot play (some MOV/HEVC files). Without ffmpeg the video is left as uploaded and only the browser-side poster/length capture applies. Processing runs in the web process after the response (`after()`), so use a long-running Node host, not a short-lived serverless function.
- Quality menu: Auto (picked once from the connection), each rendition, or Original. It does not switch bitrate while playing: renditions are separate MP4 files, not an adaptive HLS/DASH stream.
- Missing pages return a real 404: the proxy asks `/api/internal/exists` before rendering watch, channel, club, match, player, tournament and live pages (5 second cache).
- Notifications: a bell in the header with an unread count and a `/notifications` page. Followers are notified when a club they follow publishes a news story or a new public match video (announced once, after processing; footage with under-18s without guardian consent is never announced). Comment activity notifies the video owner (new comments) and the author of the comment replied to (replies). Followers also get an email unless they turned it off (toggle on the notifications page, or the one-click link in each email). Emails are recorded and stay "queued" until `RESEND_API_KEY`, `EMAIL_FROM` and `APP_URL` are set. Up to 2000 followers per post are notified.
- Threaded replies are one level deep: a reply to a reply attaches to the top-level comment. Comments can be liked, and sorted Newest or Top. Deleting a comment removes its replies and likes.
- Not built: push or mobile notifications, a digest or frequency setting, per-club mute (unsubscribe from the channel instead), replies deeper than one level, @mentions, a queue for sending the emails (they are sent one by one after the request, so a very large follower list on a slow mail provider will take a while).

## Governance model: sports, associations, leagues and seasons

Data model only so far (migration `0009_governance_model`); no pages or actions use it yet. Existing clubs, players, matches and tournaments are unchanged.

- **Sports** (`sports`): a rules profile per sport (periods, scoring, draws, knockout tiebreak, positions, squad size, default points). Seeded: football, futsal, netball, basketball, rugby union, volleyball. Profiles live in `src/lib/governance.ts` (`SPORT_PROFILES`).
- **Organizations** (`organizations`): federations, associations, regions and league operators, nested to any depth with `parent_id`. People get roles with `organization_members` (admin, secretary, registrar, competitions, referee coordinator, viewer); a role in a parent reaches its children.
- **Clubs and teams**: `club_staff` adds people to a club (admin, secretary, coach, team manager, media, finance), optionally for one team. `teams` are a club's sides per sport, gender and age group (`open` or `U13`, `U17`, ...).
- **Seasons** (`seasons`) belong to an organization and carry the age cutoff date. `club_affiliations` records a club's membership of an organization per season (pending → approved).
- **Competitions** (`competitions`) are the recurring league or cup (format, gender, age group, tier). `competition_seasons` is one edition in a season with its rules (points, tiebreakers, legs, squad size, promotion/relegation places), registration window and entry fee. `competition_entries` are the teams in it, with points deductions. `fixtures` are its games, linked to a posted match once played; only confirmed results count.
- **Player registrations** (`player_registrations`): a player registered with an organization for a season and team. The database allows only one approved registration per player, organization and season, which the transfer workflow will build on.
- Rules in code (`src/lib/governance.ts`): allowed status changes for every workflow, role permissions, cycle check for the hierarchy, age and team eligibility, league standings with tiebreakers (points, goal difference, goals for, head to head, wins), forfeits, deductions, promotion and relegation.
- Tests: `npm test` runs the rules tests and applies every migration to an in-memory Postgres to check the constraints.

### Organiser sign-up and Organiser HQ

- `/organisers/register`: associations, federations and league or tournament organisers sign up (name, short name, country, sport; email and password when signed out, otherwise the signed-in account is used). The person who registers becomes the organisation's admin. Linked from the Competitions menu ("For associations").
- `/org`: the organisations you belong to (goes straight to the only one).
- `/org/[slug]`: Organiser HQ. Lists and adds seasons (dates, age cutoff) and moves them through planning → registration → in play → finished → archived. Lists and adds competitions (sport, format, who plays, age group, division).
- `/org/[slug]/seasons/[id]`: adds competitions to the season (maximum teams, entry fee and currency; rules start from the sport's defaults) and moves each through draft → registration → fixtures out → in progress → finished, or cancelled.
- Access follows organisation roles, including roles held in a parent organisation; anyone else gets a 404. `/dashboard` sends an organiser account without a club to `/org`.

### Entries, registrations, fixtures, tables and members

- **Club side** (`/dashboard/competitions`): add teams (sport, men/women/mixed, age group), enter any competition open for registration (only eligible teams are offered), withdraw, and register squad players for a season with an organisation. A player too old for the team's age group on the season's cutoff date is refused.
- **Joining an organisation**: a club's first entry asks to join the organisation for that season. Organisers approve, reject or suspend clubs on the season page; an entry can be accepted only from an approved club and while places are left.
- **Player registrations**: organisers (admin or registrar) approve or reject; approval gives a registration number such as `LPFA-3F9A1C`. One approved registration per player, organisation and season.
- **Fixtures**: closing registration draws them from the accepted teams: a round robin repeated for the number of games against each team, or a seeded knockout bracket with byes. Groups then knockout is played as one league group for now. Reopening registration removes the fixtures while no result is recorded.
- **Results and tables** (`/competitions/[id]`, public): organisers (admin or competitions role) record results; cup winners move to the next round (a level cup game needs who went through), and the first result starts the competition. The league table follows the edition's rules, deductions, and promotion and relegation places.
- **Rules**: points for a win, draw and loss, games against each team (until fixtures are drawn), matchday squad size, promotion and relegation places, and the tiebreak order, per competition and season.
- **Members** (`/org/[slug]/members`): admins invite by email with a role (admin, secretary, registrar, competitions, referee coordinator, viewer). The link works for 14 days, once, and only for the invited email address (`/invite/[token]`). The last admin cannot be removed.
- Not built yet: officials and referee assignment, payment of entry fees online, groups stage with separate groups, notifications to clubs when they are approved.
