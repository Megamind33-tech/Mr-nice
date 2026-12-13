# GSN Commercial Exchange: audit and implementation map

**Status:** plan only. This is the "before development" step of the Commercial Exchange master prompt (section 18, items 1 to 7). Nothing in this document is built yet.

The pasted prompt stops partway through section 18, at "Phase 1: Commercial foundation – Business". The phase list below is therefore proposed, and will be changed to match the prompt's own phases once the rest of the prompt arrives.

**Ground rules (these do not change):**
- Every change extends something that already exists, and every migration is additive.
- Money is held in integer minor units with its currency, and is never summed across currencies.
- Money counts as received only when the provider's servers confirm it.
- Sponsorship, purchases, advertising, commissions and donations stay in separate ledger purposes.
- Every fee is a configurable `fee_rules` row. Nothing is hardcoded, including the K5,000 example in the prompt.

## 1. What already exists (audit)

How each item is graded:
- **A:** working.
- **B:** working, needs extension.
- **C:** partial.
- **E:** missing.

| Prompt section | Already in GSN | Grade |
|---|---|---|
| Payment engine (14) | The central `createPayment` / `applySuccess` flow: provider confirmation only, a double-entry `billing_ledger`, refunds, webhooks, encrypted provider credentials, `fee_rules`, `audit_log`. Purposes already separate sponsorship, merchandise, equipment, marketplace, ticket, donation, media and experience. | A |
| Businesses (2) | `brands` (industry from a 12-value list, country, budget, objectives, placements, members). Market sellers are plain users. Printers are token-only. | C: no verification, no business categories beyond the brand industry list, no stores |
| Sponsorship exchange (3) | `sponsorship_packages`, published by clubs, players, tournaments and competition seasons. `sponsorship_offers` work both ways (offer or application), with a message thread and deliverables. The logo follows the deal. Brand discovery and shortlist. | B: no payment through GSN, no multi-beneficiary allocation, no material contributions, no renewals |
| Supplier and procurement (4, 9) | `club_needs` → `quote_requests` (the supplier quotes, the club accepts). `market_listings` (services and gear, with a club discount %). Kit designer, then `kit_orders` to printers. | C: no purchase order, delivery or receipt, supplier rating, procurement agreement or demand aggregation |
| Advertising distribution (5) | Sponsorship placements (video ads, social posts) are listed as deliverables on offers. | E: no campaign assets, club publishing queue or proof of publication |
| Player commerce (6) | Player merch (`products.playerId`), player experiences, fan support on the channel, and player earnings pages. | E: no referral links, affiliate storefronts or commissions |
| Fan commerce (7) | Club shops, the `orders` table, tickets with QR codes, paid lounges, pay-per-view and season passes, campaigns. | C: club shop and market orders are still paid off-platform (the status is changed by hand). No promo codes and no referral attribution |
| Industry templates (8) | Market service categories cover coaching, physio, filming and travel. Infrastructure campaigns exist. | E for hotels, transport, catering, medical, construction, finance and insurance as structured offers |
| Business dashboard (10) | The brand workspace: offers, shortlist, events. | C: no sales, attribution or ROI |
| Club commercial dashboard (11) | Earnings (orders, sponsorships, media), needs and quotes, the opportunity counts on `/dashboard`. | B |
| Player commercial dashboard (12) | `/player/earnings`, experiences, channel. | B |
| Admin (13) | Payments, billing, the fee rules screen, refunds, reports, agencies, printers, the access fund. | B: no business verification queue, disputes or commercial agreements |
| Contracts (15) | Offer terms (amount, dates, placements, deliverables). | C: no reusable templates and no digital acceptance record |
| Business acquisition (16) | `/brands` landing page and brand sign-up. | C: the same pitch is shown to every industry |

**Not available and not assumed:**
- Google Merchant.
- Any live e-signature provider.
- Any live mobile-money provider until its credentials are approved. PayPal sandbox is configured through the admin store only.

Digital acceptance will be recorded in GSN: the user, the time, the IP address and a hash of the terms. It is not a third-party signature until such an integration is added.

## 2. Map: reuse, extend, introduce

### Reuse unchanged
- The payment engine and ledger.
- `fee_rules`.
- `audit_log`.
- Notifications.
- Providers.
- Refunds.
- Kit designer and printers.
- Tickets.
- Lounges.
- Pay-per-view.
- Campaigns.

### Extend

