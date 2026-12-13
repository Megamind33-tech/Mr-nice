# Pay-per-view for match videos

A club can charge fans a one-off price to watch one of its match videos. Videos stay free unless the club sets a price.

## What the club does
- **Where:** in Dashboard → Videos and clips, each match video has a "Set a price" control.
- **Price range:** 2.00 to 500.00 in the club's currency, held as integer minor units (`match_videos.price_minor`). An empty price means the video is free.
- **Changing or clearing the price:** this never affects fans who have already paid. Each purchase stores the amount it was bought at.
- **Sales count:** the list shows how many copies of each video have sold.

## What the fan sees
The watch page shows a paywall in place of the player. It has the poster, the price, the payment providers, and an "I am 18 or over" box. The fan pays once and can then watch as often as they like.

## Security
- **The file is locked, not only the page.** `/media/[key]` refuses a priced video (or any of its renditions) with 403 unless `videoAccess` allows it. The owning club, an admin, or a user with a paid `video_purchases` row is allowed. Locked responses are sent `Cache-Control: private, no-store`.
- **Access opens only on the provider's confirmation.** The purchase starts as `pending`, and `applySuccess` sets it to `paid`. The return page never unlocks the video.
- **Refunds:** a full refund sets the purchase to `refunded`, which locks the video again.
- **Previews:** card previews never use a priced file as a preview frame. The match page links to the paywall instead of embedding the file.
- **Visibility rules still apply:** priced videos follow the existing rules too. Hidden videos, and footage of minors without consent, stay restricted first.

## Money
A purchase is a `media` payment, with beneficiary the club and source `video_purchase`. It uses the same split as fan support: GSN's media fee (admin-editable, 10% by default) and the provider's fee. It appears in the club's media earnings panel and its payouts.

## Data
- **Migration `0043_pay_per_view`:**
  - adds `match_videos.price_minor`, which is nullable;
  - adds the table `video_purchases` (pending, paid or refunded), with its amount and currency fixed when the fan buys.

## Tests
- **Unit:** `tests/media-earnings.test.ts` covers `ppvPriceProblem` and `canWatch`.
- **End to end:** `tests/e2e/ppv.mjs` checks, in order:
  1. the club sets a price;
  2. a fan and a signed-out visitor get 403 on the file;
  3. after a provider-confirmed payment the fan plays it, and the club is owed 2.70 of 3.00;
  4. clearing the price makes the file public again.

## Not done
- **Clips:** clips cut from a priced video are separate files and stay as public as the club makes them.
- **Bundles:** there are no season passes or bundles yet.
