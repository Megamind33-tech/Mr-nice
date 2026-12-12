# GSN dashboard redesign

Working record for the dashboard transformation brief (12 Dec 2026). Each phase is verified before the next starts.

| Phase | Scope | State |
|---|---|---|
| 1 | Audit of dashboards, routes, data and gaps | Done (this document) |
| 2 | Design system: tokens, type, components, responsive rules | Done: section 2, `src/components/gsn/*` |
| 3 | Club dashboard | Done: identity hero, matchday desk, record from official results, money ledger, needs-you, opportunity centre |
| 4 | League and association dashboard | Done: identity header, season desk with coming fixtures, member and registration figures, competition cards with live table tops and form, latest official results, needs-you (incl. games without an official), discipline log from officials' cards |
| 5 | Sponsor dashboard | Done |
| 6 | Player and fan dashboards | Done |
| 7 | GSN admin dashboard | Done |
| 8 | Quality assurance across all | Runs after every phase (journeys, checks), full pass at the end |

## 1. Audit

### 1.1 One shell, six workspaces

Every signed-in area uses the same frame (`components/workspace/frame.tsx`, `shell.tsx`): a dark sidebar with an account switcher, grouped navigation with badges, a top bar with notifications, and a mobile drawer. Each workspace supplies its own navigation. This is sound and is kept: the redesign improves the pages inside it and the frame's details, not the navigation architecture.

| Workspace | Who | Routes | Navigation source |
|---|---|---|---|
| Club studio | Club owner and staff | `/dashboard`, `/dashboard/*` (squad, development, results, competitions, videos, kit, earnings, staff, transfers, enquiries, agents, scouting), `/dashboard/site/*` (live, news, orders, shop, tickets, giving, sponsors, branding, domain, newsletter), `/offers`, `/billing` | `club-shell.tsx` |
| Association console | Organisation members by role | `/org/[slug]`, approvals, seasons, competitions, results, officials, clubs, players, production, members | `org-shell.tsx` (permission-aware) |
| Sponsor workspace | Brand members | `/brand/[slug]`, clubs, players, shortlist, offers, settings | brand layout |
| Agency workspace | Agents and scouts | `/agency/[slug]`, players, shortlist, reports, clients, deals, settings | agency layout (kind-aware) |
| Player channel | Players with an account | `/player`, channel, growth, clips, fans, merch, earnings, transfers, agents | `player-shell.tsx` |
| Fan home | Any signed-in user | `/me`, following, liked, orders, listings | `fan-shell.tsx` |
| Platform admin | Admin emails | `/admin`, agencies, billing, printers | none (plain page, no shell) |
| Match official | Appointed officials | `/officiate`, `/officiate/[id]` | public header |

### 1.2 What each opening screen shows today, and what data exists

Only metrics with a real source may appear. "Source" names the existing query.

**Club** (`/dashboard`): next match desk (fixtures, live streams), form, a quiet stat row, needs-you inbox, latest results, recent orders, grow-the-club links.

| Brief asks for | Real source | Verdict |
|---|---|---|
| Logo, cover photo, name, location | `clubs.logoKey`, `heroKey`, `city`, `country` | Available |
| Competition | accepted `competition_entries` for the club's teams | Available |
| Verification status | none for clubs (only `domainVerified` for custom domains) | Not built: show nothing, list as gap |
| Followers, squad, video and clip views | `studioCounts` | Available |
| Match statistics | `matches` (official and legacy club-posted) | Available: played, won, drawn, lost from official results |
| Ticket, merchandise, donation revenue | `clubEarnings().byKind` (paid and fulfilled orders) | Available, per currency, integer minor units |
| Sponsorship value | `clubEarnings().sponsor` (accepted and completed offers) | Available |
| Next match with badges, venue, actions | `getClubOpenFixtures`, live list | Available |
| Opportunity centre | see 1.3 | Partly |

**Association** (`/org/[slug]`): season desk with progress and upcoming fixtures, decisions waiting, stat row, competitions with progress bars, needs-you. Data: `currentSeason`, `seasonStats`, `seasonEditions`, `upcomingFixtures`, `consoleCounts`. Disciplinary administration: **not built** (no cards or suspensions model beyond the new `fixture_events` cards).

