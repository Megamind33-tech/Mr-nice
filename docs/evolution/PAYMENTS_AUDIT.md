# GSN multi-provider payments: audit, test results and production readiness

This answers the "multi-provider payment architecture" directive. Developer reference: `tournament-platform/docs/payments.md`.

## 1. Implementation audit

### What existed before (kept, not rebuilt)

The billing module from earlier work already had most of the hard parts:
- a `PaymentProvider` interface;
- a payment is applied only after `verify` asks the provider's servers;
- signed webhooks stored once per `(provider, event_id)`;
- `SELECT … FOR UPDATE` so each payment applies once;
- receipts, a double-entry ledger, refunds and an audit log.

It had three limits:
- it handled only plan subscriptions;
- providers were hard-wired in code and environment variables;
- only a fake test provider existed.

### What changed

| Requirement | How it is met | Where |
|---|---|---|
| **Central payment service, provider adapters** | `createPayment()` is the one entry point for any purpose. Adapters implement `AdapterDef` (credentials, what they support, unconfirmed parts, `build`, `check`). Business code never names a provider | `src/lib/billing/server.ts`, `src/lib/billing/providers/*` |
| **Transaction categories** | `purpose` covers subscription, team_registration, tournament_registration, ticket, merchandise, equipment, sponsorship, donation, platform_service and marketplace | `billing_payments.purpose` |
| **Unique reference and clear parties** | Each transaction has a unique `GSN-XXXXXXXXXXXX` reference, which is sent to the provider. It also records the owner (who pays), the beneficiary (gsn, club, player, organization or seller), the source record, the amount in integer minor units, the currency and the purpose | Migration `0031` (existing rows backfilled) |
| **Hosted checkout and initiation** | The adapter's `startCheckout` returns the provider's hosted page. The return URL decides nothing | |
| **Verification and signed webhooks** | The webhook signature is checked with a constant-time comparison. The webhook only names the payment; its status always comes from `verify` against the provider's API. Amount and currency must match, or the payment fails and is flagged | `reconcile()` |
| **Idempotency** | Unique `(provider, event_id)`, a row lock, and a status guard (`initiated` → settled once). A unique reference per attempt | |
| **Failed, abandoned, timeouts, delayed confirmations** | A provider error or timeout never settles a payment either way; it is retried. The sweep re-checks unconfirmed payments (after 1, 2, 5, 15 and 60 minutes) and closes them as `abandoned` after 24 hours if the provider still has not seen them paid | `reconcilePending()`, hourly cron |
| **Refunds** | The existing flow (request, admin approval, provider refund, ledger) now runs through any adapter | |
| **Reconciliation** | Per provider, mode and currency: paid count, gross, provider fees, commission, beneficiary share, refunds, net settlement, open/failed/abandoned, and a ledger-balance check | `/admin/payments` |
| **Audit logs** | Every start, success, failure, mismatch, verify error, abandonment, refund, provider change, check, enable and fee change is logged | `audit_log` |
| **Ledger: gross, provider fee, commission, beneficiary share, refunds, net, payout status** | Columns on the transaction, plus balanced ledger lines: `provider_clearing`, `provider_fees`, `revenue`, `gsn_commission`, `beneficiary_payable`, `provider_fees_recharged`, `refunds` | `splitPayment`, `paymentLines` (tested) |
| **No pending money as funds; no withdrawable balances** | Only confirmed payments count. Money owed to a club or seller is `held_by_provider` until an admin matches it on the provider's settlement report (`settled`). No screen shows a withdrawable balance | |
| **Admin configuration** | `/admin/payments` lets an admin: <ul><li>switch providers on and off;</li><li>enter credentials (encrypted, never shown again: only the last four characters);</li><li>choose sandbox or live mode, currencies, countries and methods;</li><li>run a connection check and see its status;</li><li>review failures, webhook deliveries, reconciliation and problems;</li><li>set the commission rate per kind.</li></ul> | `src/app/admin/payments`, `src/app/actions/payments-admin.ts` |
| **Credentials server-side and encrypted** | AES-256-GCM with `PAYMENTS_ENCRYPTION_KEY`. Nothing can be stored without the key | `src/lib/payments/secrets.ts` |
| **One consistent GSN checkout** | Customers choose a *method* ("Card or mobile money"); the provider is named in small print. Only providers that are switched on, verified and support the buyer's currency and country are shown. Sandbox providers appear for platform admins only | `checkout-form.tsx` |
| **Clear states** | Pending, paid, failed, not completed (abandoned), refunded and partly refunded, each in plain words with the reference | `/billing/return/[id]` |
| **Do not activate unverified providers** | Switching on needs a passed connection check. **Live** also needs at least one sandbox payment completed end to end with that provider | `setProviderEnabled` |

