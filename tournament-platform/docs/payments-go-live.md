# Payments go-live checklist (Flutterwave, Zambia)

The goal: a real fan pays a club by mobile money or card, the club's share is recorded, and the club can be paid out. Do these in order. Nothing here moves money until step 6.

## What is confirmed and what is not (2026-12-15)

| Item | State |
|---|---|
| Verify a payment by reference, refund, response fields | Confirmed from Flutterwave's Node SDK |
| Webhook: v3 sends the secret hash as-is in the `verif-hash` header; failed payments also arrive as `charge.completed` | Found in Flutterwave's v3 webhook docs via search. The docs site itself did not load for us, and it is not yet seen working. Our code already trusts only the verify call, never the webhook body |
| Zambia mobile-money payouts: operator in `account_bank` (`MTN`, `AIRTEL`, `ZAMTEL`), phone number with country code in `account_number` | Found via search; needs a sandbox payout to prove |
| Hosted checkout: `POST /v3/payments` returning `data.link`, and the Zambia `payment_options` value `mobilemoneyzambia` | **Not confirmed.** Run `scripts/flutterwave-sandbox-check.mjs` (step 4) |
| Lenco | Cannot take or send money (no collection or payout API). Not an option |

## Steps

1. **Open a Flutterwave merchant account** for the business and complete KYC. Payouts need an approved account. Ask Flutterwave support to enable Zambia mobile money (MTN, Airtel, Zamtel) for collection and for transfers, and ask for ZMW balance rules.
2. **Whitelist the server IP** in the Flutterwave dashboard (needed for transfers). Use the VPS's fixed IP, not a laptop.
3. **Collect keys.** Sandbox secret key (`FLWSECK_TEST-...`) first. Choose a webhook secret hash (a long random string) and save it in Settings → Webhooks along with the URL `https://<your-domain>/api/payments/flutterwave/webhook`.
4. **Settle the unconfirmed checkout call.** From any machine: `FLW_SECRET_KEY=FLWSECK_TEST-... node scripts/flutterwave-sandbox-check.mjs ZMW`. It must print `data.link present: true`. Open the link and pay with Flutterwave's test card or test mobile number. If it fails, send the printed output; the adapter body is a one-place change.
5. **Switch it on in sandbox** at `/admin/payments` (secret key plus webhook hash, run the connection check). Make one end-to-end sandbox payment through the app: pay, see the webhook arrive, see the payment marked paid, see the ledger split (gross, provider fee, GSN commission, club share).
6. **Go live** only after step 5 passes: enter the live keys, re-run the check, switch on. Then buy one real small ticket with real mobile money from a real phone. Confirm it appears as paid and the club's share is right.
7. **Payout test.** With the club's mobile-money number, run one small real payout. Confirm the club received it and the status moved to paid. Only then promise payouts to a club.
8. **Set the commission** in the plan or pricing settings and write the same number in `docs/club-pitch.md`.

## Rules we keep

- A webhook is only a prompt. The payment's state always comes from Flutterwave's verify call.
- Amounts are stored as whole minor units (ngwee).
- Do not tell a club "mobile money works" before step 6 has passed on a real phone.
