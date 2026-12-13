# Opportunities inbox and 14-day activation

Roadmap Priority 1 from `STRATEGIC_COMPETITIVE_AUDIT.md`: one inbox for every inbound opportunity, and an opportunity-first dashboard home with a first-weeks checklist.

## What was built
- **`/dashboard/opportunities`**: one list that merges sponsor offers from brands, ad campaign invitations, priced supplier quotes, transfer offers where it is the club's turn, and agent representation requests. Items waiting for the club come first. You can filter by type and switch between "waiting for you" and "everything". Each item links to the page where it is answered. Nothing new is stored; the list is read from the existing tables (`src/lib/opportunities-data.ts`).
- **Activation checklist** on `/dashboard` (`src/components/gsn/activation-panel.tsx`). It is shown for the first 30 days, until every required step is done. Its parts:
  - the day count;
  - a progress bar;
  - the next steps, each with the day GSN suggests reaching it by;
  - the full step list;
  - a "what has come in" tally (sponsor offers, supplier prices, campaign invitations, fan payments, deals agreed).
- **Rules** in `src/lib/activation.ts` (pure, unit-tested in `tests/activation.test.ts`). The steps are: squad, competition, payout account, sponsorship package, needs, something on sale, 5 followers, media, and optional fundraising.
  - The facts come from counts over existing tables (`activationFacts`).
  - A club counts as **activated** when it has a payout account and anything has come in.
- **"Needs you"** now lists ad campaign invitations that are waiting for an answer, and links to the inbox. The club menu has an **Opportunities** entry under Partners.

## Honesty
The panel says that offers and prices are opportunities, not deals. It makes no promise of sponsorship or income. The day targets are suggestions.

## Not done
- No migration and no notifications.
- SMS and WhatsApp are still a separate Priority 1 item.

## Checks
- tsc clean.
- `npm test`: 162 pass.
- eslint: no new problems.
- Build OK.
- `tests/e2e/opportunities.mjs` passed. It covers:
  - day 1 checklist;
  - posting a need ticks its step;
  - inbox filter and "show everything";
  - no sideways scroll at 375px.
- Regression runs passed: payouts, demand, reports. There were 0 server errors.
