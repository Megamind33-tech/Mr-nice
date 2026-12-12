# Commercial stage 3: tournament and competition sponsorship

Step 3 of `COMMERCIAL_INTEGRATION_PLAN.md`. Brands can now sponsor:
- a **club-run tournament** (`tournaments`);
- one **edition of an association competition** (`competition_seasons`, for example "Lusaka League 2027").

This uses the same offers, applications, messages, deliverables and packages that clubs and players already use. There is no second sponsorship system.

## Who does what

| Person | Can now |
|---|---|
| Organising club (owner, admin or finance staff) | Publish sponsorship packages for its tournament (link on the tournament page). Receive offers in the existing **Sponsorship offers** inbox. Apply to brands as the tournament. Accept, decline or message. Run deliverables. |
| Association admin, secretary or competitions officer | The same for every edition of the association's competitions. A new **Sponsorship** section in the association console links to offers, packages and Find sponsors. |
| Brand | **Tournaments and competitions** page in the brand workspace (open or running only, organiser not suspended), with each one's package count. Send an offer, starting from a package if wanted. A **Send offer** button on any tournament or competition page. |
| Anyone | A **Sponsors** block on the tournament and competition pages. It shows brands whose deal is accepted and running today, and the packages on sale. |

## Rules

- **Placements.** A tournament or competition sells:
  - naming rights;
  - ground boards;
  - social posts;
  - in-video ads;
  - other.
  
  Shirts, sleeves and training kit belong to the teams. Ambassador deals belong to people. Naming rights are new, and only events can sell them. The rule is in `placementsFor()` and `placementsFit()` in `src/lib/sponsor.ts`. The server enforces it in `sendOffer`, `applyToBrand` and `savePackage`, and each form shows only the allowed choices.
- **Sponsors list.** The public list is read from the deals, not copied into a logo table. A cancelled, declined or ended deal leaves the page on its own, with nothing to edit by hand.
- **Money.** None moves through GSN. The sponsor pays the organiser directly, and the brand's offer page still says so. The 10% sponsorship rate in `fee_rules` applies only to a provider-confirmed payment, and there is none yet.

## Data (migration `0033_event_sponsorship`)

- `sponsorship_offers` and `sponsorship_packages` each gain nullable `tournament_id` and `competition_season_id` columns (cascade on delete), with indexes.
- The old "club or player" check on each table is replaced by `num_nonnulls(club_id, player_id, tournament_id, competition_season_id) = 1`. Every existing row has exactly one of the first two set, so every existing row still passes. No data is changed or deleted.

## Code

- **`brand-data.ts`:**
  - `TARGET_COL`, `targetValues` and `targetOf` map each target kind to its column. This replaces the `kind === "club" ? … : …` branches.
  - `offerTarget()` resolves tournaments and editions.
  - `sponsorableEvents()` lists what brands can sponsor.
  - `recipientScope()` adds `tournamentIds` and `competitionSeasonIds`.
  - `inScope()` decides which side of an offer the signed-in user is on.
  - Offer queries carry `eventName` and `eventOrganiser`.
- **`sponsorship-data.ts`:** `sponsorableFor`, `packagesOf`, `fitProfile` and `recipientsOf` cover the new targets. `eventSponsors()` feeds the public block.
- **UI:**
  - `components/gsn/event-sponsors.tsx` (new).
  - `brand/[slug]/events` (new).
  - The offer list and detail screens name the tournament or competition.
- **Bug fix:** the tournament page now renders per request (`await connection()`). Before, it logged a prerender error once it read today's date for the sponsor block.

## Tests

| Check | Result |
|---|---|
| `npm test` | 102 pass, 0 fail (new event placement test) |
| `tests/e2e/events.mjs` (real server and database) | 6/6 pass, server log errors 0 |
| `tests/e2e/journeys.mjs` regression, with the new competition step | All pass, server log errors 0 |
| `tests/e2e/supply.mjs`, `tests/e2e/payments.mjs` | All pass |
| tsc, eslint, `next build` | Clean |

The E2E journey covers:
1. A club creates a tournament and publishes a naming-rights package. No shirt option is offered.
2. A brand finds it with "1 sponsorship package" and sends an offer prefilled from the package.
3. The organiser sees it named after the tournament and accepts.
4. A signed-out fan sees the brand in Sponsors.
5. The brand gets a direct "Send offer" link.
6. 375 px pages have no overflow.

**Competition editions** are covered by a new step in the regression journey (`tests/e2e/journeys.mjs`):
1. A brand finds the association's league. No shirt option is offered.
2. The brand sends an offer for naming rights.
3. The association accepts.
4. A signed-out visitor sees the brand on the competition page.

The regression journey passes in full with 0 server errors. That run caught one problem, now fixed: the brand overview overflowed a 375 px phone when an offer had a long competition name. The deals table now truncates names and shows a trophy icon for events.

The supplier journey (`tests/e2e/supply.mjs`) had a check that sometimes read the listing page before it finished loading. It now waits for the discount text, and passed 3 runs out of 3.

## Not done in this step

- **Per-sponsor reports** (views on fixtures and videos during the deal): step 5.
- **Sponsor logos on match videos:** step 6, which needs measured impressions.
- **Matching scores:** step 4.
