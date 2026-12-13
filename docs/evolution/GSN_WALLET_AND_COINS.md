# GSN Wallet and GSN Coins: design

Status: design only. Nothing here is built yet. Review the legal points in "Before we build" first.

## Why
- Small payments are expensive because the payment provider charges on every one, often a percentage plus a fixed amount.
- A wallet means the provider is paid once per top-up. Spending inside GSN after that costs no provider fee.
- That lets GSN take a small cut of in-app purchases and still be cheaper for fans than paying the provider each time.
- It also gives GSN one place to sell everything in the ecosystem.

## What a GSN Coin is
- **Not a cryptocurrency:**
  - no blockchain;
  - no trading;
  - no speculation;
  - it cannot leave GSN as coins.
- **A fixed price per currency.** GSN publishes a coin price for each currency, e.g. 100 coins = USD 1.00 or the ZMW equivalent set for that market.
  - The rate is published, it never floats, and it changes only for future top-ups.
- **Coins remember what was paid for them.** Every top-up is a "lot" that records the currency and the minor units paid.
  - Spending draws from the oldest lots first, so GSN always knows the real money behind every coin spent.
  - That is what allows exact payouts to sellers and exact refunds.
- **Coins can buy anything sold inside GSN:**
  - clips and pay-per-view;
  - season passes;
  - lounge access;
  - tips and support to players;
  - merchandise;
  - tickets;
  - experiences;
  - tournament entry;
  - subscriptions.
- **Exceptions:**
  - donations stay free and keep their own path;
  - the Player Access Fund stays as it is.

## Who holds what
| Holder | Can top up | Can spend | Can cash out |
|---|---|---|---|
| Fan | yes | yes | no: unspent coins are refundable only under the refund rules below |
| Player, club, seller, organisation | yes | yes | earnings only, through the existing payouts (hold, approval, provider confirms) |

The split between coins that fans buy and coins that are earned is deliberate:
- **Fan coins** are store credit for one platform (a "closed loop").
- **Earned coins** are money owed to an earner. They are the existing `beneficiary_payable` balance, shown in coins.

This keeps fan money from flowing out as cash. That flow is the main thing that turns a wallet into a regulated e-money or payments service.

## How money moves (double-entry, reusing the current ledger)
1. **Top-up:** a normal provider payment (purpose `wallet_topup`, beneficiary `gsn`), confirmed by the provider and never by the browser.
   - Ledger lines: `provider_clearing` (debit), `provider_fees` (debit), and `wallet_liability` (credit, a new account holding what GSN owes fans in coins).
   - Lot created: currency and minor units net of nothing, so the fan gets every coin they paid for and GSN absorbs the provider fee on the top-up. A top-up fee could be added instead; that decision is open (see "Open decisions").
2. **Spend:** one transaction. Coins are taken from lots oldest first, and lots that are spent cannot be spent again (conditional update, as payouts already do).
   - The purchase is recorded like any other payment, with source type and source id: `pay_method = wallet`, provider `gsn_wallet`, `provider_fee = 0`.
   - Ledger lines:
     - `wallet_liability` (debit);
     - `beneficiary_payable` (credit), the seller's share;
     - `gsn_commission` (credit), GSN's cut.
   - It then flows through the existing hold and payouts unchanged.
3. **Refund of a purchase:** coins go back to the fan as a new lot with the same currency and value. No provider is involved, so it is instant and costs nothing.
4. **Refund of unspent coins:** only within the window and limits set by law and policy. It goes back through the provider, and the lot is closed.
5. **Expiry:** none by default. Expiring coins is restricted in many places, so check locally before adding it.

## GSN's cut
- **Wallet spends:** the existing `PURPOSE_FEE` kinds apply to coin purchases exactly as to cash ones.
- **Optionally a small wallet-only discount for the buyer**, e.g. "pay with coins, save 5%". That is affordable because no provider fee is paid on the spend.
- **Bonuses:** about 1% with a cap, or free. Not decided; see "Open decisions".
- **Coin bundles:** bigger bundles can include a bonus, but the bonus coins are recorded as a GSN marketing cost.
  - Bonus coins go in their own lot with zero cash value. Sellers are still paid in full, from GSN's commission and marketing budget.

