# Payments and plans

Joining is free. Players can buy **Player Pro**, and clubs can buy **Club Premium**. Plans, features, prices, trials and discount codes are rows in the database. Admins change them at `/admin/billing`, and no price is written in code. The starting prices are in `drizzle/0020_billing_seed.sql`.

## Status

See `docs/evolution/PAYMENTS_AUDIT.md` (repository root) for the full audit and the production-readiness assessment.

| Part | State |
|---|---|
| Central payment service (`createPayment` in `src/lib/billing/server.ts`): one transaction table for every purpose, with a reference, owner, beneficiary, source and purpose | Working |
| Provider adapters behind one interface; providers switched on, off and configured at `/admin/payments` without code changes | Working |
| Credentials encrypted at rest (AES-256-GCM, `PAYMENTS_ENCRYPTION_KEY`) and never sent to the browser | Working |
| Split of each confirmed payment (gross, provider fee, GSN commission, beneficiary share, net settlement); balanced ledger; payout status | Working |
| Reconciliation sweep (lost webhooks, timeouts, late confirmations, abandoned after 24 hours) and the admin reconciliation table | Working |
| **Test provider** (`test`) | Working. **No real money moves.** |
| **Flutterwave** adapter | Built. Go-live steps are in `docs/payments-go-live.md`. **Not verified**: it needs a merchant account and sandbox keys. Hosted checkout and the webhook header are unconfirmed, so live mode stays locked until a sandbox payment succeeds end to end. |
| **Lenco** adapter | Holds the API token and checks Lenco's webhook signature. It **cannot take payments** until Lenco's collection API documentation is provided. |
| Pesapal, GatePay, ZynlePay | Investigated only (see the audit). No code. |

## How a payment is trusted

1. Checkout creates a `billing_payments` row (`initiated`) and sends the buyer to the provider.
2. The provider calls `POST /api/payments/<provider>/webhook`. The signature is checked, and the event is stored once (unique `provider` + `event_id`). The handler then **asks the provider** for the payment's real state (`verify`).
3. When the buyer comes back, `/billing/return/<id>` also calls `verify`. The URL or the browser decides nothing.
4. `applySuccess` locks the payment row (`SELECT … FOR UPDATE`) and checks the amount and currency. It applies the payment exactly once: receipt number, ledger lines, subscription period, notification.

Money is always stored as integers in minor units (ngwee, cents).

## Adding a provider

1. Write `src/lib/billing/providers/<name>.ts` exporting an `AdapterDef` (`types.ts`). It declares:
   - the credential fields an admin types in;
   - what the provider supports (currencies, countries, methods);
   - any parts not yet confirmed against the provider's docs;
   - `build(creds, mode, allowed)`, which returns a `PaymentProvider` with these methods:
     - `startCheckout` creates the hosted checkout and returns its URL and our reference;
     - `parseWebhook` checks the provider's signature and only names the payment;
     - `verify` asks the provider's API for the true status, amount, currency, fee and method;
     - `refund`.
   - `check(creds, mode)`, a connection check that never moves money.
2. Add the adapter to `ADAPTERS` in `providers/index.ts`. Business modules never change.
3. At `/admin/payments`:
   1. Enter the sandbox credentials.
   2. Choose currencies, countries and methods.
   3. Run the connection check.
   4. Switch the provider on in **sandbox**. Sandbox providers appear at checkout for platform admins only.
   5. Make a real sandbox payment end to end.
   6. Change to **live** with live credentials, check again, and switch it on. The live switch refuses until step 5 has happened.
4. Set the provider's webhook URL to `https://<your-domain>/api/payments/<id>/webhook`.

## Taking a payment for something new

Call `createPayment` with:
- the `purpose` (`subscription`, `ticket`, `merchandise`, `equipment`, `sponsorship`, `donation`, and so on);
- the `owner` (who pays);
- the `beneficiary` (`gsn`, or a club, player, organization or seller);
- the `source` record;
- the amount in minor units;
- a provider from `providersFor`.

