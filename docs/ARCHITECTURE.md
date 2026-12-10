# Little Genius — architecture (Phase 1 audit + decisions)

## Phase 1 audit
**Inspected:** the repository at start held an unrelated Rust project (a gambling-site DNS blocker: ~64 files, ~10 commits). On the owner's instruction it was deleted from the working tree. It is **not** part of Little Genius; it remains in git history (`git log` before the "Little Genius" commit) if it is ever needed. There was no existing Little Genius code, game engine, backend or content to reuse, so nothing was preserved.

## Decision: zero-dependency, offline-first web app
| Need | Choice | Why |
|---|---|---|
| Child client | Static ES-module JS + inline SVG, installable PWA with a service worker | Runs in any modern browser incl. low-end Android; no build step; tiny payload; works offline |
| Learning logic | Pure functions (`curriculum`, `mastery`, `awards`, `world`, `state`) | Unit-testable, shared by client and (later) server-side reporting |
| Persistence | Append-only **event log** per child (`state.js`), derived state by replay | Offline play + multi-device sync becomes a set-union merge: no conflicts, no lost progress |
| Backend | `server/server.js` (Node built-ins): parent accounts (scrypt), child profiles, event sync, delete-my-data | Small, testable stand-in implementing the HTTP contract in `store.js` (`httpClient`) |

### Open-source evaluation
- **Godot** (3D worlds): the right tool for the *stylised-3D* target, but a large step (export size/perf on low-end Android must be measured) — **deferred**. The `world`/`curriculum`/`mastery` logic is engine-independent: a Godot client can reuse the same event/sync API. *Today's visuals are lit 2D SVG, not 3D.*
- **Appwrite** (accounts, storage): good candidate for production hosting. `server/server.js` documents the contract to port; not adopted yet so we don't add an operational dependency we haven't been able to test here.
- **H5P / Lumi**: useful for later quiz-style content; the core journeys here are bespoke interactions, so no fit yet.
- **Twine**: suitable for branching stories in English/History Town (Phase 6).
- **Blender**: needed once a 3D client exists.

## Data model
- `Child` { id, name, ageBand, settings{voice, sessionMinutes}, updatedTs } — server copy is account-owned.
- `Event` { id, childId, ts, type, … } — types: `identity`, `attempt` {skillId, context: practise|apply, expected, answer, correct, hints}, `journey` {journeyId, skillId, step}, `award` {awardId, evidence}, `place` {slot, itemId}.
- Derived (never stored): skill status, mastery, awards held, placements, world unlocks, parent report.

## Learning engine
- Sequence: `curriculum.js` (Counting to 3 → 5 → 10 with prerequisites).
- Journey phases: DISCOVER (once) → LEARN → PRACTISE → APPLY → MASTER, per skill.
- **Mastery** = ≥4 of the last 5 practice answers correct *with no help* **and** one shopping mission completed *with no help*. Time spent, taps and helped answers never count.
- **Adaptive**: 2 wrong in a row → smaller numbers + guided counting; 3 unaided right → numbers from the top of the range; no immediate repeats. After 10 questions without readiness the child is offered "watch Pico again".
- **Never a dead end**: MASTER returns *next skill*, *complete* or *reinforce* (guided counting if errors are off-by-one, otherwise more practice). No failure screens; wrong answers get a gentle nudge and a "count together" step.
- **Phase 4 additions**
  - *Ability estimate* (`abilityEstimate`): smoothed 0–1 score per skill (unaided right = 1, helped right = ½, wrong = 0). Feeds difficulty and the parent's "confidence" label.
  - *Two difficulty dimensions*: number size **and** layout. Counting starts in a tidy row; objects are **scattered** only after two unaided answers in a row, ability ≥ 0.7 and no off-by-one slip in the last 5. Any support episode returns to a tidy row.
  - *Spaced review* (`review.js`): once a skill is mastered, a 3-question warm-up is due after 1, 3, 7, 14, 30 days. Pass (2 of 3 unaided) → longer interval; fail → back to 1 day plus a "practise it again" offer. Early or incomplete reviews don't move the schedule. **A slip never revokes mastery, certificates or unlocks** — it only triggers reinforcement. The warm-up runs at the start of a Fruit Market visit, once per visit.
  - *Good Memory trophy*: awarded only for a genuinely passed review after the delay.
  - Review attempts shape adaptive difficulty but are excluded from the mastery window.
