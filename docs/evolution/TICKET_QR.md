# Ticket QR codes and gate check-in (master prompt section 11)

## How it works

1. A fan asks for tickets on a club's website, as before. Payment for club orders still goes to the club directly, and the club marks the order paid.
2. **When the club marks a ticket order paid**, GSN issues one ticket per seat. Each ticket has a secret 12-character code (about 59 bits, so it cannot be guessed), shown as `TKT-ABCD-EFGH-JKMN` with a QR code.
3. The fan's order page (the link they get after asking) shows the tickets. Once a ticket is used, its QR is replaced by "Used at 15:02".
4. **At the gate**, staff open `/gate` on a phone:
   - scan with the camera (browsers that can read QR codes, such as Chrome on Android), or type the code (every phone);
   - green "Let in" with the buyer's name and "Ticket 1 of 2", or red "Stop" with the reason: already used (and when), cancelled, another club's ticket, event over, not a ticket;
   - the page shows, per event, how many are in out of how many were issued.
5. Each ticket gets in **once**. The database update only succeeds while the ticket is still valid, so two gates scanning the same code at the same moment cannot both admit it.
6. Marking the order **cancelled** (or back to requested) voids the unused tickets. Marking it paid again revives them. Used tickets stay as a record.

## Who can check tickets

The club owner, club admins, and staff with the new **Gate** role (added in Staff) or the Secretary or Team manager role. Gate staff do not need access to anything else in the club studio.

## What changed

- Migration 0035 (additive):
  - a new `tickets` table;
  - `gate` added to the allowed club staff roles;
  - the Player Pro K60 price.
- `src/lib/tickets.ts`: code rules and the gate decision, with tests in `tests/tickets.test.ts`.
- `src/lib/tickets-data.ts`: issue, void, list with QR, gate club, check in, event counts.
- `/gate` page, `checkTicket` action and `gate-scanner` component.
- Order page shows the tickets. "Check tickets" link in the club studio menu and on the Tickets tab.
- `qrcode` package for drawing the QR (server-side SVG, no outside service).
- `tests/e2e/tickets.mjs`: request, mark paid, two QR codes, admit once, used, made-up code, cancelled, another club, K60 price.

## Not done yet

- Tickets for association, competition and tournament events (only club events sell tickets today).
- Online payment for tickets through GSN. This waits for a live payment provider, as with all payments.
- Offline scanning with no signal at the ground. Every check needs the server today.
- Anyone holding the order page link can see its tickets, like the order itself. Tickets are not tied to a signed-in account.
