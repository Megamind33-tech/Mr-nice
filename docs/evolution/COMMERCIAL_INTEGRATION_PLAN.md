# GSN commercial integration: audit and plan

Status: **plan only. Nothing in this document is built yet.** It answers the "Existing platform enhancement and commercial integration" directive, steps 1 to 3: audit, integration design and priorities. Building starts only once this plan is agreed.

Ground rules:
- Every change extends a table, page or action that already exists.
- Every migration is additive: new nullable columns, new tables, wider check constraints. None of the planned migrations drop, rename or rewrite data. If a later step ever needs one that could break something, it is explained here first.
- Money stays in integer minor units with an ISO currency, and is never summed across currencies.
- A payment counts as paid only after the provider's own servers confirm it.

## 1. Audit: what exists, classified

How each capability is graded:
- **A:** working and production-ready.
- **B:** working, needs improvement.
- **C:** partly built.
- **D:** UI only, or not connected.
- **E:** missing.

| Capability | Where it lives | Grade | Notes |
|---|---|---|---|
| Brand (sponsor) accounts | `brands`, `/brands/register`, `/brand/[slug]/*` | A | Industry, country, logo, contact; shortlist; dashboard |
| Sponsorship offers, brand to club or player | `sponsorshipOffers`, `offerMessages`, `src/lib/sponsor.ts` (status rules, tested) | B | Brand-initiated only. A deal has one amount; there are no instalments, deliverables or renewal |
| Accepted deal puts the logo on the club site | `sponsors.brandId/offerId` | A | Logo follows the deal |
| Club sponsorship needs and packages ("what we sell") | none | E | Clubs cannot publish inventory or prices |
| Applications from a club or player to a brand | none | E | Only the brand can start a deal |
| Brand interests (budget, sports, regions, objectives) | `brands.industry/country` only | C | No budget, sport, audience or objective fields |
| Deliverables, payment schedule, reports, renewals | `offers.status = completed` only | E | |
| Marketplace, services and gear | `marketListings`, `marketEnquiries`, `/market` | B | 10 service categories. Enquiries are a single email. No quotes |
| Accommodation, catering, transport, medical, facilities | Shown as "Not on GSN yet" in `opportunityCounts` | E | `travel` category exists. The rest are missing |
| Quotation requests (RFQ) | Kit orders only (`kitOrders`: draft → quoted → accepted) | C | The quote pattern works for printers only |
| Kit design studio and printer portal | `kitDesigns`, `kitPrinters`, `kitOrders*`, `/printer/[token]` | A | |
| Supplier accounts | Printers are token-only. Market sellers are plain users | C | No supplier profile, verification or discounts |
| Club discounts from suppliers | none | E | |
| Club opportunity centre | `opportunityCounts` on `/dashboard` | B | Counts only. Not matched to the club's needs |
| Tournaments (club-run) | `tournaments`, `/tournaments/*` | B | Entry fee is shown with off-platform payment instructions. No sponsors and no packages |
| Associations, seasons, competitions | `organizations`, `competitionSeasons`, `/org/*` | A | |
| Tournament and competition sponsorship | none | E | Offers target only a club or player |
| Club shop, tickets, donations | `orders` (product, ticket, donation), `ticketEvents`, `campaigns` | C | Status is changed by hand (`requested → paid`). No provider checkout |
| Subscriptions and billing | `billing*` tables, ledger, refunds, webhooks, `PaymentProvider` interface | B | The engine is sound. Only the test provider exists; PayPal and mobile money are not built |
| Commission / platform fees | none | E | The ledger can record fees. There are no rates and no fee records |
| Media analytics | `clips.views`, `clipViewDays`, video views, completion, followers | B | Real counts. Not reported per sponsor |
| Advertising | `video_ads` placement in offers | D | It can be agreed, but nothing serves or measures an ad |
| Matching / recommendations | Brand "Clubs to partner with" (by followers) | C | No relevance rules or explanation |
| Notifications | `notifyUser` (offer, market, kit, competition…) | A | New kinds are added to one union |
| Admin oversight | `/admin` (overview, reports, agencies, printers, billing) | A | No commercial view |
| Safety and reporting | `reports`, auto-hide, admin queue | A | Stays free (standing rule) |

## 2. Integration map: one economy, existing records

