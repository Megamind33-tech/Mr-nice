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
- Designs are saved to the club account (below). Unsaved work is also kept in the browser (`localStorage`) so a tucked/untucked switch keeps your edits.
- Print panels are still exported from the studio in the club's browser (squad pack ZIP). Printers have no account, so they get the order, `sheet.csv` and the preview; storing the pack server-side for them is a later stage.
- Sizes are graded by approximate proportional factors; the 3D model is fitted on one size.
- Untucked fit is the earlier drape (hem at hip), not yet polished like the tucked waist.
- Crew, V-neck and long-sleeve templates: only the V-neck short sleeve exists. Each needs a new fitted model.
- A picture or print is drawn per fabric panel and clipped at seams.
- Procedural knit fabric, not a scanned one.


## Saved designs and orders (stage 2)

- **No migration.** A design is a `kit_designs` row with `engine = "jersey"`; the document and a small JPEG preview live in the existing `studio` jsonb (`{doc, preview}`), and the classic colour columns are filled so older pages still work.
- `src/lib/kit/jersey.ts` rebuilds every posted document field by field (whitelisted keys, bounded numbers, role-or-hex colours, listed fonts, at most 120 elements, 12 layers per part, 6 uploaded pictures of PNG/JPEG/WebP up to 700 KB; SVG is refused). The squad is never stored in a design; the order's lines own it.
- `POST /api/kit/jersey`, `GET`/`PUT /api/kit/jersey/[id]`: same-origin only, club owner or admin only. Passing `order` attaches the design to that club's **draft** order; a sent order keeps its frozen `designSnapshot` (now also a `JerseySnap`).
- `/kit-studio` forwards `design` and `order` to the studio (`gsn=1` shows **Save to club**). With an order, the squad loads from `lines.json` automatically and the order's design opens.
- Jerseys page cards for jersey designs show the stored preview and open the studio; the order sheet shows the preview, colours and an "Open in Jersey Studio" link while the order is a draft.

## Print files for the printer (stage 3)

- **Additive migration `0065_kit_print_pack`:** `kit_orders.print_pack_key`, `print_pack_bytes`, `print_pack_at` (nullable).
- From an order, the studio menu has **Send print files to this order**: it builds the squad pack ZIP in the browser and `PUT`s it to `/api/kit/<order>/pack.zip` (club owner or admin, same-origin, ZIP only, up to 600 MB, allowed until the order is ready; a new upload replaces the old file). The file goes to the app's file storage (disk, or S3-compatible when `S3_BUCKET` is set); `zip` was added to the allowed storage key types and `/media` never serves it.
- The printer downloads it with `GET /api/kit/<order>/pack.zip?t=<printer link>` (not for draft orders), shown on the order sheet for both sides.
- Limit: a reverse proxy in front of the app may cap upload size; raise it to at least 600 MB for this route. Panels are large PNGs, so export a few sizes at a time for big squads.

## Run on the app (stage 3 check)

`tests/e2e/jersey-order.mjs` runs the whole journey on a started app: a club saves a design in the studio, it shows on the Jerseys page, an order loads its squad, the club sends print files, and the printer downloads a 2.2 MB ZIP with their link (and is refused without it). Running it found a real bug, now fixed: the studio's defaults (kit, cloth, UI mode) were only set on an internal copy of the URL, so opened from the app with no parameters it loaded no garment and the pack held no panels. The defaults are now written to the URL, and both e2e scripts assert that the garment has its panels and the ZIP contains them.

## Crew neck and long sleeve shapes (stage 4)

- The studio now has eight pre-draped shirts: tucked or untucked, V-neck or crew neck, short or long sleeves (`kits/kit-<tucked|untucked>[-crew][-long].obj`). They share panel names, so every style, print, element, size, squad and export works on all of them. **Kit tab > Shirt shape** switches shape and keeps the design; a saved design remembers its shape (`neck`, `sleeves` in the design document, defaulting to V-neck and short for older designs).
- How they were made: the same cloth-fit used for the original shirt, with two edits to the shirt pattern. Crew neck: the front neckline curve is shallower and rounder (control points about 10 cm down at 6% in from each neck end, instead of 17 cm at the centre). Long sleeve: each sleeve panel is 0.43 m longer below the armpit, straight to the cuff. The tucked and untucked shirts are separate fits (shirt over shorts, shirt tucked in); the shorts and socks are unchanged.
- Known limits: the long sleeves hang a little wide and a few millimetres of seam gap remain (about 2 cm on some long-sleeve fits); the tucked crew-long fit is the loosest. Each shirt file is about 3 MB.

## Stage 5: mockup scenes

A **Mockup** tab in Jersey Studio renders the club's own design as a product picture.

- **Scenes:** studio grey, black silk, black and gold, cream drape, blue neon, club colour. Backdrops are drawn procedurally, so nothing third-party ships.
- **Shots:** front, three-quarter, crest, collar, sleeve cuff, back neck.
- **Display:** shirt only (mannequin, shorts, socks and cords hidden) and a hanger hook. Fabric finish: matte knit, satin, brushed (view-only, not saved in the design document).
- **Export:** 1600 x 2000 PNG per shot, or all six.
- **Limits:** the shirt keeps the mannequin's fitted shape, so a hung shirt is slimmer at the waist than a real one. Fabric textures for mesh, jacquard and satin sheen are not yet separate fabrics. No AI photo pass: it can warp crests and lettering.
- **Not yet built:** other garments (tee, hoodie, bomber, zip-polo) are a later stage.

## Stage 6: flat shirt model

The studio now opens on a **flat-laid shirt** (Shirt view) instead of a mannequin-shaped one. Full kit and On mannequin load the simulated kits as before, so the view switch reloads the model and keeps the design.

- **Build:** `flat-untucked[-crew][-long].obj` are made from the simulated kits. The front and back panels are laid out flat in pattern space, with a slight puff; the sleeves are rotated out, widened, flattened and sewn to the armhole. Shorts and socks load from one shared `flat-lower.obj` and are hidden in Shirt view, so print files still cover the whole kit.
- **Collar:** a flat rib collar follows the front and back necklines.
- **Boxy pattern (Stage 7):** the printed pattern itself is now boxy. The body panels' UV outline is narrowed at waist and hem to the chest width (factors up to ~1.09, v 0.21-0.30 blend). The flat models are built from those UVs, so the flat 3D equals the pattern. The Full kit and mannequin views still use the fitted 3D simulation with the boxy texture mapped on (up to ~9% stretch at the waist); a true boxy drape needs re-simulating the 8 kits. Decals saved near the waist shift slightly.


## Stage 7: lighting presets
- Mockup tab gains Lighting: Soft studio, Dramatic, Catalogue (key, fill, rim, environment and exposure per preset). Default is Soft studio. A fill light and a faint hemisphere light were added to the rig.
- **Limits:** none for lighting.

## Stage 8: fabric library
- Mockup tab gains Fabric: Performance knit, Mesh, Piqué, Satin, Woven (bomber). Each swaps the surface relief and the cloth response (roughness, sheen, relief strength). Finish (matte/satin/brushed) still stacks on top.
- **Limits:** relief only. Mesh shows dimples, not real see-through holes; colours and prints are unchanged. Differences between knit, mesh, piqué and woven are subtle except in close shots; satin is the clearest. The fabric is saved in the design document (`fabric`, additive, defaults to knit for older designs), restored on open and shown on the order sheet. It does not change the printed colours or files.