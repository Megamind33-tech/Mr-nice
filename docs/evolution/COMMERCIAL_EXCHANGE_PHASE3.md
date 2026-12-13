# Commercial Exchange — Phase 3: procurement

Extends club needs and supplier quotes (`quote_requests`). Additive migration `0048_procurement`; quotes accepted before it are back-filled as purchase orders so nothing accepted is lost.

## The flow
1. A club accepts a supplier's price → a **purchase order** is created (`purchase_orders`, `po_lines`, `po_events`) and the club lands on `/po/<id>`. The supplier is notified.
2. **Payment** through the central engine, all at once or in parts. Purpose `equipment` for gear and `marketplace` for services (their own fee rules); never `sponsorship`. Beneficiary is the supplier (`seller`). Only provider-confirmed payments count. If the club paid outside GSN, the supplier can record "paid directly"; it is shown as such and never counted as a GSN payment.
3. **Delivery**: the supplier marks it on its way and delivered; only the club confirms receipt, or reports a problem with a note (the supplier delivers again).
4. **Cancel** only before anything is paid; money already taken goes through an admin refund.
5. **Rating** 1–5 after confirmed receipt. Averages from confirmed orders only appear on listing pages and in supplier suggestions on a need.
6. **Supply agreement** proposed from an order, using the Phase 1 agreements (kind `procurement`, parties club and supplier). Exclusivity is opt-in, must name a scope and lasts at most three years. Both sides accept with the recorded acceptance (name, time, IP, terms hash).

## Pages
- `/po/[id]` (club and supplier only), `/dashboard/purchase-orders` (club nav), `/me/purchase-orders` ("Orders to supply").
- Need page and quote inbox link to the order instead of the email hand-off.

## Files
`src/lib/procurement.ts` (+ `tests/procurement.test.ts`), `src/lib/procurement-data.ts`, `src/app/actions/procurement.ts`, `src/app/po/[id]/page.tsx`; `actions/supply.ts` (accept → order); `commerce-data.ts` (club and supplier agreement parties); `billing/server.ts` (payment notifications).

## Verified
Unit 144 pass. E2E `tests/e2e/procurement.mjs` all pass (order created, outsider blocked, 1,000 + 2,600 paid, dispute and redelivery, receipt, rating on listing, agreement with scoped exclusivity accepted by both, 375 px). `supply.mjs` updated for the new accept step and the sign-up landing page; passes. Regressions: payments, sponsorship payments, commerce pass; 0 server errors.

## Not done
- Supplier itemised lines: an order has the quote as one line.
- Disputes go to the other side only; an admin dispute queue is Phase 7.
