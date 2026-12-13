# Commercial Exchange — Phase 4: checkout and attribution

Extends the club shop, club tickets and donations (`orders`). Additive migration `0049_shop_checkout`: `orders` gains `payment_id`, `discount_cents`, `promo_code_id`, `referral_link_id`; new `promo_codes`, `referral_links`, `commissions`.

## Paying a club order through GSN
- After requesting an item, ticket or donation, the order page offers **Pay online through GSN** (card or mobile money, whichever providers serve the fan's country and the club's currency). The old way — paying the club directly and the club marking it paid — still works.
- Signed-in only, and only by the account (or email) that placed the order. Purpose `merchandise`, `ticket` or `donation`; owner the buyer; beneficiary the club.
- The order becomes paid only when the provider confirms; club tickets are then issued with QR codes. A full refund cancels the order and voids its tickets.
- The club's order list marks orders "Paid through GSN" and shows any code discount.

## Promo codes (`/dashboard/shop-codes`)
- Percent or amount off, for shop, tickets or both; optional use limit and dates; switch on/off. Never on donations.
- Checked on the server at checkout; a use is counted atomically so a limit can't be exceeded.

## Player referral links and commissions
- The club gives a player a link (`/r/<code>`) with a commission of up to 30%. The link remembers the fan for 30 days and counts visits.
- A commission is created only when an order that arrived through the link is **paid through GSN**, on what the fan actually paid. Pending for a 14-day refund window, then approved; any refund cancels it.
- The club pays the player itself and marks it paid; the player sees links, visits and commissions on `/player/earnings`. Commissions are not moved through GSN's ledger.

## Files
`src/lib/shop-checkout.ts` (+ tests), `src/lib/shop-checkout-data.ts`, `src/app/actions/shop.ts`, `src/app/r/[code]/route.ts`, `src/app/dashboard/shop-codes/page.tsx`, `src/components/workspace/commission-list.tsx`; changes in `actions/site.ts` (codes, referral), order page, checkout form, `billing/server.ts` (success and refund), player earnings.

## Verified
Unit 147 pass. E2E `tests/e2e/shop-checkout.mjs` all pass (link → shop, 10% code, $40.50 paid through test provider, code used up for the next buyer, other account can't pay, club sees GSN payment and a $4.05 pending commission, 375 px). Regressions: club tickets (heading text updated), campaigns, payments, procurement pass; 0 server errors.

## Not done
- Marketplace (person-to-person gear) purchases are still enquiry-based; only club-to-supplier purchases go through GSN (Phase 3).
- The refund path for shop orders is covered in code but not by an end-to-end test.
- Commission payouts happen outside GSN.
