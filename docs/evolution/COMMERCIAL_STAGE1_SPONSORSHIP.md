# Commercial stage 1: sponsorship discovery and applications

This is priority 1 of [the commercial integration plan](COMMERCIAL_INTEGRATION_PLAN.md). It extends the existing sponsorship system and adds no second one.

## What was built

| Feature | Where | Built on |
|---|---|---|
| **Sponsorship packages**: what a club or adult player sells (placements, price or "on request", period, slots) | `/offers/packages` (club studio and player workspace, under "Partners" or "Money") | New `sponsorship_packages` table, owned by an existing club or player |
| **Brand interests**: budget range, countries, wanted placements, goals, and a "take applications" switch | `/brand/[slug]/settings`, panel "What you look for" | New nullable columns on `brands` |
| **Find sponsors**: brands taking applications, with plain reasons each may fit | `/offers/brands` | `brands` + `brandFit()` in `src/lib/sponsor.ts` |
| **Applications**: a club or player applies to a brand, optionally from a package (pre-filled) | `/offers/brands/[id]` | The **same `sponsorship_offers` row**, with `origin = 'recipient'` and an optional `package_id` |
| **Brand side** | "Applications" tab and nav badge on `/brand/[slug]/offers`. The packages list on "New offer" pre-fills the form. Package counts show in "Find clubs" | Existing pages |
| **Who answers** | Application: the brand accepts or declines, the applicant may withdraw. Offer: unchanged. Once live, the rules are identical | `canMoveOffer(from, to, side, origin)` |
| **Deliverables**: either side lists what the deal delivers; the club or player adds proof (link or note); the brand confirms or sends it back | Deal page (`/offers/[id]`, `/brand/[slug]/offers/[id]`) | New `offer_deliverables` table |
| **Fee disclosure** | "GSN fee" panel on every deal | New `fee_rules` table |

## Commission

`fee_rules` holds the rates, in basis points; the newest rule in force wins. The seeded defaults:

| Kind | Rate |
|---|---|
| Sponsorship | 10% |
| Equipment | 7.5% |
| Services | 7.5% |
| Tickets | 5% |
| Advertising | 15% |

Rules for the fee:
- It is computed with integers only (`feeMinor`, rounded half up, tested).
- Each deal shows the rate and what the fee would be on that deal. It also says plainly that **no fee is charged**, because sponsorship payments do not go through GSN yet.
- A fee will apply only to a payment GSN has taken and its provider has confirmed. GSN does not hold money for either side; there is no escrow.
- There is no admin screen to change the rates yet. That comes with stage 5 (reporting and monetisation).

## Migration `0030_sponsorship_discovery` (additive)

- **New tables:**
  - `sponsorship_packages` (exactly one of club or player, price > 0 or null, slots 1–50);
  - `offer_deliverables`;
  - `fee_rules` (seeded).
- **New columns on `brands`:**
  - `budget_min_minor`, `budget_max_minor`, `budget_currency` (all nullable);
  - `target_countries`, `wanted_placements`, `objectives` (all default to an empty list);
  - `open_to_applications` (default true).
- **New columns on `sponsorship_offers`:**
  - `origin`: default `'brand'`, so every existing offer keeps its meaning;
  - `package_id`: nullable, set to null if the package is deleted.

Nothing was dropped or rewritten.

## Safeguards kept

- **Under-18 players:** they cannot be offered sponsorship, cannot have packages, and cannot apply. The existing `offerTarget()` / `sponsorCanSeePlayer()` check gates all three.
- **Player placements:** a player cannot sell or apply with club-only placements (shirt, sleeve, training kit, boards).
- **Duplicates and limits:** one application waiting per brand per club or player, and at most 20 applications per user a day.
- **Notification badges:** "waiting for you" counts only offers that wait for *you*. Your own applications show as "waiting for the brand".

## Checks

- Unit tests (`tests/sponsor.test.ts`) cover:
  - the application status rules;
  - integer fee rounding and refusing fractional input;
  - package and interest validation;
  - country parsing;
  - the proof rule;
  - the fit reasons.
- The E2E journey runs the full workflow in a real browser:
  1. The brand sets interests.
  2. The club publishes a package.
  3. Find sponsors shows the brand with "inside their budget".
  4. The application is pre-filled from the package and sent; the fee is disclosed.
  5. The brand accepts from its Applications tab.
  6. The brand adds a deliverable, the club adds proof, and the brand confirms.
- 375 px screenshots of Find sponsors and Packages are checked for sideways scrolling.

## Not built yet (later stages)

- Matching beyond these reasons: no scores, no measurement of acceptance (stage 4).
- Payment of sponsorships through GSN, instalments, charging the fee, the admin rate screen and sponsor reports from view counts (stage 5).
- Competition and tournament sponsorship (stage 3).
- Renewals.
