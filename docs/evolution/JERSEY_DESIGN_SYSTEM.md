# Jersey design system (Jersey Studio)

Stage: replaces the embedded Sportswear Studio as the default jersey designer. Additive: nothing was deleted.

## What it is
A browser 3D kit designer at `tournament-platform/public/jersey-studio/` (same origin as the app, so it can read an order's squad with the club's session). Opened by `/kit-studio` (and `?order=<kit order id>`).

- Real fitted kit on a mannequin, tucked or untucked, with the design carried across.
- 12 one-click styles, 30 patterns, 7 photo prints, layers (opacity, scale, blend, move, rotate), club colour roles (Main / Second / Trim).
- Free elements: name, number, text (15 fonts), lines, bands, colour blocks, stripe sets, uploaded pictures; sponsor and badge slots with guides.
- One design for every size (proportional grading) and every player (names and numbers come from the squad).
- Squad pack export: ZIP with shared panels once per size, one folder per player, `manifest.csv`, `design.json`; print panels at 6000 px per metre.

## What changed in the app
- `src/app/kit-studio/page.tsx`: the editor frame now opens the Jersey Studio. The old Sportswear Studio (`KIT_STUDIO_URL`, separate GPL-3.0 app, framed not copied) stays as the "Photo mockup" tab when it is connected, so nothing is lost.
- `src/app/api/kit/[id]/[file]/route.ts`: `lines.json` (surname, number, size, quantity only; same access rules as the other order files).
- `src/app/credits/page.tsx`: three.js, MakeHuman, the 15 fonts, FashionCraft lineage and the prints.
- `tests/e2e/jersey-studio.mjs`: loads the kit, applies a style, loads a squad and builds the ZIP.

## Licences and provenance (see `public/jersey-studio/ASSETS.md`)
Studio code: this repository's own, descended from the FashionCraft viewer (MIT, opopina). No code from the GPL Sportswear Studio was copied; only the owner's generated photo prints, OFL fonts, and ideas (names, lists). Mannequin: MakeHuman, CC0. three.js: MIT. **Owner to confirm** commercial terms of the Magnific-generated prints.

## Known limits (honest list)
- Designs live in the browser (`localStorage`) per device; they are not yet saved to the club's account or attached to an order.
- Sizes are graded by approximate proportional factors; the 3D model is fitted on one size.
- Untucked fit is the earlier drape (hem at hip), not yet polished like the tucked waist.
- Crew, V-neck and long-sleeve templates: only the V-neck short sleeve exists. Each needs a new fitted model.
- A picture or print is drawn per fabric panel and clipped at seams.
- Procedural knit fabric, not a scanned one.
