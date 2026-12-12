# Player experiences (master prompt section 10)

Owner's decisions: meet-and-greets, coaching sessions and signed items; adults only.

## How it works

1. **An adult player** (18 or over, from the date of birth their club recorded) offers an experience in `/player/experiences`: what it is, a price in the club's currency, and for meet-and-greets and coaching the length and a public place. It appears on their channel under "Book time with ...".
2. **A fan asks** on `/experiences/[id]`. They suggest a time, or for a signed item say where it should go, and confirm they are 18 or over. Nothing is paid yet.
3. **The player accepts**, confirming the time, or declines. The fan is notified either way.
4. **The fan pays through GSN** in `/me/experiences` (purpose `experience`, beneficiary the player).
   - The booking becomes "Paid: booked" only when the provider confirms the payment.
   - Neither the fan nor the player can mark it paid.
   - The fan's email is shown to the player only after payment.
5. **The player marks it done** after it has happened.
6. **Refunds** go through Plans and billing as for any payment. A full refund cancels the booking and tells the player.

## The 80/20 split

- New fee kind `experiences`, seeded at 2000 basis points (20% to GSN). Admins change it in `/admin/payments`.
- The payment service applies it as for every other purpose: GSN's commission on the gross, and the player's share recorded as payable, less the provider's fee.
- The player's page shows the split before they publish an offer.

## Safeguarding

- Players under 18 cannot create offers. Their page says experiences open at 18.
- Offers of a player under 18 are never shown or bookable, even if one existed.
- Fans must confirm they are adults to book.
- Meet-and-greets and coaching must name a place, and the form asks for the club's ground or another public place.
- Booking requests are rate-limited, and a fan can have only one open request per experience.

## What changed

- **Migration 0038:**
  - new tables `experience_offers` and `experience_bookings`;
  - `experience` added as a payment purpose;
  - `experiences` added as a fee kind, seeded at 20%.
- **Code:**
  - `src/lib/experiences.ts`: kinds, the booking state machine, the split preview and validation;
  - `src/lib/experiences-data.ts`, `src/app/actions/experiences.ts`;
  - the payment service marks the booking paid on confirmation and cancels it on a full refund.
- **Pages:**
  - `/experiences/[id]`, `/player/experiences`, `/me/experiences`;
  - the list on the player's channel;
  - menu entries in the player and fan workspaces.
- **Tests:**
  - `tests/experiences.test.ts`;
  - `tests/e2e/experiences.mjs`: offer, ask, accept, pay with the test provider, contact shown only after payment, done, and a 15-year-old cannot offer.

## Not done yet

- **Real payouts to players.** The share is recorded as owed, and the provider holds the money until settlement, as for all beneficiaries.
- **Video shout-outs.** Not requested.
- **A calendar of free slots.** Fans suggest a time and the player confirms it.