- Tracked: attempts, hints, misconceptions (off-by-one vs other), mastered skills, readiness (`currentSkill`).

## World & home
- `world.js`: 5 towns, 11 buildings. Only **Fruit Market** has content; others are honestly labelled "coming soon" and unlock from mastery.
- Home: Achievement Gallery, Knowledge Library, Collection Room, Memory Wall, My Space (placeable furniture), Garden. Every item is an `award` with stored evidence and a plain-language meaning; unearned slots say what earns them.

## Child safety & privacy (built in)
No ads, chat, purchases, leaderboards, streaks or timers pressuring the child. Parent area behind an arithmetic gate; accounts need explicit parental consent; only a first name/nickname is stored; login throttling; passwords scrypt-hashed; tokens stored hashed; parents can delete a child and all data (client + server); one parent can't reach another's children (tested). Optional rest reminder.

## Known limitations / risks
- Visuals are stylised 2D SVG; the "sophisticated 3D with realistic simulation" target is **not** met yet (needs Godot/Blender pipeline + art).
- Narration uses device TTS (quality varies; no recorded voice). Chimes are synthesised.
- Only maths counting (1–10) is built. Other towns are structure only.
- Server stores JSON on disk (fine for dev; use a real database/Appwrite for production). No email verification or password reset. The arithmetic gate is a deterrent, not security; a parent session token is kept in the device's localStorage.
- Review timing uses the device clock; a wrong clock can make reviews come early/late (early reviews are ignored by design). Intervals are sensible defaults from spaced-repetition practice, **not yet tuned on real children's data**.
- Only one activity type (counting) exists, so adaptivity is exercised on a narrow skill set; shapes, comparing, number recognition and adding are the next curriculum steps.
- Not yet verified: performance/memory on real low-end Android, screen-reader audit, multi-device UI flow in browsers (sync is verified at API/store level), speech on real devices.
- The ordinary "child makes a profile" path requires a parent (by design for 3–5).

## Godot 3D client (`godot/`)

A walkable 3D world (Godot 4.3, GL Compatibility renderer, GDScript, no external assets). The learning rules are a **port** of the JS engine (`core/*.gd` ↔ `web/js/*.js`) and are kept honest by golden-fixture parity tests: `scripts/gen_fixtures.mjs` simulates 140 children through the JS engine and the Godot tests assert identical results (~65k checks).

- Town: plaza, Fruit Market, child's home, locked/scaffolded future towns (Bank, Workshop, Clock Tower) and four gates. Click-to-move, joystick, companion Pico.
- Maths journey is played in 3D at the market (discover → learn → practise → apply → master → review).
- Home interior: gallery, library, collection, memory wall, garden; unearned items shown as "?" ghosts; tap an item to see the evidence for how it was earned.
- State is the same append-only event log as the web app; `core/sync_client.gd` talks to `server/server.js` (verified live with `LG_TEST_SERVER`).

Run tests: `godot --headless --path godot --import --quit` then `godot --headless --path godot --script res://tests/run_tests.gd` (set `LG_TEST_SERVER=http://localhost:8080` with the server running to include live sync checks).
Screenshots: `xvfb-run godot --path godot --rendering-driver opengl3 res://tests/visual/play.tscn` (writes to `$LG_SHOT_DIR`, default `/tmp/lg-shots/`).

### Lessons beyond counting (Godot): Art Studio, Museum, Health Clinic
Data-driven (`core/lessons.gd`), played by `core/lesson_model.gd`, drawn by `game/lesson_view.gd`. They reuse the same mastery rule (>=4 of last 5 unaided + one unaided apply mission; helped answers never count) and the same adaptivity (2 wrong -> 2 choices and easiest items; 3 unaided -> harder items; never the same item twice in a row).

| Building | Skills (each: learn -> practise -> apply mission -> master) | Apply mission |
|---|---|---|
| Art Studio (open from start) | Red/blue/yellow; More colours; Mixing colours | Paint the house picture as asked (judged) |
| Museum (needs "Counting to 3") | Long ago and today; Before and after | Tap everything from long ago / put a plant's life in order |
| Health Clinic (needs "Red, blue and yellow") | Healthy food; Keeping clean; Sleep, water and play | Fill the lunchbox / wash-your-hands order / things that keep us healthy |

