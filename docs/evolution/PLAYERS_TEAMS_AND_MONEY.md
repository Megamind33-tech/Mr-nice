# Treasurer, player bonuses, player identity, invites and the player's own team

What the user asked for: a treasurer role for clubs; clubs paying player bonuses through GSN; finding a player by
ID number so nobody is registered twice; clubs and agents adding a player who alone receives the invite; and a
player's own management team (social media, finance, nutritionist and others, relatives or hired professionals found
in the transfer market). The players and clubs marketplace stays separate from the fans' marketplace.

Migration `0054_bonuses_identity_player_team` is additive. It adds new tables and columns, widens one check
constraint, and makes `players.club_id` optional for free agents. Nothing is dropped.

## Treasurer (club staff role `finance`)
- **The treasurer desk.**
  - `/treasury` shows the club's money and payouts; `/treasury/bonuses` handles player bonuses.
  - A treasurer who opens `/dashboard` is sent to the desk. The club studio's pages assume an owner or admin, so the treasurer does not get the whole studio.
  - The workspace switcher lists the club as "Treasurer" for these users.
- **What a treasurer can do:** pay bonuses, request club payouts to the club's saved accounts, and answer sponsorship offers (as before).
- **What a treasurer cannot do:** add or change payout accounts, or turn automatic payouts on or off.
  - This is checked on the server (`canChangeAccounts`), not only hidden in the page.
  - The person who moves money cannot also redirect it.
- Treasurers are told about club payouts, alongside owners and admins.

## Player bonuses
- **Setting a bonus.**
  - The owner, an admin or the treasurer ticks players, enters the amount each, and picks a reason: win, draw, appearance, goal, clean sheet, trophy, signing-on or other.
  - Only the club's own players who run their GSN account can be ticked. The money must reach a person, not a profile.
- **Paying a bonus.**
  - Each bonus is paid through checkout as a `player_bonus` payment, with the player as beneficiary.
  - It becomes **paid only when the provider confirms** the payment, never from the browser.
  - The money then goes through the existing payout system: 14-day refund hold, then the player's payouts.
  - A late confirmation still pays the player even if the club cancelled the bonus meanwhile, because the money was taken.
- **Where it shows.** The player sees bonuses in Earnings and gets a notice. The club gets a receipt.
- **Fee.** There is no GSN commission on bonuses for now. The provider fee applies. This is a placeholder until the fee levels are set.
- **Limit.** There is one checkout per player bonus. A single payment for a whole squad's run needs split payouts, which are not built yet.

## One document, one player
- **What is stored.** Clubs (optional on Add player), agents (required) and players themselves (once) record a national ID or passport. GSN stores only:
  - an **HMAC-SHA256 fingerprint** of country plus the number, using letters and digits only, so "123456/78/1" and "123456 78 1" match;
  - the last 4 characters.
- **Why a keyed hash.** ID numbers are short enough to guess, so a plain hash could be reversed. The key is `PLAYER_ID_KEY`, which falls back to `PAYMENTS_ENCRYPTION_KEY`. **Set it in production and never change it**: a new key makes earlier fingerprints unmatchable.
- **No duplicates.** A unique index on the fingerprint blocks a second profile. Adding a player whose document is already used is refused with who and where they are, for example "make a transfer offer instead". For a minor or a hidden profile, the message says only that the document is in use.
- **Search by ID.** `/transfers/find` finds an exact document match only.
  - Only clubs, club staff, agents, association members and GSN admins can search.
  - Searches are limited to 30 an hour.
  - Each search is written to the audit log without the number.

## Invites only the player can accept
- **Club invites.** When a club adds a player with an email, GSN emails a 7-day link. The link is also shown to the club to pass on if the email does not arrive. **Only an account with that email can claim the profile.** Anyone else holding the link is told which masked address it was sent to.
- **Unbound links.** The existing "Invite to claim" link that a club generates is not tied to an email, as before.
- **Agent invites.** A **verified** agent can add an **adult** player with no club as a **free agent**.
  - The document and the player's own email are required.
  - Accepting the invite creates the player's account and is their consent to that agency representing them.
  - Under-18s are refused: their club adds them, with a guardian's consent.

## The player's own team
- **The player's page.** `/player/team` lets the player invite family or someone they know by email, or hire from the directory. The player decides each member's access:
  - **Edit my channel**: by default on for social media managers.
  - **See my earnings and pay out to my account**: by default on for finance managers. Money can only go to the player's own saved account. **Changing where money is paid stays with the player alone.**
