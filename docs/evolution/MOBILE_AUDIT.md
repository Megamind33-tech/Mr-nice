# Mobile audit

How it was checked: a Playwright script (run outside the repo) signs in as 8 roles (visitor, fan, player, club admin, brand, supplier, association, platform admin). For each role it visits every page that role can reach at 375×812 (phone size, touch, DPR 2) and records per page:

- horizontal overflow (document wider than the viewport)
- HTTP status 400 or higher
- uncaught JS or React errors
- tap targets smaller than 40×40 px (links inside running text excluded)
- text under 11 px
- form inputs under 16 px (iOS zooms the page when focusing these)
- errors in the server log during the run

## What changed

- Club site, channel and watch pages now read per-request data correctly (`await connection()`). This removed the server errors.
- The 3D kit preview mounts only after hydration, which fixes React #418.
- On phones:
  - all text inputs, selects and textareas are 16 px, so focusing one no longer zooms the page;
  - checkboxes and radios are 20 px;
  - the tap highlight and double-tap delay are removed.
- Larger tap areas on: the marketing mobile nav and footer, the club site footer, the report button, clip links, comment sort, and tabs.
- The smallest badge text went from 10 px to 11 px.
- Marketplace section tabs no longer wrap. On narrow screens they scroll sideways, like the dashboard tabs.

## Known and accepted

- `/feed` is a full-screen fixed player by design.
- The remaining "small target" flags are rows in lists and tables. Each row has enough spacing around it, and none of them are separate buttons.
- Long names in the screenshots come from generated test data.