GSN's commission comes from `fee_rules` for the purpose (`PURPOSE_FEE` in `src/lib/payments/rules.ts`). When the payment is confirmed, `applySuccess` records the split and the ledger lines. Business effects run per purpose: today only subscriptions extend a plan. A new purpose adds its effect there.

Money paid for a club or seller is recorded as `held_by_provider` until an admin matches it on the provider's settlement report. It is never shown as a balance anyone can withdraw: paying it out needs a regulated arrangement (for example the provider's split or subaccount settlement) that GSN does not have yet.

## Environment variables

| Name | Use |
|---|---|
| `PAYMENTS_TEST_MODE` | `1` turns the test provider on in production (staging only). |
| `PAYMENTS_TEST_SECRET` | Signing secret for test-provider webhooks. Set it to a long random value. |
| `CRON_SECRET` | Bearer token for `POST /api/cron/billing`. Call it **hourly**: it expires ended plans, sends renewal reminders a week ahead, and re-checks unconfirmed payments with their provider. |
| `PAYMENTS_ENCRYPTION_KEY` | At least 32 random characters. It encrypts provider credentials. Changing it makes stored credentials unreadable, and they must be entered again. |
| `APP_URL` | This site's public address, used in provider return and redirect links. |
| `ADMIN_EMAILS` | Who can open `/admin/billing`. |
| Provider keys | Not environment variables. Entered at `/admin/payments` and stored encrypted. |

## Rules the code keeps

- Mobile money cannot be charged again by itself, so plans never renew automatically. Renewing is a new payment, and people are reminded 7 days before the end.
- Cancelling is one button and needs no reason. The plan stays until the paid period ends.
- Players under 18 (by their date of birth) cannot pay. A parent or guardian arranges it with the club.
- Safety, reporting and account security are never paid features. A plan never promises selection, a contract or a sponsorship.
- Prices are never edited in place. A new price replaces the old one, and past payments keep theirs.

# Jersey printing

Clubs design jerseys at `/dashboard/kit` and send print orders to a local print shop. Printing is paid **directly to the printer**, outside the platform.

- **Print shops** are added by an admin at `/admin/printers`. Each shop gets a private link (`/printer/<token>`) with no account. The link shows only that shop's orders, and only once they have been sent. An admin can turn a shop off or issue a new link.
- **Order flow:**
  1. The club builds a draft, adding names, numbers and sizes by hand or from its first-team squad.
  2. The club presses **Send to printer**, which freezes a copy of the design.
  3. The printer sends a price, or declines the order.
  4. The club accepts the price.
  5. The printer marks the order printing, then ready.
  6. The club marks it collected.

  Each side can make only its own moves (`lib/kit/rules.ts`). Every change is recorded in the order's history, and the club is notified of each printer update.
- **Print files** (`/api/kit/<order>/…`):
  - `front.svg` and one back per shirt in `backs.zip`, drawn at 60 × 66 cm;
  - `sheet.csv` with the shirt list.

  They open for the club's owner or admins, or for the order's printer with its token.
- **Printer emails:** the printer is emailed when an order is sent, accepted or cancelled, if `RESEND_API_KEY` and `EMAIL_FROM` are set.
- **Fonts:** text in the files uses Arial Black. Printers usually set names and numbers in their own team font.

### Kit studio (layer editor + 3D preview)

New designs open in `/dashboard/kit/studio`. Everything used is open source and free:
Fabric.js (MIT) for the layer editor, three.js (MIT) for the 3D preview, and OFL fonts via @fontsource.
Garments (short/long sleeve, rugby, volleyball, vest, singlet, netball dress) are built in code — no bought 3D models.

- Design on a 2048² sheet split into front, back and two sleeve panels; the same sheet textures the 3D garment.
- Print files are made in the browser: one PNG per panel at ~100 dpi (front, sleeves, plus one back per shirt with name and number), zipped.
- Size grading is left to the printer: panels are drawn for a medium and the printer scales per size.
- Limits: the garments look less realistic than paid models, there are no shorts yet, and the print resolution suits heat-press and sublimation at shirt size, not large-format printing.
