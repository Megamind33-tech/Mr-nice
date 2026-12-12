# Paid plans and tiers (master prompt sections 1, 3, 4 and 8)

## What changed

- **Migration 0034** (additive):
  - billing plans can now be for `fan` and `organisation` as well as player, club and brand;
  - subscriptions can now belong to an `organisation`;
  - nothing existing was removed or changed.
- **Seeded tiers.** These are ordinary plan and price rows. Administrators change prices in `/admin/billing`:

  | Plan | Price (Zambia) | What it unlocks today |
  |---|---|---|
  | Player (free) | K0 | Unchanged |
  | Player Standard | K30 / month | Pinned clip and social links on the channel |
  | Player Pro | K45 / month (existing price, kept) | Analytics, pinned clip, social links, Featured for sponsors |
  | Fan (free) | K0 | Unchanged |
  | Fan Plus | K20 / month | Plus supporter badge in the Fan Lounge |
  | Fan Premium | K50 / month | Premium supporter badge |
  | Fan VIP | K100 / month | VIP supporter badge |

- **Rules:**
  - A subject has one live plan of each kind. A different player or fan plan waits until the current one ends, but renewing the same plan is allowed.
  - Fan plans need the buyer to confirm, on the server, that they are 18 or over.
  - A player under 18 cannot buy any plan.
- **Pages:**
  - `/pricing` has a "For fans" section;
  - `/billing` points players and fans to the plan comparison;
  - checkout handles fan plans;
  - admin gifts cover every tier;
  - the Fan Lounge shows supporter badges.
- **Tests:**
  - unit tests for `fanTier` and `planClash` in `tests/billing.test.ts`;
  - `tests/e2e/tiers.mjs` checks pricing, the age check, buying Fan Plus and seeing the badge, the one-plan rule, and that Player Standard needs a channel.

## Not done, on purpose

- **Player Pro is still K45.** The prompt says Professional K60. Changing the live price is an admin decision, because it affects people who renew. It is one edit in `/admin/billing`.
- **No organisation plans are seeded.** The prompt gives no organisation prices or features. The audience exists, so they can be added once decided.
- **No USD or other-country prices for the new tiers.** Only Kwacha prices were given. Buyers outside Zambia see "Not sold in this country yet".
- **Fan tiers unlock only the badge for now.** Paid lounges (step 4) and other benefits will attach to these tiers as features. Nothing is promised on the checkout page that does not exist.
- **No real charges** until a live payment provider is verified. Checkout works with the test provider and the admin-only sandbox.