```
Brand ──(interests)──► Matching ◄──(needs / packages)── Club / Player / Competition
  │                        │
  │ offer  ◄── application ┘     (same sponsorshipOffers row, new `origin` column)
  ▼
sponsorshipOffers ─► offerMessages (negotiation, unchanged)
  │ accepted
  ├─► sponsors (logo on site, unchanged)
  ├─► offerDeliverables (new) ─► proof: clip / video / post ids ─► real view counts
  ├─► offerInstalments (new) ─► billingPayments via provider ─► billingLedger
  │                                                          └─► platform fee (new feeRules)
  └─► renewal = new offer row linked by `renewsOfferId`

Club workspace ─► clubNeeds (new: kits, sponsorship, accommodation, travel, youth…)
  ├─► kits → existing kit studio / printers (no new flow)
  ├─► services → marketListings (new categories) + quoteRequests (new) ─► supplier quotes
  └─► sponsorship → clubPackages (new) shown to brands

Tournament / competition ─► offers may target it (new nullable FK) ─► packages & reporting
Orders (shop, tickets) ─► provider checkout (when a real provider exists) ─► ticket fee rule
```

Rules for the map:
- **No duplicates.** Applications are offers started by the other side, not a second table. Suppliers are existing users and market sellers with an optional supplier profile. Printers stay as they are.
- **The reporting source is the existing view counts.** Nothing is estimated.

## 3. Proposed additive migrations

| Migration | Change | Risk |
|---|---|---|
| `sponsorship_offers` | Add `origin` (brand / recipient, default 'brand'), `competition_id` nullable, `renews_offer_id` nullable. Widen the target check to allow a competition | Low. Existing rows stay valid through the defaults |
| `brand_interests` | budget range (minor units and currency), sports, countries, objectives array | None (new table) |
| `club_packages` | club or player id, placements, price or "ask", currency, period, slots, active | None |
| `offer_deliverables` | offer id, placement, due date, status, proof link (clip, video or url), confirmed by | None |
| `offer_instalments` | offer id, amount minor, due date, status, billing payment id | None |
| `club_needs` | club id, kind, detail, budget, needed by, status | None |
| `market_listings` | Add categories: accommodation, catering, transport, medical, facilities. Add `club_discount_pct` (0 to 50) | Low. Widens a check only |
| `quote_requests` + `quote_responses` | Club RFQ to a category or seller; supplier price in minor units | None |
| `fee_rules` | kind (sponsorship, equipment, services, tickets, ads), basis points, min and max, active from. Rates are shown to both sides before they agree | None |
| `billing_ledger` | Fee lines reuse the existing ledger with a new `entry` kind | Low |

Rule for fees: a fee is recorded only when a provider-confirmed payment succeeds. There are no fees on unpaid or off-platform deals, and no escrow is offered or implied.

## 4. Priorities, in the directive's order

1. **Sponsorship discovery and applications:**
   - club and player packages;
   - brand interests;
   - "Apply to this brand", which creates an offer with `origin = recipient`;
   - deliverables tracking on accepted deals.
2. **Supplier discovery and club requirements:**
   - new market categories;
   - club needs on the dashboard;
   - quote requests and responses;
   - supplier club discounts.
3. **Tournament commercialisation:** offers targeting competitions and tournaments, packages for them, and a sponsor block on the competition page.
4. **Matching:** a rules-based score with the reasons shown ("same country, sport, budget fits package"). The weights live in one tested file, and click-through and acceptance are recorded.
5. **Reporting and monetisation:**
   - sponsor reports from real deliverable proof and view counts;
   - instalments;
   - `fee_rules` and fee disclosure;
   - an admin commercial view.
   
   Charging real money waits for a live provider (PayPal is the next candidate, using env keys only).
6. **Media and advertising:** sponsor slates on club videos the club controls, with counted impressions. This comes after 1–5, because ads without inventory and measurement would be UI-only.

Each step ships with:
- tests for its pure rules;
- E2E journeys for the real workflow;
- a 375 px overflow check;
- a stage doc in `docs/evolution/`.

## 5. Decisions needed before building

- Fee rates to start with (the directive's ranges are the default proposal: sponsorship 10%, equipment 5–10%, services 5–10%, tickets 3–7%, ads 10–20%). The rates can be changed later in the admin settings.
- Whether to build PayPal checkout before fee collection. Without a live provider, fees can only be disclosed and recorded as "due". They cannot be charged.
