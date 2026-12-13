# Master prompt gap analysis (sections 1–12)

What was compared: the pasted GSN master prompt, which ends partway through section 12, against the code on branch `ccr-dcb7d11e-wwu8au` (migrations 0000–0033, the schema and app routes).

How to read the status column:

- **Built**: works end to end today.
- **Partial**: the foundation exists, and something listed after it is missing.
- **Missing**: nothing exists yet.

| # | Section | Status | What exists | Gap |
|---|---|---|---|---|
| 1 | Economic divisions | Partial | Club, player, brand, agency, supplier and organisation workspaces. Billing plans with an `audience` of player, club or brand. Fee rules and a billing ledger. | Fans and organisations are not billing audiences. Nothing reports revenue by division. |
| 2 | Free registration | Built | Free sign-up for fans, players, clubs, brands, agencies and organisers. Safeguarding and security tools are free. | Nothing. |
| 3 | Organisation economy | Partial | Seasons, competitions, entries, player registrations, officials, approvals, competition sponsorship (step 3) and entry fees through `fee_rules`. | No organisation plans or prices. No payouts or settlement report for an association. |
| 4 | Player, coach and talent economy | Partial | One player plan, `player_pro`: ZMW 45 a month. Player earnings and merch. Services listings cover coaching, physio and filming. | The prompt's tiers are Free K0, Standard K30 and Professional K60. They would be new plan rows in the existing plan system, so no code change is needed for prices. Coaches have no profile type of their own. The Player Access Fund (sponsored plans for players who can't pay) is missing. |
| 5 | Jersey maker and manufacturers | Built | Kit designer and 3D studio, kit orders and order events, printers with their own portal. Suppliers and quotes (step 2). | Printers can't set their own prices, and there is no manufacturer catalogue. Both are small additions. |
| 6 | Merchandise and equipment marketplace | Built | Club shops, player merch, `/market` (merch, services, second-hand gear) and club discounts. | Payment for marketplace orders goes outside GSN. Online checkout through GSN waits on a live payment provider. |
| 7 | Fundraising and infrastructure campaigns | Partial | `campaigns` (title, goal, image) and donation orders on the club support page. | Milestones, updates, spend reporting and the infrastructure category are done (CAMPAIGN_MILESTONES.md); association verification is done (CAMPAIGN_VERIFICATION.md). No refund rule if a goal isn't met. |
| 8 | Fan subscriptions | Missing | Free follows: `club_subscriptions`, player follows and email subscribers. | No paid fan tiers. The prompt asks for Plus K20, Premium K50 and VIP K100, configurable. This needs `fan` added as a billing audience, plus what each tier unlocks. |
| 9 | Paid lounges | Partial | Fan Lounge rooms, messages and moderation. All free. | Paid access, either through a fan tier or a one-off pass. |
| 10 | Player experiences | Missing | Nothing. Minors are protected elsewhere: guardian consent, and footage marked as involving minors. | Bookings: meet-and-greet, coaching session, signed item. Availability, an 80/20 split (configurable through fee rules), a guardian approval step for players under 18, cancellations and refunds. |
| 11 | Ticketing (QR) and competitions | Partial | Club ticket events with capacity, and ticket orders. Fan competitions are not found. | No per-ticket code or QR, and no gate scanning or check-in. Organisation and tournament events can't sell tickets yet. Fan competitions (predictions, prizes) need gaming rules for Zambia checked first. |
| 12 | Media monetisation (section cut off) | Partial | Videos, clips, replays, live, channels, and sponsorship placements for video ads and social posts. | No pay-per-view and no ad revenue share. The section is cut off in the prompt, so the full asks are unknown. |

## Blocking across every section

- **Paid flows need a live payment provider.** Lenco has no collections API or sandbox yet. Flutterwave needs keys. PayPal sandbox only takes test money.
  - The ledger, webhooks and amounts in integer minor units are ready.
  - Nothing is charged for real until a provider is verified, so new paid features can be built and tested in the sandbox but not turned on.
- **Prices are configured, not hardcoded.** The tiers named in the prompt go in as seed rows that an admin can change.

## Proposed order

1. **Plans and tiers** (sections 1, 3, 4 and 8). Add `fan` and `organisation` as billing audiences. Seed the prompt's player and fan tiers, then attach what each tier unlocks. This is small and unblocks 9 and 10.
2. **Ticket QR and check-in** (section 11). Add a unique ticket code, a QR on the order page, and a scanner page for club staff that marks a ticket used once. Then add tickets for organisation events.
3. **Campaign milestones** (section 7). Add milestones, updates and spend reports, the infrastructure category, and verification by the organisation.
4. **Paid lounges** (section 9). Lounge access through a fan tier or a pass.
5. **Player experiences** (section 10). Bookings, the split and guardian approval. This is the most safeguarding-sensitive item, so it comes after the others.
6. **Player Access Fund** (section 4). Done: see PLAYER_ACCESS_FUND.md.
7. **Media** (section 12). Fan support with a 90% creator share is done: see MEDIA_EARNINGS.md. The rest of section 12 is still unknown.
8. **Fan competitions** (section 11). This needs Zambian gaming and lottery rules confirmed first.

Each step follows the standing rules: additive migrations, no invented integrations, and a document in `docs/evolution/`.
