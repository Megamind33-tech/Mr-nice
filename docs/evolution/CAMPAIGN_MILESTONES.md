# Campaign milestones, news and spending (master prompt section 7)

## What changed

- **Migration 0036** (additive):
  - `campaigns.category`: general, infrastructure, equipment, travel, development or medical;
  - new table `campaign_milestones`;
  - new table `campaign_updates`, for news and spending entries.
- **Steps (milestones).** A club breaks its goal into steps, for example "Goalposts" at 300 raised and "Fencing" at 800.
  - A step shows as "raising now", "money raised" or "later" based on donations actually marked paid.
  - The club marks a step "done" with a note, and donors are told.
  - A step cannot need more than the goal, and two steps cannot have the same amount.
  - A campaign can have at most 10 steps.
  - A step marked done cannot be removed.
- **Spending reports.** The club records each payment, with an amount, what it paid for and an optional receipt photo.
  - The total recorded spending can never be more than the paid donations.
  - Spending entries cannot be deleted. A correction is posted as news.
- **News to donors.** Club news can be taken down. Spending records cannot.
- **Donors are told.** Signed-in donors get a notification when there is news, a spend or a finished step. Guests are not emailed from here.
- **Campaigns that took money stay on record.**
  - They cannot be deleted, only closed.
  - Closed campaigns stay on the club's support page with their steps and spending, and the donation form is replaced by a thank-you.
- **Raised counts "paid" and "fulfilled" donations.** It used to count "paid" only.
- **Pages:**
  - new `/dashboard/campaigns/[id]`, the club's campaign page with the figures raised, goal, spent and not yet spent;
  - the Donations tab gained a category choice and links to each campaign;
  - the public support page shows the steps, "Spent so far" and "Where the money goes".
- **Tests:**
  - `tests/campaign.test.ts`: step states, the spending limit and step rules;
  - `tests/e2e/campaigns.mjs`: create a campaign with steps; a step past the goal is refused; a signed-in fan gives and the club marks it paid; overspending is refused; the club records spending and marks a step done; the public page on a phone; donor notifications; a campaign with money cannot be deleted.

## Not done yet

- **Verification by the club's association.** An affiliated organisation would confirm an infrastructure campaign is real. This needs a decision on who verifies and what they check.
- **Refund rule if a goal is not met.** Donations go straight to the club today, so GSN cannot refund them. This needs online payment through GSN first.
- **Online giving through GSN.** It waits on a live payment provider, as with everything paid.