## Spending protection (coins should be easy, not deceptive)
Coins do make spending feel lighter. That is exactly why app stores, regulators and parents watch them closely. GSN should earn trust, not exploit it:
- Every price shows its real value too, e.g. "250 coins (USD 2.50)".
- Balances show both coins and their money value.
- No randomised paid rewards: no loot boxes and no mystery packs.
- Bundles are not sized to leave awkward leftovers on purpose.
- **Limits:**
  - users set their own daily and monthly spending limits;
  - there are stricter defaults for players under 18;
  - a guardian approves top-ups for minors, using the existing guardian-consent records.
- Every top-up and spend has a receipt, and a full wallet statement can be downloaded.
- Big spends ask for confirmation, and repeated quick spends are slowed.

## App stores
- If GSN ships native iOS or Android apps, buying coins inside those apps for digital goods generally has to use the store's own in-app purchase system, which takes a large commission.
- Physical goods and real-world events (merch, tickets) are generally exempt.
- Check the current store rules before launch. They change and vary by country.
- The web version can keep using GSN's own providers.

## Before we build
- **Take legal advice in each launch country.** Stored value, e-money and payment-service rules differ.
  - A closed-loop, non-cashable fan balance is often treated lightly.
  - Paying earners out from a pooled balance, holding customer funds, or allowing person-to-person transfers can each need a licence or a licensed partner (e.g. an e-money institution or a bank holding the funds in a safeguarded account).
  - Do not launch fan-to-fan transfers or a fan cash-out until that is settled.
- **Tax:** whether VAT or sales tax is due at top-up or at spend, by country.
- **Anti-fraud:**
  - top-up limits per day;
  - new accounts are held before first large spend;
  - stolen-card top-ups are reversed from unspent lots first.

## Build plan (additive migrations, in this order)
1. **Wallet data:**
   - schema: `wallets` (one per holder and currency), `wallet_lots` and `wallet_entries`;
   - ledger account `wallet_liability`;
   - purpose `wallet_topup`;
   - pure rules (lot spending oldest first, conversion, limits) with unit tests.
2. **Top-up:**
   - checkout reusing `createPayment`; `applySuccess` creates the lot;
   - wallet page with balance, statement and limits.
3. **Pay with coins** for one product first (clip purchases), then the rest one at a time.
   - Each purchase type gets the "pay with coins" option next to the existing providers, and the same source hooks in `applySuccess`.
4. **Refunds:** of purchases (back to coins) and of unspent coins (back through the provider).
5. **Admin:**
   - total wallet liability by currency, reconciled against `provider_clearing`;
   - freeze a wallet;
   - reverse a fraudulent lot.
6. **Minors and guardians:** limits, approvals.
7. **End-to-end tests** for each step, following the existing e2e runners.

## Decisions (owner, 2026-12-13)
- **Name and price:** the coin is the **Grand**, written G. USD 1 = G10, so G1 = USD 0.10.
  - Other currencies get a published, fixed equivalent at top-up time.
  - The launch is global, so the per-currency table is set before each market opens.
- **Top-up fee:** the fan pays the payment provider's fee, shown before they pay.
- **Discount:** paying with Grands gives a 5% discount, funded by the provider fee GSN no longer pays on the spend.
- **Bonus fee:** GSN keeps 2% of club-to-player bonuses.
  - It is built (migration 0056, fee kind `bonuses`) and admins can change it under fee rules.

## Asked, not adopted: a limited supply so the Grand gains value
The owner asked whether limiting the number of Grands could make them gain value against major currencies as GSN grows. The design keeps a **fixed price** instead, for these reasons:
- **Regulation.** A token sold with the expectation that it will rise in value is generally treated as an investment, a security or a crypto-asset.
  - That brings licensing, prospectus or disclosure duties, and consumer-protection rules in most countries.
  - A global launch would multiply that.
- **It breaks the wallet's own accounting.** Sellers, clubs and players are paid in real money for what fans spend.
  - If a Grand is worth more tomorrow than the fan paid for it today, GSN owes more than it received and has to cover the gap.
- **It works against spending.** People hold an asset they expect to rise; they don't spend it. Prices in Grands would also keep changing.
- **Exact refunds and payouts** depend on each Grand keeping the value it was bought at.

