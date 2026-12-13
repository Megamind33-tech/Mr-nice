# Commercial Exchange — Phase 2: sponsorship money

Builds on Phase 1 (verified businesses, partnership tiers, agreements). Additive migration `0047_sponsorship_money`.

## What a business can now do
- **Pay an accepted sponsorship offer through GSN**, all at once or in instalments, using the same checkout as every other payment (`createPayment` → provider → webhook → `applySuccess`). Purpose `sponsorship`, fee kind `sponsorship` from `fee_rules`.
- **Commit one budget across many beneficiaries** (`/brand/[slug]/commitments`): pick shortlisted clubs/players, split equally from a total or set an amount each. Each beneficiary gets its own offer to accept or decline.
- **Non-cash contributions** (products, discount, services, accommodation, transport, meals, infrastructure): recorded at agreed value, never counted as money. Delivery moves pending → delivered (sponsor) → confirmed (recipient), or back to pending.
- **Offer a renewal** for the same length, starting the day after the deal ends. The recipient answers it like any offer.

## Money rules
- Only provider-confirmed payments count as paid. Refunds are subtracted. A pending payment reserves its amount for 30 minutes so two checkouts can't overpay.
- An instalment larger than what is left is refused.
- Integer minor units throughout. GSN's share is disclosed on the commitments page and fixed at payment time.
- Beneficiary of a payment: the club, the player, a tournament's organising club, or a competition's organization.

## Files
- `src/lib/sponsorship-money.ts` (pure rules, `tests/sponsorship-money.test.ts`)
- `src/lib/sponsorship-money-data.ts`, `src/app/actions/sponsorship-money.ts`
- `src/components/workspace/offer-money.tsx` (Money / delivery panel on both sides of an offer)
- `src/app/brand/[slug]/commitments/page.tsx`
- `billing/server.ts`: notifies both sides when a sponsorship payment is confirmed.

## Verified
- Unit: 140 pass. E2E `tests/e2e/sponsor-pay.mjs`: 5/5 (commitment split, accept/decline, 40 + 60 instalments with 61 refused, renewal dates, product delivery). Regressions pay, events, commerce pass; 0 server errors.

## Not done
- Payouts to beneficiaries still follow the existing payout flow; no automatic split transfer at the provider.
- `toCents` still assumes two decimals (zero-decimal currencies, see GLOBAL_REGIONS_AND_PROMOTIONS.md).
