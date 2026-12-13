# Commercial Exchange — Phase 6: demand aggregation and industry pages

## What was built
- **Demand board** (`/demand`): open club needs totalled by kind and country — count, number of clubs, budget per currency, earliest date. No club names, ever. A club can take a need off the board (`club_needs.on_board`, default on; checkbox on the form, button on the need page).
- **One price to many clubs** (`/demand/[kind]?country=`): a signed-in supplier with a matching active listing sends one price to every club in that line. Each club gets its own quote request (status quoted) and a notification, and still accepts or declines alone; accepting creates a purchase order as in Phase 3. Skips the supplier's own clubs, needs already priced by that supplier, and needs at the request limit.
- **Industry templates** (`industry_templates`, seeded: hotel, transport, catering, medical, construction, media, finance, insurance). Each holds the offer, what each side gets, the transaction model, which need kinds count as its demand, the fee rule its calculator uses, and whether it is regulated.
- **Industry pages** (`/business`, `/business/[key]`): live demand counts, a fee calculator using the live fee rule in the visitor's currency, a licence note for regulated industries, link to register.
- **Admin editor** (`/admin/industries`, Site section of the admin nav).

## Rules kept
Money in integer minor units; no payment moves on these pages; fees come from the live fee rule, not a hard-coded number; no club identity on public pages; global defaults (currency from the visitor's region).

## Checks
Migration `0052_demand_and_industries` (additive). `tests/demand.test.ts`; e2e `tests/e2e/demand.mjs` (all passed, 0 server errors); `supply.mjs` and `procurement.mjs` regressions passed.