- **Drawing and painting**: free drawing (finger/mouse, 11 colours, 3 brush sizes, undo/clear) and free painting of the house picture. "Save to my wall" stores a `creation` event (vector strokes / region fills, not a bitmap), which syncs like every other event and shows in the **My Art** frames at home (latest two; tap to view big). Creations are never marked or scored.
- **Rewards**: one rosette per lesson skill on the home **Wonder Wall**, awarded only by demonstrated mastery with deterministic ids (no duplicates across devices).
- Pictures are drawn in code (`game/pic.gd`), no image assets, so no new licences.
- The web client still teaches counting only; it ignores lesson events safely (the Market Helper trophy is maths-only in both clients).
- **Spaced review**: same schedule as counting (1/3/7/14/30 days, 3-question warm-up, pass = 2+ unaided). Opening a building with a due skill starts with a "Memory check"; answers are stored as `review` attempts. A slip resets the schedule gently and never removes mastery, badges or unlocks. The Fruit Market warm-up only ever picks counting skills.
- **Parent report**: the Godot parent panel and the web parent report both list every lesson skill (status, answers, unaided count, mission done, memory-check state) grouped by building, plus the number of saved drawings/paintings. The web app only *reports* lessons (`web/js/lessons-report.js`, keep in sync with `godot/core/lessons.gd`); it does not teach them.
- **Content pipeline** (`node content-src/build.mjs`): curriculum of about 2,150 distinct levels across 8 buildings and 27 tracks (maths, shapes, time, letters, sounds, reading, rhymes, science, history, health, colours, music/art), written to `web/content/` and `godot/content/` (manifest, per-track JSON, Twemoji PNGs). Validator enforces unique ids, >=9 items/level, distinct distractors, existing images. Most levels are generated from templates; 87 are hand-written stories and real-life situations (`content-src/handmade.mjs`, `handmade2.mjs`, marked `hand: true`) placed between generated steps. The build drops generated levels when 60% or more of their questions already appeared in an earlier level of the same track (about 1,360 such near-repeats). Pictures in `content-src/_art/` (rendered from the project's Blender models by `godot/tools/render_icons.gd`) replace the Twemoji picture with the same code.
- Both clients play the same content: building -> track -> level, adaptive practice, challenge, spaced review, unit badges. Godot needs `godot --headless --path godot --import --quit` once before running (the `.import` files are gitignored).
- Web finger-drawing pad saves a `creation` event and image locally.
- Not verified: no physical Android phone was available. Finger drawing, TTS and performance are tested only via Chromium touch emulation (Pixel 5 profile) and headless measurements.

### Godot client: not yet verified / limitations
- Never run on a real Android device; no Android/Web export done (no templates/SDK here). Performance and memory on low-end phones are unmeasured (draw calls reduced by static batching).
- Touch input, TTS voice and audio output are untested on real hardware (headless/xvfb only).
- Visuals are stylised procedural primitives, not artist-made assets; the "realistic simulation" target is not met. Only Maths Town / Fruit Market is built; other towns are locked placeholders.
- Procedural cobble texture is generated at startup in GDScript; may be slow on low-end phones (bake to PNG).

## Android build (verified to build, NOT verified on a device)
- `godot/export_presets.cfg` has an arm64-v8a + x86_64 debug preset (min SDK 21). Prereqs: Godot 4.3 Android export templates, JDK 17, Android SDK (platform 34, build-tools 34.0.0, NDK 23.2.8568313), a debug keystore in Godot editor settings.
- `godot --headless --path godot --import --quit && godot --headless --path godot --export-debug Android lg.apk` produced a signed ~50 MB APK (`apksigner verify` OK; package `app.littlegenius.game`, all levels bundled).
- No KVM/emulator and no phone here, so the APK was never installed or launched. Finger drawing, TTS and real-device frame rate remain unverified. Desktop proxy: loading all 3,429 levels (before near-repeats were removed) takes ~0.26 s, ~105 MB static memory (headless).
