# Commercial Exchange — Phase 7: dashboards, reports and disputes

## What was built
- **Admin disputes queue** (`/admin/disputes`, Safety section): purchase orders a club marked "problem reported", with the club's words, the order total and what was paid through GSN. An admin closes each one with a written decision (at least 10 characters) that both sides see on the order and get as a notification:
  - *for the supplier*: the order counts as received;
  - *for the club*: the order is cancelled and every confirmed GSN payment for it gets a full refund request in the existing refund queue.
  The queue also lists refunds waiting for a decision (linked to Billing) and paid gear shipped more than 14 days ago that the buyer has not confirmed. A decision never moves money by itself.
- **Admin financial report** (`/admin/finance`, Money section): payments a provider confirmed in a date range (default the last 30 days), by purpose and currency: count, paid in, refunded, provider fees, what GSN kept, what went to others. Currencies are never added together. **Download CSV** gives one line per payment (reference, receipt, amounts in major units, refunded); cells are protected against spreadsheet formulas. Admin only (404 otherwise).
- **Club commercial report** (`/dashboard/commercial`): money in (the club as beneficiary), money out (the club as payer), and where the club's share is (waiting, held by the provider, paid out).
- **Business results** (`/brand/[slug]/report`): what the business paid through GSN, next to the campaign figures (measured visits, estimated reach, verified publications), each labelled by how GSN knows it. No cost per visit is computed, because GSN cannot tie a payment to a visit.

## Rules
- Only confirmed payments count (succeeded, refunded, partially refunded), dated by confirmation.
- A refund reduces GSN's share and the other party's share in proportion. The provider's fee is not returned. The refunded total has its own column.
- Payments recorded as made outside GSN never appear.
- No migration was needed; the dispute decision is stored as a purchase-order event and in the audit log.

## Checks
- `tests/reports.test.ts`: grouping, refunds, range, CSV, notes.
- `tests/e2e/reports.mjs`: pay, dispute, admin decision (a short note is refused), refund approved, report and CSV show it, club report, business results, non-admin refused, 375 px. All passed, 0 server errors.
- Regressions passed: procurement, shop checkout (with refund), demand, payments.
