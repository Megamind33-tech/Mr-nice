# Payments and plans

Joining is free. Players can buy **Player Pro**, and clubs can buy **Club Premium**. Plans, features, prices, trials and discount codes are rows in the database. Admins change them at `/admin/billing`, and no price is written in code. The starting prices are in `drizzle/0020_billing_seed.sql`.

## Status: what works and what still needs real credentials

| Part | State |
|---|---|
| Plans, prices per country and currency, trials, discount codes | Working |
| Checkout, entitlements, expiry, cancel or keep, early renewal | Working |
| Receipts, a double-entry ledger, refunds (full and partial), audit log | Working |
| Webhook endpoint (signature check, idempotent, reconciles with the provider) | Working |
| **Test provider** (`test`): a fake hosted page that approves or declines | Working. **No real money moves.** |
| A real provider (mobile money or card) | **Not connected.** It needs a chosen provider, a merchant account and API keys. |

The test provider is on in development. In production it is off unless `PAYMENTS_TEST_MODE=1`. While no real provider is configured in production, checkout says that payments are not available yet. It never grants paid features.

## How a payment is trusted

1. Checkout creates a `billing_payments` row (`initiated`) and sends the buyer to the provider.
2. The provider calls `POST /api/payments/<provider>/webhook`. The signature is checked, and the event is stored once (unique `provider` + `event_id`). The handler then **asks the provider** for the payment's real state (`verify`).
3. When the buyer comes back, `/billing/return/<id>` also calls `verify`. The URL or the browser decides nothing.
4. `applySuccess` locks the payment row (`SELECT … FOR UPDATE`) and checks the amount and currency. It applies the payment exactly once: receipt number, ledger lines, subscription period, notification.

Money is always stored as integers in minor units (ngwee, cents).

## Adding a real provider (for example Flutterwave or DPO Pay)

1. Create `src/lib/billing/providers/<name>.ts`, implementing `PaymentProvider` (`types.ts`):
   - `startCheckout`: create the charge and return its hosted URL and reference;
   - `parseWebhook`: verify the provider's signature header;
   - `verify`: call the provider's transaction-verify API;
   - `refund`: call the provider's refund API.
2. Add the provider to `providers()` in `providers/index.ts`, only when its keys are set.
3. Set the webhook URL in the provider's dashboard: `https://<your-domain>/api/payments/<name>/webhook`.
4. Test it in the provider's own sandbox before you switch to live keys.

## Environment variables

| Name | Use |
|---|---|
| `PAYMENTS_TEST_MODE` | `1` turns the test provider on in production (staging only). |
| `PAYMENTS_TEST_SECRET` | Signing secret for test-provider webhooks. Set it to a long random value. |
| `CRON_SECRET` | Bearer token for `POST /api/cron/billing`. Call it daily: it expires ended plans and sends renewal reminders a week ahead. |
| `ADMIN_EMAILS` | Who can open `/admin/billing`. |
| Provider keys | Depend on the provider chosen, for example `FLW_SECRET_KEY` and `FLW_WEBHOOK_HASH`. |

## Rules the code keeps

- Mobile money cannot be charged again by itself, so plans never renew automatically. Renewing is a new payment, and people are reminded 7 days before the end.
- Cancelling is one button and needs no reason. The plan stays until the paid period ends.
- Players under 18 (by their date of birth) cannot pay. A parent or guardian arranges it with the club.
- Safety, reporting and account security are never paid features. A plan never promises selection, a contract or a sponsorship.
- Prices are never edited in place. A new price replaces the old one, and past payments keep theirs.