| Existing | Extension | For section |
|---|---|---|
| `brands` | Becomes the single **business** account. Adds the 15 prompt categories (mapped from the current 12 industries), a verification status, registration number, documents, and who verified and when. No second business table. | 2, 13 |
| `sponsorship_offers` | Payment through `createPayment` (purpose `sponsorship`), instalments, material contributions (kind: cash, product, discount, service, accommodation, transport, meals, infrastructure, with a value and a delivery status), renewal links. | 3, 14 |
| Sponsorship programme | New `sponsorship_commitments`: one business commitment split across several beneficiaries. The GSN allocation comes from a `fee_rules` kind or the agreed contract value; the ledger has one line per beneficiary. | 3 |
| `quote_requests` | An accepted quote becomes a **purchase order**: lines, delivery tracking, a confirmed receipt, and a supplier rating. It is paid as purpose `equipment` or `marketplace`, never `sponsorship`. | 4 |
| `club_needs` | A public **demand board** that totals open needs by category and region across clubs and academies. Suppliers can bid on the combined demand; each club still accepts its own quote. | 9 |
| `market_listings` | Store per verified business, volume price tiers, a sponsor-programme discount, and an "official supplier" link to a sponsorship. | 2, 4, 9 |
| `orders` (club shop) and market | Checkout through `createPayment`, which removes the manual "paid" status. Promo codes and a referral attribution column. | 7, 14 |
| Brand workspace | Business dashboard: sales by source, sponsorship committed, paid and allocated, campaigns, and ROI, with estimated, measured and transacted figures always kept apart. | 10 |
| `/dashboard`, `/player/earnings` | Commercial sections: sponsors, suppliers, POs, discounts, campaigns, referral earnings, renewal dates. | 11, 12 |
| `/brands` landing | A pitch for each industry, driven by real demand counts (needs, events, travel), with a calculator that uses only the current fee rules. | 16 |

### Introduce (new tables, each additive)

| New | Why | Section |
|---|---|---|
| `business_verifications` (or columns on `brands`) and an admin queue | Verified status is needed before the store, the official-supplier status and the demand board | 2, 13 |
| `partnership_tiers` | Configurable requirements for each category and status (cash, product, discount, or a mix). No universal charge. | 2 |
| `sponsorship_commitments`, `commitment_allocations` | Multi-beneficiary split with a transparent allocation | 3 |
| `purchase_orders`, `po_lines`, `po_events` | Procurement kept separate from sponsorship | 4 |
| `supply_agreements` | Products, prices, quantities, period, and any exclusivity (opt-in, scoped and dated) | 4, 9 |
| `ad_campaigns`, `ad_assets`, `ad_placements` | The business uploads, each club approves, publishes, and submits proof; metrics are labelled estimated, measured or transacted | 5 |
| `referral_links`, `referral_clicks`, `commissions` | Player and club affiliate earnings. A commission is pending until the order's refund window passes, then approved, then paid. | 6, 7 |
| `promo_codes` | Fan discounts | 7 |
| `industry_templates` (configuration rows) | Hotel, transport, catering, medical, construction, media, finance and insurance offers, each with an offer, a business benefit, a beneficiary benefit, a transaction model and metrics | 8 |
| `agreement_templates`, `agreements`, `agreement_acceptances` | Contracts with parties, value, term, deliverables, exclusivity, renewal and termination. Acceptance is recorded with user, time, IP address and a hash of the terms. | 15 |
| `disputes` | An admin dispute queue across POs, sponsorships and commissions | 13 |

**Medical data:** health offers record only the booking and the service. No clinical notes are stored, and access is limited to the player (or their guardian) and the provider.

**Financial products:** finance and insurance listings carry the provider's licence number and an eligibility note. GSN does not quote or underwrite anything.

## 3. Overlaps to avoid
- **No second sponsorship module.** Commitments wrap `sponsorship_offers`; they do not replace them.
- **No second marketplace.** Stores are `market_listings` grouped by business.
- **No second supplier system.** Printers become verified businesses later; their token portal keeps working.
- **No second payment path.** Every new money flow is a `createPayment` purpose and source.

## 4. Proposed phases
To be aligned with the prompt's own phase list once it arrives.

1. **Commercial foundation:** business categories and verification; partnership tiers; agreement templates with recorded acceptance; an admin verification queue.
2. **Sponsorship exchange money:** sponsorships paid through GSN; multi-beneficiary commitments; material contributions; renewals.
3. **Procurement:** purchase orders from accepted quotes; delivery and receipt; supplier ratings; supply agreements.
4. **Checkout and attribution:** club shop and market paid through GSN; promo codes; referral links; player and club commissions.
5. **Advertising distribution:** campaigns, club approval, proof, metrics.
6. **Demand aggregation and industry templates**, plus the business landing page for each industry.
7. **Dashboards and reports:** business ROI, club and player commercial views, admin financial reports and disputes.

Each phase gets its own document, unit tests for the pure rules, an end-to-end test against the test provider, and a regression run of the payment tests.
