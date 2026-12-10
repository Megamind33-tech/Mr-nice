# Release checklist — Google Play

Status legend: ✅ done in the repo · 👤 needs you

## Build (✅)
- Release App Bundle: `docs/store/build-release.sh` (signs with your upload key; see the script for the 3 environment variables).
- Signed with the upload key in `dist/release-key/` (✅ created) — **back it up somewhere safe now** (👤). Enrol in Play App Signing when you upload the first bundle (it is the default).
- Target SDK 35 (Android 15). ⚠️ Google raises the minimum target every August; if Play Console says API 36 is required, the fix is to move the project to a newer Godot (4.5+) export template and rebuild — about a day of work.
- Version: bump `version/code` (+1) and `version/name` in `godot/export_presets.cfg` for every upload.

## Play Console (👤)
1. Create a developer account at https://play.google.com/console ($25 one-time; identity verification can take a few days; new personal accounts must run a **closed test with at least 12 testers for 14 days** before they can publish to production).
2. Create app → name, default language, App, Free.
3. App content: privacy policy URL, ads = No, target audience (Ages 5 and under), content rating, data safety (`data-safety.md`), families declarations.
4. Store listing: copy from `store-listing.md`, upload graphics from `docs/store/graphics/`.
5. Monetise → Products → In-app products → Create product
   - Product ID: **`full_game`** (must match exactly)
   - Name: Full game · Description: Opens all 8 buildings · Price: e.g. 4.99 USD (Play converts to other currencies) → Activate.
   - Note: the product can only be created after a bundle containing the billing library has been uploaded (any track).
6. Testing → Closed testing → upload `little-genius-release.aab` → add testers (emails) → they install from the Play link.
7. Add your testers as **License testers** (Settings → License testing) so they can buy `full_game` without being charged.
8. After the closed test (12+ testers, 14 days), apply for production access, then Production → create release.

## Before production (👤, see `phone-test-plan.md`)
- Run the phone test plan on at least 3 real phones including one cheap one.
- Teacher review of the lessons (`teacher-review.html`).
- Optional: recorded voice (`voice-script.csv`).

## iPhone / iPad (👤, later)
Not built: an iOS export needs a Mac with Xcode and an Apple Developer account ($99/year). What changes:
- Godot 4.3 → Export → iOS preset (bundle id `app.littlegenius.game`), open the generated Xcode project, sign, archive, upload with Xcode.
- Payments: Apple requires its own In-App Purchase; `game/shop.gd` is written so a second backend (a StoreKit plugin exposing the same `LGBilling` signals) can be added without touching the game screens. Roughly 3–5 days of work with a Mac.
- App Store "Kids" category: same rules as here (no ads/analytics, parent gate before purchases) — already met.
- Screenshots: 6.7" and 12.9" sizes required.

## Recorded voice (👤 optional, biggest quality boost)
- `voice-script.csv` lists every spoken line (about 9,000 lines / 59,000 words — roughly 6–7 hours of narration), most-heard and free-area lines first.
- Record in batches: the first 1,000 lines (~4,600 words, under an hour) cover numbers, letters, names of pictures and the free buildings.
- Save each as OGG Vorbis named exactly as the `file` column, put them in `godot/voice/`, rebuild. Lines without a recording keep using the phone's voice.
- Rough cost: a professional voice actor charges by finished hour; budget $300–600 for the first batch, several thousand for everything.
