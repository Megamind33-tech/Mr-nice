# Commercial Exchange — Phase 5: advertising distribution

Additive migration `0050_ad_distribution`: tables `ad_campaigns` and `ad_placements`.

## The flow
1. A business creates a campaign at `/brand/<slug>/campaigns`: title, message, optional https link, dates, channels (social post, club website, match-day screen, match video, newsletter, pitch-side board), and clubs from its shortlist (at most 50). Only shortlisted clubs can be invited.
2. Each club sees it at `/dashboard/ads` and approves or declines. Nothing is published without the club's yes.
3. An approving club gets its own tracked link `/go/<placement>`, which counts the visit and redirects to the business's https address. Link-preview bots are not counted; only approved, live placements redirect.
4. After publishing, the club sends proof: a https link to the post, or a description of where and when it ran.
5. The business accepts the proof (verified) or sends it back with a note; the club resubmits.
6. The business can withdraw a placement before it is published.

## Figures, kept apart
- **Estimated reach:** each approving club's GSN subscriber count at approval. Labelled as an estimate.
- **Measured clicks:** visits through tracked links, counted by GSN.
- **Verified:** publications whose proof the business accepted.
- **Transacted:** not counted here. Paying a club for placements goes through a sponsorship offer (Phase 2) and shows on that offer's money panel. No new payment path was added.

## Files
`src/lib/ads.ts` (+ `tests/ads.test.ts`), `src/lib/ads-data.ts`, `src/app/actions/ads.ts`, `src/app/go/[id]/route.ts`, `src/app/brand/[slug]/campaigns/page.tsx`, `src/app/dashboard/ads/page.tsx`; nav entries in the brand and club menus.

## Verified
Unit 150 pass. E2E `tests/e2e/ads.mjs` all pass (two clubs invited, one approves and one declines, a tracked click counted while a bot preview is not, the redirect goes to the business's link, weak proof refused, proof sent back and resent, then accepted; figures read "2 invited · 1 approved · 1 published · 1 verified", measured clicks 1). Regressions: commerce, sponsorship payments, shop checkout pass; 0 server errors.

## Not done
- Businesses can't upload an image for a campaign yet: GSN's image upload only accepts club accounts.
- Campaigns go to clubs only, not to individual players.
- There is no impression count; GSN can't see views on other platforms.