**Sponsor** (`/brand/[slug]`): pipeline (awaiting, live, completed, declined), committed value, recent offers, clubs and players ranked by followers. Data: `brandStats`, `brandOffers`, `discoverClubs`, `discoverPlayers`. Campaign deliverables, sponsorship performance and payments: **not built**. Opportunity listings with "packages" created by clubs: **not built** (brands browse clubs and players and make offers; clubs do not publish packages).

**Player** (`/player`): channel stats, clips, growth. Data exists for appearances, goals and assists (`match_players`), growth tests, followers (`player_follows`), transfers, agents. Trial invitations: **not built**.

**Fan** (`/me`): followed clubs, live matches, orders, liked videos. Standings for followed clubs' competitions: data exists (`getEditionDetail`), not shown on `/me`.

**Admin** (`/admin`): report queue and a plan switch, no shell, no overview. Counts of clubs, players, organisations, brands, competitions and orders all exist in tables. Platform revenue: **no real payments are connected**, so it must not be shown as revenue.

### 1.3 Club opportunity centre: what is real

| Opportunity in the brief | What GSN has | How it is shown |
|---|---|---|
| Sponsorship | Brands send offers; `/offers` | Live: count of open offers, link |
| Kit and equipment suppliers | Kit studio and printers (`/dashboard/kit`), market gear and kit-printing listings | Live: listing counts |
| Affordable accommodation | Nothing | Shown as "not on GSN yet", no fake listings |
| Food and catering | Nothing | Same |
| Transport | Market "Team travel" service listings | Live: count |
| Player recruitment | Transfer market (`/transfers`) | Live: players listed |
| Coaches and technical staff | Market coaching, goalkeeper coaching, fitness, physio, analysis listings | Live: count |
| Training facilities | Nothing | "Not on GSN yet" |
| Tournaments | Open tournaments, competitions with registration open (`/events`) | Live: count |
| Funding and donations | Club donations page (`/dashboard/site/giving`) | Live: link and donations received |

### 1.4 Design inconsistencies found

- Two visual dialects: public pages use the old `mk-h` heavy type with square boxes and uppercase eyebrows; workspaces use rounded panels. The scoreboard work started a third, shared language.
- Every workspace opened with four identical stat cards (fixed for club, association, sponsor and agency in the last pass).
- Admin has no shell and no overview.
- The club results badge still counts results waiting for opponent confirmation, a flow retired when scores moved to officials.
- No real photography exists in the product; clubs can upload a cover (`heroKey`) and players a photo, but dashboards never show them.

### 1.5 Photography

The brief asks for high-quality sports photography. Dashboards will show the club's and player's own uploaded images (cover, logo, photo). Where none is uploaded they show the club colour and crest, never a stock photo standing in for a real club or player. Licensed generic photography for marketing pages and empty states needs a decision on source and licence before it is added.

## 2. Design system

Tokens live in `src/app/globals.css` (`--gsn-*`), components in `src/components/gsn/`.

| Token | Value | Use |
|---|---|---|
| Lime | `#c9f53b` | Primary action, live and next-up only. Never body text on white |
| Ink | `#14160f` | Text, sidebar, primary dark surfaces |
| Paper | `#f4f5ef` | Page background (warm white) |
| Surface | `#ffffff` | Panels |
| Line | `rgba(20,22,15,.10)` | Borders, rules |
| Muted text | `rgba(20,22,15,.60)` | Secondary text (meets 4.5:1 on paper) |
| Status | green `#1f7a3a`, amber `#a15c00`, red `#b42318`, blue `#1d4ed8` | Paired with a word or icon, never colour alone |

Type: Barlow Condensed (`--font-display`) for scores, numbers and section titles; Inter for everything else. Sentence case everywhere; no uppercase eyebrows in new work.

Components and how they differ by job:

