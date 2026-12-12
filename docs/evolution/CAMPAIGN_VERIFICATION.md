# Association verification of campaigns

From master prompt section 7. An association can vouch for a member club's fundraising campaign, so donors know a governing body has checked it.

## Flow

1. **The club asks.** On the campaign's dashboard page, the club picks one of its associations and asks for verification.
   - Only associations that have approved the club as a member can be picked, in any season.
   - With none, the page says the club isn't an approved member of an association yet.
2. **The association decides.** Requests appear on its Approvals page under "Campaigns asking for verification". There it sees the campaign, its category, goal, description and club.
   - Only roles that can approve club affiliations can decide.
   - **Verify** takes an optional note for donors and the club.
   - **Don't verify** needs a reason, which is sent to the club.
3. **Donors see the mark.** The club's public support page then shows "Verified by ‹association› on ‹date›" on that campaign.
4. **Withdrawing.** Verified campaigns are listed under "Campaigns you verified", where the association can withdraw a verification. Withdrawing needs a reason. The mark disappears and the club is told why.
5. **Asking again.** After a decline or a withdrawal, the club can ask again.

## Rules

- **Statuses:** `requested` → `verified` or `declined`; `verified` → `revoked`. The club resets a `declined` or `revoked` row to `requested`. These rules are `canVerify` and `canAskAgain` in `src/lib/campaign.ts`.
- **One row per campaign and association:** the table has a unique constraint on that pair.
- **Simultaneous decisions:** a decision updates the row only if its status hasn't changed. If two people decide at once, only the first decision counts.
- **Records:** every decision is written to the audit log and notified to the club owner.
- **What it means:** verifying says the campaign is genuine and the club is a member. It is not a guarantee of how the money is spent. Spending reports already show that, and the association's approvals page says so.

## Code

| Part | Where |
|---|---|
| Migration | `0040_campaign_verification`, table `campaign_verifications` |
| Data | `src/lib/campaign-verify-data.ts`: `verificationsFor`, `clubAssociations`, `verifyQueue` |
| Actions | `src/app/actions/campaigns.ts`: `askVerification`, `decideVerification` |
| Pages | `/dashboard/campaigns/[id]`, `/org/[slug]/approvals`, `/clubs/[slug]/support` |

## Tests

- **Unit test** (`tests/campaign.test.ts`): the status moves.
- **Browser test** (`tests/e2e/campaign-verify.mjs`):
  1. A club with no association can't ask.
  2. An association approves the club through a real competition entry.
  3. The club asks.
  4. No mark shows before the decision.
  5. After the association verifies, the "Verified by" mark shows.
  6. After a withdrawal with a reason, the mark is gone, the club sees the reason, and can ask again.

## Editing a verified campaign

- **Editing:** clubs can now edit a campaign's name, kind, goal and description from "Edit campaign" on its dashboard page, using `editCampaign`.
- **Back to the association:** any real change sends every verified or waiting verification back to `requested`, with the note "The club changed the campaign after it was checked."
  - The "Verified by" mark comes off until the association checks again.
  - The association sees the new version in its approvals.
  - The dashboard warns the club before it saves.
- **No change, no reset:** saving without changing anything resets nothing.

## Public association page

- **The page:** `/associations/[slug]` shows the association's kind and country, and a website link if it has one. It also lists:
  - its published leagues and cups (not draft or cancelled), linking to each competition page;
  - the open campaigns it has verified;
  - its approved member clubs.
- **What stays private:** nothing about its staff or members is shown.
- **The link:** the "Verified by" mark on a club's support page now links to this page.

## Browser test, extended

`tests/e2e/campaign-verify.mjs` now also checks:
1. The mark links to the association page, which lists the competition, the campaign and the club.
2. Editing the goal takes the mark off, and the association sees the new goal.
3. Verifying again puts the mark back.
