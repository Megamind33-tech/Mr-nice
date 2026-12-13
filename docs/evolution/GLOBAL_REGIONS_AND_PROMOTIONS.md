# Global regions and seasonal promotions

GSN is a global brand. This change does two things:
- makes the site behave per nation, instead of assuming one launch market;
- adds admin-managed seasonal and national promotions.

## Per-country behaviour
- **Visitor region** (`src/lib/region.ts`, rules in `src/lib/locale.ts`). The country is taken from, in order:
  1. the visitor's own choice;
  2. the CDN's IP country;
  3. the region in their browser language (for example `pt-BR` gives Brazil).
- **Unknown country:** GSN uses international defaults, English and US dollars. It never falls back to Zambia. The payment country fallback that used to say "ZM" now follows the visitor region, so an unknown country means no country is assumed.
- **Country data:** 64 countries across Africa, Europe, the Americas, Asia, the Middle East and Oceania. Each has its currency, its locale for date and number formats, and its national day where one is widely observed.
  - A country that isn't listed still works, with international defaults.
- **`/region` page:** shows the current country and where it came from, with an example date and price in that format. The visitor can choose a country or go back to automatic detection. The choice is stored in an httpOnly cookie for a year.
  - Every page header shows a chip such as "KE · KES" that links to this page, and the footer links to it too.
- **Removed single-country defaults:**
  - Association ticket events: the organiser now chooses the currency. It defaults to the currency of the association's country, and before this change every event was priced in ZMW.
  - Kit orders fall back to USD, not ZMW.
  - Admin currency defaults are now USD.
  - The print-shop country now has to be entered.
  - Lusaka and Zambia placeholders are now neutral.
  - Currency pickers list every supported currency, not only African ones plus USD, EUR and GBP.

## Promotions (admin → Site → Promotions)
- **Themes:** Christmas, New Year, Halloween, National day, Eid, Diwali, Lunar New Year, and Custom.
  - Each theme has its own colours and icon, and shows as a banner across the top of every page of the website and the app.
  - Promotions are deliberately restrained: a banner and an accent colour. They never change how the app works.
- **Settings for each promotion:**
  - headline and supporting line;
  - an optional button, which must link to a page on GSN;
  - start and end dates, or "repeat every year" (windows may wrap the new year);
  - priority;
  - on or off;
  - **Only these countries** (empty means worldwide);
  - **Not in these countries**, for example to leave a religious festival out of a country.
- **National day:** a national-day promotion shows for each country on its own national day.
  - It is written once, using `{{country}}` and `{{national_day}}` in the text. For example, "Happy Jamhuri Day, Kenya" appears in Kenya on 12 December, and "Happy Independence Day, United States" in the US on 4 July.
- **One banner at a time:** the highest priority wins.
- **Preview:** admins can preview what any country sees today.
- **Audit:** every change is written to the audit log.
- **Seeded promotions:** Christmas (1 to 26 December), New Year (27 December to 2 January), Halloween (25 to 31 October), and National days. All repeat every year and can be edited or deleted.
  - Eid, Diwali and Lunar New Year move every year, so admins set their dates each year.

## Data
- Migration `0046_site_promotions` adds the table `site_promotions` and the seeds. It is additive.

## Tests
- **Unit:** `tests/locale.test.ts` covers:
  - the country data (validated with `Intl`);
  - the region order;
  - locale date formats;
  - windows that wrap the new year;
  - national days;
  - promotion targeting, exclusion, priority, and link validation.
- **End to end:** `tests/e2e/promos.mjs` checks that:
  - an unknown visitor gets international settings;
  - a Brazilian browser gets BRL;
  - choosing Kenya sticks, shows KES and shows the Christmas banner;
  - an admin's Ghana-only promotion previews for Ghana and not for Kenya;
  - an outside link is refused.
- The payments, org-tickets, pay-per-view and experiences tests passed again after the change.

## Not done yet
- **UI translation:** pages are in English. Translating the interface needs a translation process for every string, and is a separate piece of work.
- **Time zones:** event times are entered and shown as server time. Showing them in each visitor's time zone is a follow-up.
- **Currencies without cents:** form amounts are converted to minor units by multiplying by 100 everywhere (`toCents`).
  - Formatting divides UGX amounts by 1 instead, so UGX prices entered through those forms would show 100 times too high. This issue predates this change.
  - Currencies such as JPY, KRW and XOF are stored in hundredths for now, the same way, so they stay consistent. A per-currency conversion should replace `toCents` before they go live.
- **Player Access Fund:** the fund still runs in ZMW, because the player plans it pays for are priced there. Pricing those plans by country would remove this.