| Component | Job | Form |
|---|---|---|
| `IdentityHero` | Who this workspace is | Cover image or club colour field, crest, name, place, links |
| `ScoreStrip`, `Crest`, `FormGuide` | Matches | Broadcast scoreboard lines |
| `Desk`, `Pipeline`, `Progress`, `StatRow` | What matters now; counters | Large single focus; stage numbers; quiet row |
| `MoneyLedger` | Money | Figures by stream per currency, right-aligned tabular, with a 6-month bar chart |
| `OpportunityGrid` | Opportunities | Tiles with live counts, or a clear "not on GSN yet" state |
| `NeedsYou` | Actions waiting | Numbered list linking to the place to act |

Responsive rules: one column under 768 px with the hero compressed to crest and name; tables scroll inside their panel, never the page; touch targets at least 44 px; no horizontal page overflow at 375 px (checked by screenshot in the journeys).

## 3. Club dashboard (phase 3)

See the delivery notes in the PR and screenshots `club-desk*.png` from the journey run.

## Photography (12 Dec 2026)

Product decision: use Unsplash photos as backdrops. Files are in `public/img/scene/`, and `src/lib/scenes.ts` lists them with their credits. The rules:

- **Uploads come first.** A club's cover (`heroKey`), a player's photo or a sponsor's logo always replaces a stock photo. `coverOf(key, seed)` encodes this, and `tests/scenes.test.ts` tests it.
- **Stock photos are atmosphere only.** They are never captioned or presented as a particular club, player or match. Each page still shows the club's own crest and colour.
- **The same club always gets the same photo.** `sceneFor(seed)` hashes the club id, so a club's backdrop doesn't change between visits.

Photo credits:

| Photographer | Unsplash id |
|---|---|
| proudlyswazi | ANTn7SL3XNA |
| Alfonso Scarpa | 6QtDgNC3J74, SC8ep12wbcI |
| Huang Lin | eFM8hvTWfE8 |
| Emerson Vieira | V6kZMhjWveo |
| Jakob Rosen | pxEutquCoI0 |

## Realtime content: the path as uploads grow

**Now**
- Live matches, the match console and the competition pages refresh themselves on a timer (`AutoRefresh`, every 15–30 seconds).
- The fan home does the same while one of their clubs is on air.
- Everything else renders fresh data on each request.

**Next, when uploads and live traffic justify it:**
1. **Push events instead of polling.** A server-sent-events endpoint per stream: fixture score and clock, the match log, new clips from followed clubs, notifications. A Postgres `LISTEN/NOTIFY` trigger on `fixture_events`, `fixtures`, `clips` and `notifications` feeds it. `AutoRefresh` stays as the fallback.
2. **Media pipeline.** Uploads go to object storage with a CDN. Image variants (thumb, card, hero) are generated on upload, so dashboards use the right size.
3. **Live feeds.** Fan home and sponsor discovery subscribe to "new from who you follow" and "new clubs and players" events and add items without a reload.
4. **Fan-out at scale.** Once one server process can't hold every open connection, move the stream onto a pub/sub service (Redis or a hosted equivalent).

None of steps 1–4 is built yet. Today's content is fresh on each request and refreshes on a timer only where it is live.

## Phase 7: GSN admin (12 Dec 2026)

**Access:** the admin workspace is still limited to the emails in `ADMIN_EMAILS`. Everyone else sees "Not available". Admins also get "GSN admin" in their workspace switcher.

**Menu:** Overview, Reports, Agencies, Print shops and Billing. The reports queue moved from `/admin` to `/admin/reports` with its actions unchanged. The manual "Club plans" form moved onto the overview.

**Overview, top to bottom:**
1. A hero that says how many items are waiting.
2. Figure tiles: accounts (with the last 7 days), clubs (with the suspended count), players (with association, sponsor and agency counts), and live now (with official games played).
3. New accounts per week over the last 12 weeks.
4. Needs you: open reports, agencies to verify, and paused print shops.
5. Money that moved, per currency: paid club orders and successful plan payments.
6. The newest clubs and associations.

**Not built:**
- Moderation history and an audit-log viewer.
- Per-user account actions (suspending a user, resetting sign-in).
- Platform revenue reporting beyond recorded payments.