### Migration `0031_payment_service` (additive)

- New nullable or defaulted columns on `billing_payments`.
- A new table, `payment_providers`.
- The status check is widened to add `abandoned`; this is a drop-and-recreate of the constraint, and every existing row stays valid.
- Existing payments were backfilled with a reference, a source and an owner.
- Nothing was dropped.

## 2. Providers

| Provider | State | Basis |
|---|---|---|
| **Built-in test** | Working, no real money | GSN's own |
| **Flutterwave** | **Adapter built; not verified.** The connection check runs against Flutterwave's real API: from this environment it refused a made-up key with HTTP 401, as it should | **Confirmed** from Flutterwave's official Node SDK source (`github.com/Flutterwave/Node-v3`): <ul><li>base URL `https://api.flutterwave.com/`;</li><li>Bearer secret key;</li><li>`GET v3/transactions/verify_by_reference?tx_ref=` and `GET v3/transactions/{id}/verify`;</li><li>`POST v3/transactions/{id}/refund`;</li><li>fields `status`, `amount`, `currency`, `app_fee`, `payment_type`.</li></ul> **Unconfirmed** (developer.flutterwave.com returned 404 during the build): <ul><li>hosted checkout `POST v3/payments` → `data.link`;</li><li>the `verif-hash` webhook header.</li></ul> These are shown on the admin page, and live mode stays locked until a sandbox payment proves them |
| **Lenco** ("Broadway by Lenco") | **Key can be stored; cannot take payments.** The webhook signature check is implemented as documented | Lenco's public docs (`lenco-api.readme.io`) cover auth (`Authorization: Bearer`) and webhooks (`X-Lenco-Signature` = HMAC-SHA512 keyed by the SHA-256 of the API token). They do **not** cover a collection or checkout API; the pages that may cover it (`lenco.co`, `docs.lenco.co`) refused access. The product named "Broadway" could not be found under that name. When Lenco sends the collection docs, three functions (`startCheckout`, `verify`, `refund`) are all that change |
| **GatePay** (Zambia) | Investigated, no code | Public docs at `gatepay.co.zm/api-docs`: HMAC-signed requests, hosted payments, MTN and Airtel mobile money, a sandbox with test numbers. **No refund API is documented.** The docs contradict themselves about the sandbox host |
| **Pesapal** | Investigated, no code | Public API 3.0 docs: sandbox `cybqa.pesapal.com/pesapalv3`, live `pay.pesapal.com/v3`, a token per request, `SubmitOrderRequest` → `redirect_url`, `GetTransactionStatus`. **IPN notifications are not signed**, so they must be treated purely as a prompt to verify (which the service already does) |
| **ZynlePay** | Not investigated | The site returned HTTP 503; no docs read |

## 3. Integration test results (12 December 2026)