Ways to reward fans as GSN grows, without those risks:
- bonus Grands on larger top-ups;
- loyalty levels with real perks (early tickets, exclusive content, meet-the-player draws where the law allows);
- the 5% pay-with-Grands discount.

If the owner still wants an appreciating token, it is a separate project needing specialist legal advice in each launch country first.

## Built: phase 1 (migration 0057)
- **Grands as a way to pay.** Grands are the payment provider `gsn_wallet`, so a payment made with Grands goes through the same `createPayment → verify → applySuccess` path as card or mobile money.
  - `startCheckout` takes the Grands from the fan's lots in one locked transaction:
    - oldest lots first;
    - all from one provider balance;
    - with conditional updates, so a lot is never spent twice.
  - It also records `funding_provider` and `funding_mode`.
  - `verify` confirms from GSN's own records.
- **Top-ups:** purpose `wallet_topup`, beneficiary `wallet`.
  - When the provider confirms, `applySuccess` creates a lot worth what reached GSN after the provider's fee (the fan pays that fee).
  - Ledger: `provider_clearing` against `wallet_liability`. It is never GSN revenue.
- **Spends with Grands:**
  - the normal payment lines, plus a balancing entry that moves the cash from `provider_clearing` to `wallet_liability` (what the fan paid) and `wallet_discounts` (the 5% GSN gives);
  - the club's or player's share is unchanged;
  - the discount never exceeds GSN's commission on that payment (`walletDiscount`).
- **Payouts** of money from Grands spends come from the provider balance behind the Grands (`funding_provider`), through the existing hold and approval.
- **Refunds:**
  - a purchase made with Grands goes back into the wallet as a new lot, in proportion to what was paid;
  - a top-up is refundable only from Grands not yet spent (they are taken out before the provider is asked, and put back if it refuses).
- **Limits:** a monthly spending limit chosen by the user, and 10 top-ups a day. Top-ups ask for an 18+ confirmation.
- **Where Grands work now:** pay-per-view clips, season passes and fan support. Every other checkout keeps its current methods until it is switched on (`providersWithWallet`). Gifts (donations, Player Access Fund) and bonuses are excluded.
- **Pages:**
  - `/me/wallet`: balance in Grands and money, bundles, limit, statement.
  - `/admin/wallet`: owed to fans by records against the ledger, and the Grand price per currency (USD 1 = G10 seeded).
- **Tests:** `tests/wallet.test.ts`; wallet steps in `tests/e2e/ppv.mjs`.

## Built: phase 2 (migration 0058)
- **Grands everywhere a fan pays.** The club shop, club and organisation tickets, player experiences, the
  second-hand marketplace and fan plans (which include lounges) offer Grands first, through `payChoices`
  (`src/lib/pay-choices.ts`). The fan sees their balance and the price after the 5% discount. Grands are
  selected only when the balance covers the price. Each server action accepts the wallet through
  `providersWithWallet`, and the provider re-checks the balance, limit and purpose. Donations, the Access Fund,
  bonuses and commissions still can't be paid with Grands.
- **Bonus Grands.** G500 earns +5% (G25). G1,000 and more earns +10%. The bonus is a separate lot (origin
  `bonus`). GSN pays for it: the ledger records `wallet_bonus` (an expense) against `wallet_liability`, so clubs
  and players are still paid in full when bonus Grands are spent. Refunding the top-up takes the bonus back,
  so a top-up whose bonus is partly spent can't be refunded until its purchases are.
- **Guardian top-ups for under-18s.** The child asks from their wallet and gets a one-use link that lasts 7
  days. GSN stores only its SHA-256 hash (`wallet_topup_requests`). The guardian signs in, sees the amount and
  the child's message, confirms they are the parent or guardian, and pays. The payment is the guardian's, and
  the beneficiary is `{wallet, child}`, so the lot goes to the child. The guardian can also decline. GSN keeps
  no dates of birth, so the 18+ check is a declaration made on each top-up.
- **Prices in other currencies.** Admins set the price of G1 per currency on `/admin/wallet`. That page shows
  G1, G100 and when each price last changed. GSN uses no live exchange rate: a price stays until an admin
  changes it, and applies to new top-ups only. Only USD (G1 = USD 0.10) is set so far.

## Not yet
- Showing the provider's fee before paying (the provider reports it only after payment).
- Native app-store purchases.
- Legal review in each launch country (still required before live use).
