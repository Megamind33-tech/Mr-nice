# Live payments and automatic payouts: stage 1

## What was built
- **Balances.**
  - Each club, player, seller and organisation sees what GSN holds for it, per payment provider, mode and currency.
  - Only payments a provider confirmed count. Each one is held for 14 days (`PAYOUT_HOLD_DAYS`) so a refund never claws back money already paid out.
  - A partial refund reduces what is owed in proportion.
- **Payout accounts.**
  - One active account per party and currency: mobile money (MTN, Airtel, Zamtel, other) or bank.
  - A new or changed account cannot receive money for 24 hours. The account holder is notified of every change.
  - The owner must confirm the account is theirs.
- **Payouts.**
  - A payout bundles the payments that are ready. A conditional update claims them, so no payment can be paid out twice.
  - It goes out through the provider that took the money.
  - It is marked paid only when the provider confirms the transfer. Then the payments are marked `settled` and a balanced ledger pair is written (`payouts` / `provider_clearing`).
  - A failed or cancelled payout releases its payments back into the balance.
- **Admin approval** is needed for:
  - the first payout to any account;
  - a payout more than three times the largest earlier one;
  - any payout through a provider whose payout API is not yet confirmed.
- **Automatic payouts.** The party opts in and sets a minimum. The hourly scheduled run (`POST /api/cron/billing` with `CRON_SECRET`) starts due payouts, sends queued ones and checks those with a provider.
- **Refunds.** Approving a refund first cancels any payout that has not left yet, so refunded money is never paid out too.
- **Pages:**
  - `/dashboard/payouts` (club);
  - `/me/payouts` (seller, player, organisation);
  - `/admin/payouts` (queue, approve, cancel with reason, check with provider).
- **Migration:** `0053_payouts`, additive.

## Providers: what can actually pay out
| Provider | Collect | Pay out | Status |
|---|---|---|---|
| Test | yes | yes (an account ending in 000 fails) | For testing only; no money moves |
| Flutterwave | coded, unconfirmed | coded from the Node SDK: `POST v3/transfers`, `GET v3/transfers/{id}` | **Unconfirmed.** The Zambian mobile-money network code (`account_bank`) is not in the SDK docs, so the account must carry the code Flutterwave gives. Every Flutterwave payout needs an admin until a sandbox payout succeeds. |
| Lenco | no collection API published | no | Lenco's published transfer API covers Nigerian bank accounts (NUBAN, NGN) only. Nothing for Zambian mobile money or Zambian banks. |

## What going live needs (not code)
1. A Flutterwave live account for Zambia with transfers enabled, its keys saved in `/admin/payments`, and the webhook hash set.
2. One sandbox payment and one sandbox payout end to end. Confirm the `account_bank` codes for MTN, Airtel and Zamtel in Zambia.
3. From Lenco: its collection API and its Zambian payout API. Then fill in the Lenco adapter.
4. Legal advice on holding funds for others in each country. Prefer the provider's own split or payout products.
5. The scheduler calling `/api/cron/billing` hourly with `CRON_SECRET`.

## Known gaps
- A refund after the money was already paid out is paid from GSN's balance. It is not clawed back from the party; the admin sees this in the ledger.
- No provider webhook for payouts yet. Status comes from the hourly check or the "Check now" buttons.
- No SMS alert on account change, only in-app and email notifications.

## Checks
- `tests/payouts.test.ts`.
- `tests/e2e/payouts.mjs`, all passed with 0 server errors. It covers:
  - the hold and then payable;
  - a refused number;
  - first payout approved by an admin and confirmed;
  - an automatic payout by the scheduled run;
  - a failing account returning the money;
  - another user refused;
  - pages at 375 px.
- Regressions passed: payments, shop with refund, reports, marketplace.