| Check | Result |
|---|---|
| Unit tests (`npm test`) | **97 pass, 0 fail**, including 8 new payment tests: unique references, the split for GSN and for third parties, commission capping, refusal of float or negative money, ledger balance across many cases, purpose and fee mapping, re-check back-off |
| TypeScript, ESLint, `next build` | Clean |
| **Payment integration** (`tests/e2e/payments.mjs`: real server, real HTTP, webhooks signed like a provider's, test provider) | **10 of 10 pass, three runs in a row, 0 server errors** |
| ↳ Delayed confirmation | While unconfirmed, the payment is listed as waiting and the club's plan is **not** on |
| ↳ Success | The signed webhook confirms; the receipt number and the GSN reference are shown |
| ↳ **Duplicate webhook** | The same event is ignored; a new event for an already-settled payment changes nothing |
| ↳ Bad or missing signature | HTTP 401, not stored |
| ↳ **Failed payment** | Shown as failed with the reason; no plan |
| ↳ Unknown reference in a signed webhook | Does nothing |
| ↳ Reconciliation | Exactly one more paid payment, exactly ZMW 250 more gross, ledger balanced |
| ↳ Provider setup | Credentials are not in the page HTML (only the last four characters); switching on is refused before a check; a check with a bad key fails |
| ↳ Commission | A new rate shows straight away |
| ↳ Access | Non-admins cannot open Payments |
| **Regression journeys** (`tests/e2e/journeys.mjs`: clubs, transfers, sponsorship, tournaments, officials, fan side, admin) | **71 of 71 pass, 0 server errors.** No existing workflow broke |
| CI on the pushed commits | Passed |

**Not tested, and why:**
- **Provider timeouts:** tested only as code paths. A verify error is logged, the payment stays open and is retried. No live provider was available to time out.
- **The 24-hour abandonment:** covered by the rule and the back-off unit test, not by waiting a day.
- **Any real Flutterwave or Lenco payment:** there are no merchant accounts or sandbox keys yet.

## 4. Outstanding onboarding requirements

**Flutterwave**
1. A Flutterwave business account for the Zambian company, with KYC and the business documents Flutterwave asks for.
2. Sandbox keys: secret key and webhook secret hash.
3. Set the webhook URL to `https://<domain>/api/payments/flutterwave/webhook`.
4. In `/admin/payments`:
   1. Enter the sandbox keys and choose ZMW, ZM, card and mobile money.
   2. Run the connection check, then switch Flutterwave on in sandbox.
   3. Make one real sandbox payment. This confirms the two unconfirmed parts.
5. Go live: change to live mode, enter live keys, check, then switch on.
6. Confirm with Flutterwave: settlement account, payout schedule, fees for ZMW mobile money and cards, and whether guest checkout needs no Flutterwave account.

**Lenco**
- Ask Lenco (support@lenco.co) for the collection or checkout API documentation and sandbox access, and confirm the product name ("Broadway"?).

**Platform settings**
- `PAYMENTS_ENCRYPTION_KEY`: at least 32 random characters, kept safe. Losing it means entering credentials again.
- `APP_URL` set to the public address.
- `CRON_SECRET`, with `POST /api/cron/billing` called **hourly**.

**Collecting money for clubs or sellers**
- Tickets, merchandise, registrations and sponsorship paid to a club: GSN needs a regulated arrangement before taking this money for third parties, such as the provider's split or subaccount settlement, or a licence. Until then the purposes and accounting exist, but only GSN's own services (plans) are sold through checkout.

## 5. Production-readiness assessment

| Area | Ready? |
|---|---|
| Architecture: one service, adapters, admin-configured providers, no provider lock-in | **Ready** |
| Security: server-side verification, signed webhooks, idempotency, encrypted credentials, audit trail, no float money | **Ready** |
| Accounting: split, balanced ledger, refunds, reconciliation, payout status, nothing withdrawable | **Ready** for GSN's own sales; third-party collection waits on the regulated arrangement above |
| Club buying a GSN service (Club Premium) through the central service | **Works end to end with the test provider** |
| Switching to another provider without touching business modules | **Works:** a new adapter file plus admin settings |
| **Taking real money** | **Not ready.** It needs a verified provider: Flutterwave onboarding and a sandbox run (section 4). Until then production has no live provider, and checkout says payments are not open yet |

**Overall:** the infrastructure is ready for production. Real payments become possible the day a Flutterwave sandbox payment succeeds and live keys are entered. That takes no code changes, unless the sandbox shows that one of the two unconfirmed Flutterwave details differs, in which case only `flutterwave.ts` changes.

## Update: Lenco API reference (link supplied by the user, read 2026-12-12)

`lenco-api.readme.io` documents:
- authentication (`Authorization: Bearer <token>`);
- the live base URL `https://api.lenco.co/access/v1`;
- `GET /transaction-by-reference/:reference` (statuses pending | successful | failed | declined);
- webhooks (`X-Lenco-Signature`, HMAC-SHA512 keyed by the SHA-256 hex of the token, matching the existing adapter);
- accounts, transfers, virtual accounts, bill payments and POS.

It does **not** document starting a card or mobile-money collection, a hosted checkout, refunds, a sandbox URL, or a transaction's currency.

Change made: the Lenco connection check now calls Lenco. A refused token gets "Lenco refused this token". An accepted token gets "Lenco accepted the token", with a note that collections are not available yet. A made-up token was tested and returned 401.

Lenco still cannot be switched on: GSN has no documented way to start a Lenco payment. **Ask Lenco support for their collections (mobile money and card) API and a sandbox.** That gives the three functions left to write.
