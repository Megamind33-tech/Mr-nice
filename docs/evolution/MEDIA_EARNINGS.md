# Media earnings: fan support, creators keep 90%

Master prompt section 12 (media monetisation) was cut off in the prompt. The user then asked for media earnings that pay creators better than YouTube's percentages. This stage builds the part GSN can really collect and pay today: fans paying creators directly, through GSN's payment service.

## The split, compared with YouTube

| | Creator keeps | Platform keeps |
|---|---|---|
| YouTube ads on long-form videos (Partner Program) | 55% | 45% |
| YouTube channel memberships | 70% | 30% |
| **GSN fan support (default)** | **90%** | **10%** |

- **The payment provider's own fee comes off the creator's side** at the end, as with every GSN payment. GSN does not add any other charges.
- **The 10% is a fee rule.** It is `media`, seeded at 1000 basis points by migration `0042`, and admins can change it in `/admin/payments`. The pages read the live rate, so "you keep 90%" changes with it.
- **Admins can't set it to 45% or more** without the pages contradicting the YouTube comparison. The comparison is in the code (`YOUTUBE_AD_SHARE_BP`) and covered by a unit test.

## Flow

1. **On a match video:** every watch page has "Support ‹club›" for visitors who aren't the club. The visitor picks an amount (10, 25, 50 or 100 in the club's currency) and a payment method, and confirms they're 18 or over.
2. **On a player's channel:** a player's channel has "Support ‹player›" only if the player has claimed their profile and is 18 or over. Under-18s can't receive money from fans, as with experiences. The server checks this as well as the page.
3. **The payment:** it goes through `createPayment`. Its purpose is `media`, the beneficiary is the club or player, and its source is `match_video` or `player_channel`. Nobody can support their own channel.
4. **It counts only when the provider confirms it.** Then:
   - the fan gets a receipt;
   - the club owner or player is notified "A fan sent you ‹amount›".
5. **The earnings pages show every deduction.** Both the club's and the player's earnings pages have a "Fan support" panel:
   - fans gave;
   - payment provider fees;
   - GSN share;
   - owed to you.

   Clubs also see a table by video.
6. **Refunds** go through Plans and billing like any other payment.

## Code

| Part | Where |
|---|---|
| Pure rules (`supportProblem`, `creatorShare`, `keepPercent`, `totalsBy`, the YouTube comparison constant) | `src/lib/media-earnings.ts` |
| Earnings data | `src/lib/media-data.ts` (`mediaEarnings`) |
| Action | `src/app/actions/media.ts` (`supportCreator`) |
| Components | `src/components/support-form.tsx` (`SupportForm`, `PlayerSupport`), `src/components/media-earnings-panel.tsx` |
| Notifications on confirmation | `src/lib/billing/server.ts` |
| Purpose `media` and fee kind `media` | `src/lib/payments/rules.ts`, `src/lib/sponsor.ts` |

## Tests

- **Unit tests** (`tests/media-earnings.test.ts`) cover:
  - the 90% default against YouTube's 55%;
  - the split and a balanced ledger;
  - limits;
  - totals.
- **Browser test** (`tests/e2e/media.mjs`, using a video already in the test database):
  1. The watch page promises 90%.
  2. A 50.00 gift through the test provider shows on the club's earnings as 50.00 given, 5.00 GSN share and 45.00 owed, by video.
  3. An adult player's channel takes support, and 45.00 is owed to the player.
  4. A 15-year-old's channel has no support box.

## Not built, and why

- **Ad revenue share.** GSN has no ad network or ad sales today, so there is no ad money to share. Building a "share" without real ad income would be invented numbers. When ads exist, they can pay out under the same fee-rule model.
- **Pay-per-view.** This needs the media route to check access before serving video files. Today, videos are served to anyone with the link. It is a separate, security-sensitive step.
- **Paying creators out.** The money is recorded as owed, and payouts wait for a live payment provider, as with all payments.
- **The rest of section 12.** Anything else it asks for is still unknown.
