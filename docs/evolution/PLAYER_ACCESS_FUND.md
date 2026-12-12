# Player Access Fund

Master prompt section 4. Donors and sponsors pay for player plans for players who can't pay.

## How it works

1. **Giving.** Anyone signed in gives from K10 on `/access-fund`. The payment goes through the central payment service with purpose `access_fund`. It counts only after the provider confirms it.
2. **Asking.** A player with a GSN player profile asks on `/player/access-fund`. They choose a player plan priced in kwacha, 1–6 months, and give a reason. Players under 18 can ask too, because the player never pays.
3. **Deciding.** An administrator decides on `/admin/access-fund`. Approving prices the grant at the plan's monthly ZMW price times the months asked. One transaction then:
   - draws the cost from the fund;
   - gives the player a complimentary subscription for those months;
   - marks the request approved.

   The approval is refused when:
   - the fund holds too little;
   - the player already has a player plan running.

   The player is notified either way.

## Money

- **The fund is a ledger account, `access_fund`. It is not GSN revenue.**
  - A gift posts provider clearing and provider fees against `access_fund`. GSN takes no commission and the payout status is `not_applicable`.
  - A grant posts `access_fund` +cost and `revenue` −cost. GSN earns the plan price at that point.
  - Every entry balances.
- **The balance comes from the ledger.** It is minus the sum of `access_fund` lines, per currency. The fund runs in ZMW only.
- **Approvals take an advisory lock,** so two approvals at once cannot overspend the fund.
- **Refunding a gift works through Plans and billing as usual.** The refund is capped at what the fund still holds, because money already granted to players can't come back. It posts `access_fund` +amount and `provider_clearing` −amount.

## Privacy

- A player's name and reason are seen only by administrators and the player.
- Donors and the public page see totals only: the balance, players helped and months paid.
- Donors are not listed publicly.

## Code

| Part | Where |
|---|---|
| Migration `0039_access_fund` | Table `access_fund_requests`; purpose `access_fund` added to the payment purpose check |
| Pure rules (`grantCost`, `fundBalance`, `grantLines`, `giftRefundLines`, `grantProblem`, `giftProblem`, `requestSchema`) | `src/lib/access-fund.ts` |
| Data and approval | `src/lib/access-fund-data.ts` |
| Actions (`giveToFund`, `requestAccess`, `withdrawRequest`, `decideAccess`) | `src/app/actions/access-fund.ts` |
| Party `fund` and its ledger account | `src/lib/payments/rules.ts` |
| Gift thank-you and the refund cap | `src/lib/billing/server.ts` |
| Pages | `/access-fund`, `/player/access-fund`, `/admin/access-fund` |
| Links | Pricing page, player and admin navigation |

## Tests

- **Unit tests** (`tests/access-fund.test.ts`) cover:
  - the split and balance;
  - the ledger staying balanced;
  - limits.
- **Browser test** (`tests/e2e/access-fund.mjs`):
  1. A player aged 15 asks.
  2. Approval is refused while the fund is empty.
  3. A K200 gift through the test provider counts only after confirmation. The public page shows no names.
  4. Approval draws K180 (3 × K60). K20 is left, and Player Pro is on.

## Not done

- **Gifts from a brand account.** Gifts are from a person's account for now.
- **Donors choosing a player.** This is deliberately left out: players apply privately.
- **Automatic renewal from the fund.** A player asks again when a grant ends.
- **A live payment provider.** Real gifts wait on one, as with every payment.