- **The member's page.** `/me/work` is where members answer invites, see the players they work for and what they may do, edit a channel, or open the player's payouts. Removing a member, or a member leaving, ends access at once.
- **The professional directory.** `/transfers/professionals` is part of the transfer market, separate from the fans' `/market`.
  - Anyone can list their services from `/me/work`: role, rate, qualifications and availability.
  - Players send a hire request, and the professional accepts or declines.
  - Price and terms are agreed directly; paying professionals through GSN is not built.
- **Verification.** `/admin/professionals` lets GSN verify a listing after seeing qualifications, which shows the "Verified by GSN" badge, or hide it. Professionals cannot self-declare the badge.

## Other changes
- **Free agents (no club).** The transfer and agent code now treats "no club" as "no club can act for them".
- **Transfer offers.** Offers to a free agent are refused with "contact them or their agent", since there is no fee to agree.
- **Channel save bug (fixed).** Saving the channel failed with "Invalid input" for every player without a paid plan, because the form leaves out the pinned-clip and social fields. Missing fields now count as empty.
- **Rendering error (fixed).** The agency overview, clients and new pages now wait for the request before reading data. Before, they logged a prerender error.

## Not done / limits
- **Squad-wide bonus payment.** One payment for a whole squad, with split payouts, is not built.
- **GSN fee on bonuses.** Waiting for fee levels.
- **Free agents' public pages.** A free agent has no public channel page or transfer-market listing yet, because those pages expect a club.
- **Document checks.** Documents are not checked for authenticity. GSN fixes a wrong document through support; there is no self-service edit after it is set.
- **Paying professionals.** Hiring a professional through GSN payments is not built, and there are no contracts.

## Checks
- **Type check and lint.** tsc is clean. eslint has 0 new problems; the baseline is 2 errors already there in unrelated files.
- **Unit tests.** `npm test` gives 168 passing. New tests: `bonuses`, `player-id` and `player-team`.
- **Build.** `next build` is OK.
- **New browser tests.** All passed with 0 server errors:
  - `bonuses.mjs` (7 checks);
  - `identity.mjs` (8 checks);
  - `player-team.mjs` (7 checks).
  - Together they include phone-width checks of the new pages.
- **Regression runs.** Payouts, media, marketplace and access fund passed.
- **`journeys.mjs`.** One failure that was already there and is unrelated: it looks for the words "no fee is charged", which the sponsorship page has not shown since disclosed fees were added.

## Bridging the gap (migration 0055)

### One payment for a squad's bonuses
- **Treasury → Bonuses** shows "Pay all waiting bonuses at once" whenever two or more bonuses are waiting in the club's currency (at most 40 per payment).
- It creates one checkout: purpose `player_bonus`, source `bonus_run`, owned by the club. No single player is named as beneficiary.
- Nothing is marked paid by the browser. When the provider confirms, `applySuccess`, in the same transaction:
  - marks every bonus in the run paid;
  - writes one `payment_splits` row per player.
- **Each player's share** is what reached GSN after the provider's fee, split in proportion to their bonus. It uses integer minor units and the largest remainder, so the shares always add up exactly (`splitShares`, unit-tested).
- **Payouts treat a share like a payment of the player's own:**
  - `payables` lists the share;
  - `requestPayout` claims it with a conditional update, so it can never be paid twice;
  - `release` gives it back;
  - `checkPayout` settles it;
  - the parent payment is settled once every share is.
- **Refunds:** `releaseUnsentFor` cancels any payout of a share that has not left yet, and refunds scale every share down.
- **Fee:** still no GSN fee on bonuses. The provider's own fee applies.

### Free agents
- A player with no club who runs their own account now:
  - has a public profile at `/players/[id]`;
  - appears in the transfer market (always as open; `/transfers?free=1` filters to free agents only);
  - shows as "Free agent" in rankings.
- **Approaching a free agent:** a free agent has no club to pay a fee to, so a transfer offer is redirected to an approach instead.
  - A club owner or admin sends a trial invite, a contract offer (with an optional monthly wage) or an enquiry.
  - The `player_approaches` table holds the approach. A club can have one open approach per player, and can send at most 20 a day.
- The player and their agency are notified.
- **Only the player answers,** from **Player → Transfers**:
  - accepting puts them in the club's squad only if they are still a free agent (a conditional update), and closes the other open approaches;
  - declining or withdrawing changes nothing else.

### Tests
- **Unit:** `tests/splits-approaches.test.ts`.
- **End to end:**
  - `tests/e2e/bonuses.mjs`: pay all in one payment; each player's own share; ready after the hold; paid out to the player's own account and settled.
  - `tests/e2e/identity.mjs`: free agent in the market and on a public profile; offer redirected; approach; accept and join.
