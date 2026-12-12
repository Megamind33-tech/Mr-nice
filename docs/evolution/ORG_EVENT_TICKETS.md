# Tickets for association and tournament events

From master prompt section 11. Associations and tournament organisers sell tickets online through GSN. Before this, only clubs could sell tickets, and club ticket buyers paid the club directly.

## Flow

1. **The association adds an event** in Tickets (`/org/[slug]/tickets`): name, venue, start time, price in ZMW and number of seats.
   - It can link the event to one of its leagues or cups.
   - Only roles that run competitions (admin, competitions) can add events or stop sales. Other staff can view.
2. **Fans find it** on its own page, `/tickets/[id]`. It is also listed on:
   - the linked competition's page;
   - the association's public page.
3. **The fan pays.** A signed-in fan chooses 1–10 tickets and pays through the central payment service. The payment's purpose is `ticket`, and it is owed to the association, less the GSN `tickets` fee that admins set.
4. **Seats are held while paying.** The fan's seats are held for 30 minutes while they pay.
   - Placing an order takes a lock on the event, so two buyers cannot take the last seat.
   - A hold lapses after 30 minutes, or sooner if the payment fails or is abandoned.
5. **Tickets are issued only when the provider confirms.** The order is then marked paid and one ticket per seat is issued, in the same transaction.
   - The fan is notified and finds QR tickets in **My tickets** (`/me/tickets`).
   - A late confirmation after the hold lapsed still issues tickets, because the money was taken. This can oversell by at most the late orders.
6. **At the gate.** The same `/gate` page now serves association staff who run competitions.
   - Someone who is both club staff and association staff picks which gate they're working.
   - Tickets are tied to whoever runs the event (`ticketScope`: a club id or `org:<id>`). A club's gate refuses an association's ticket, and the other way round.
   - Each ticket gets in once, as before.
7. **Refunds** go through Plans and billing, like other payments. A full refund marks the order refunded and cancels its unused tickets.

## Data

- **Migration `0041_org_tickets`** adds:
  - table `org_ticket_events`;
  - table `org_ticket_orders`;
  - on `tickets`: `org_order_id`, `org_event_id` and `organization_id`.
- **`tickets.order_id` and `tickets.club_id` are now optional**, with a check that every ticket belongs to either a club order or an association order. Existing club tickets are unchanged.
- **The pure rules** are in `src/lib/tickets.ts`: `ticketScope`, `seatsLeft`, `orderProblem`, `orderTotal`, `HOLD_MINUTES` and `MAX_PER_ORDER`. The gate check now compares scopes.
- **The data functions** are in `src/lib/tickets-data.ts`: `checkIn(scope)`, `gateScopesFor`, `seatsTaken`, `orgEvents`, `publicOrgEvent`, `editionEvents` and `myOrgTickets`.
- **Actions** are in `src/app/actions/org-tickets.ts`. Issuing and the refund link are in `src/lib/billing/server.ts`.

## Tests

- **Unit tests** (`tests/tickets.test.ts`) cover:
  - scope;
  - a club gate refusing an association ticket;
  - seats left;
  - order limits;
  - totals.
- **Browser test** (`tests/e2e/org-tickets.mjs`):
  1. An association puts a 3-seat final on sale. It shows on the association's public page.
  2. A fan pays for 2 through the test provider. While the payment is open another buyer sees "1 left".
  3. After confirmation the fan has 2 QR tickets, and only 1 ticket can still be bought.
  4. The association's gate lets ticket 1 in, then says "Already used". Its page shows 2 of 3 sold and 1 let in.
  5. A club's gate refuses ticket 2 as someone else's event. The fan sees ticket 1 used and ticket 2 still valid.

## Not done

- **Refund in the browser test.** The browser test does not refund tickets. The refund link is in code, but only the general refund path is tested end to end.
- **Real money.** Real ticket sales wait for a live payment provider, as with all payments.
- **Payouts.** Paying the association its share is recorded as owed, as with other payouts.
- **Ticket types.** There is one price per event, with no seat categories or concessions.
- **Club ticket checkout.** Club tickets still use the older flow, where the club marks the order paid. Moving them onto online checkout is a separate step.
