# Commercial stage 2: supplier discovery and club needs

Step 2 of `COMMERCIAL_INTEGRATION_PLAN.md`. It builds on the existing marketplace (`market_listings`). Suppliers are ordinary users with listings, as the plan says: there is no second supplier table and printers are unchanged.

## What a club can do now

1. **Post a need** at Club studio → Suppliers and quotes (`/dashboard/needs`). A need has a kind, details, an optional budget (integer minor units), a "needed by" date and a place.
2. **See suppliers who can help** on the need's page. These are active listings in matching categories:
   - listings from the same country come first;
   - then listings with a club discount;
   - then the newest.
   
   There is one listing per supplier. The club's own people are never shown, and nothing is ranked by payment.
3. **Ask for a quote**. The club can ask up to 8 suppliers per need. The supplier is notified, and they cannot be asked twice for the same need. The club can also ask from any listing page, choosing which open need the quote is for.
4. **Compare and decide**. The club can accept a price, reject it or withdraw the request. Contact details are shared both ways only after a price is accepted. An expired price cannot be accepted.
5. **Close or mark a need filled**. Requests still waiting for a price are withdrawn automatically.

The dashboard shows prices waiting for review in the to-do list, and a "Your needs" tile. The "Accommodation", "Food and catering" and "Training facilities" tiles that said "Not on GSN yet" are replaced by a live tile with a real listing count, because those categories now exist.

## What a supplier can do now

- **New listing categories:** accommodation, catering, medical cover, pitches and facilities. Travel is renamed "Team travel and transport".
- **Club discount:** an optional 1–50% club discount on a listing. It is shown to clubs as a percentage and as the discounted price. The seller honours it off-platform.
- **Quote requests** (`/me/quotes`, in the personal menu): see the need, the budget and the club's message, then send a total price, how many days it is valid, and what it includes. Or answer "Can't quote".

## Money

No payment and no fee. Quotes are agreed and paid directly between the club and the supplier, and every screen says so. Fees on services (750 basis points in `fee_rules`) apply only when a provider-confirmed payment exists. Supplier payments are not routed through checkout, consistent with the payments audit (no collecting on behalf of others without a regulated arrangement).

## Data (migration `0032_supplier_discovery`, additive)

- `club_needs`: a new table. It has checks on status and a positive budget.
- `quote_requests`: a new table, one row per need and supplier (unique). It holds:
  - the request message;
  - the supplier's price, currency, note and valid-until date;
  - status: `sent` → `quoted` | `declined`, then `quoted` → `accepted` | `rejected`, and `sent` | `quoted` → `withdrawn`.
  
  A database check requires a price in priced states. The plan's separate `quote_responses` table was folded into this row, because each request has exactly one answer.
- `market_listings.club_discount_pct`: nullable, with a check from 1 to 50.

The rules live in `src/lib/supply.ts`, with tests in `tests/supply.test.ts`. They cover:
- need kind to category mapping, checked against the real category lists;
- the quote state machine, including who may act and price expiry;
- discount maths in integer minor units;
- form validation.

## Tests

| Check | Result |
|---|---|
| `npm test` | 101 pass, 0 fail (4 new) |
| `tests/e2e/supply.mjs` (real server and database) | 9/9 pass, server log errors 0 |
| tsc, eslint, `next build` | Clean |

The E2E journey covers:
1. A supplier lists transport with a 10% discount.
2. A club posts a need and sees that supplier.
3. The club asks for a quote, and the supplier leaves the "can help" list.
4. The supplier is notified and prices it.
5. The club sees "1 supplier price to review" on the dashboard and accepts.
6. Contacts are revealed to both sides.
7. The listing page refuses a second ask for the same need.
8. Marking the need filled hides suppliers.
9. 375 px pages have no overflow.

## Not done in this step

- **Matching scores with reasons:** that is step 4.
- **Email delivery of quote notifications:** they arrive as in-app notifications, the same as marketplace enquiries today.
- **Supplier verification badges:** there is no verification process yet. Showing a badge without one would be misleading.
