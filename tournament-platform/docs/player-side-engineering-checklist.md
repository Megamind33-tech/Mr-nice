# Player side: engineering checklist

Scope: the player only. Nothing here changes the club, fan, sponsor or federation sides. It records where the player
side connects to them, so those sides can be checked later in the same way.

How to use it: every line is a check with an ID. Tick `[x]` only when the check passes in the running app, not when the
code merely exists. Evidence is a file and line, or "not found" where I searched and found nothing.

**Status of every line below is from reading the code on branch `ccr-415fedad-gpj5jl` at the time of writing.
Nothing was clicked through in a browser as a player.** That gap is itself item T1.

---

## The honest answer: can a player use this system today?

**Partly.** A player can claim a profile, run a channel, see followers, clips tagged to them and their official match
record, take sponsorship offers, and manage an agent, merch and experiences. A player **cannot** see their own video
analysis anywhere in their studio: no ratings, no speed or distance, no training sessions, no key passes, no clips from
the analysis. The data exists and is correct, but it is only shown on the public profile (match numbers) and to club
staff. The player's own studio has no page for it and nothing tells them when new numbers arrive. So the strongest thing
we built does not yet reach the person it is for. That is the main finding.

---

## A. Going right (verified in code)

| ID | What works | Evidence |
|----|------------|----------|
| A1 | Claim flow is safe: invite token is hashed, expires, is single use, and an emailed invite only works for that email address | `src/app/actions/player.ts:31-49`, `src/app/claim/[token]/page.tsx` |
| A2 | Claiming an agency-added profile records the player's consent to that agency | `player.ts:43-46` |
| A3 | The studio is closed to non-players (redirects to login, then to `/me`) | `src/app/player/layout.tsx` |
| A4 | Public profile hides hidden players and under-18s without guardian consent for everyone, in one place | `getLeaderboard` where-clause in `src/lib/data.ts` |
| A5 | Match numbers reach the match card and profile automatically when a video finishes, no coach click | `analysis-sync.ts`, `analysis/worker/[id]/result/route.ts` |
| A6 | Training numbers never reach a public page; only the owner, club-wide staff, a one-team coach (own team) and the player's own account see them | `mayViewTraining`, `isPlayerAccount`, `mayShow` (tested) |
| A7 | Every rating part carries its evidence sentence and the parts add up to the rating | `player-rating.ts`, `tests/player-rating.test.ts` |
| A8 | Goalkeepers are rated from shot stopping, goals let in, clean sheet and use of the ball, not from running | `rateKeeper` |
| A9 | Disputed matches are excluded from a player's profile | `mayShow` |
| A10 | Player studio covers the commercial side: offers, packages, merch, experiences, earnings, payouts, Access Fund | `PlayerShell` nav |

## B. Going wrong now (verified, each is a real gap)

Severity: **S1** blocks the player getting value or breaks a promise, **S2** wrong or misleading, **S3** polish.

| ID | Sev | Problem | Evidence | What "fixed" means |
|----|-----|---------|----------|--------------------|
| B1 | S1 | **FIXED (page built at `/player/data`, not yet seen rendered as a player). Was: No player-studio page for analysis data.** The numbers built for the player are not reachable from `/player`. | `grep analysis` over `src/app/player`, `player-shell.tsx`, `player-studio.ts`: no matches | A "My game data" page in the studio: ratings per match, training kept apart, trend, evidence sentences |
| B2 | S1 | **FIXED by the same page, which does not depend on the public profile. Was: A hidden player, or an under-18 without guardian consent, can never see their own data.** `/players/[id]` returns 404 for them, and B1 means the studio has no page either. | `getPlayerById` → `getLeaderboard` filters; `players/[id]/page.tsx` calls `notFound()` | The studio page works for them, because it is their own data |
| B3 | S1 | **FIXED: one notification per player per video, the first time good numbers exist (not on re-syncs, not for held-back numbers); the database part is not unit-tested. Was: Nothing tells the player when new analysis lands.** `notifyUser` has no analysis kind and `analysis-sync` never calls it. | `src/lib/notify.ts:10`; no `notify` in `analysis-sync.ts` | Player gets one notification per processed match: "Your numbers from <match> are in", linking to B1 |
| B4 | S1 | **FIXED.** The system now finds each player's goals, shots, assists and key passes itself (stored per video, rebuilt whenever the numbers are) and lists them in My game data. They play through signed-in, player-only pages rather than public clips, so training moments cannot reach the fan feed. A moment appears once the figure is linked to the player, and re-appears correctly when the link changes. Unit-tested for who is credited; the database path and the rendered pages are not tested. Earlier version of this item was wrong: it relied on coach-made tags, and the key-pass tags carry no figure, so it would have shown nothing. | `analysis-moments.ts`, `analysis-sync.ts`, `getPlayerMoments` | Done |
| B5 | S1 | **Transfer leaks training.** `getPlayerAnalysis` filters training only by `playerId`, and "club staff" is judged against the player's *current* club. After a transfer the new club's staff can read the old club's training sessions. | `analysis-data.ts` `getPlayerAnalysis`; `mayViewTraining` uses `players.clubId` now | Training rows are scoped to the club that owns the job. A new club sees only its own training; the player always sees their own |
| B6 | S2 | **FIXED: the viewer shows a live chip ("2 of 14 not linked") that opens the list of unlinked figures with minutes, and the video list shows an amber badge. Unit-tested; the screens are not seen rendered. Was: A player gets no numbers unless a coach maps every figure to them.** Mapping is manual, per video. Unmapped player = no row, no rating, no profile, with no message to anyone. | `buildPublication` skips unlinked figures | Coach sees "7 of 14 figures not linked, these players get nothing" before finishing |
| B7 | S2 | **FIXED: the chip reads "Pick your team" and the list badge says so as soon as processing finishes. Same status as B6. Was: Same for the team pick.** Nothing is published until the coach picks which team is theirs. | `syncAnalysis` returns early without `ownTeam` | Same warning as B6, or auto-detect the side |
| B8 | S2 | **FIXED: My growth has a "From your match video" panel: match rating by match, the trend sentences, and a link to My game data. Matches only; training stays in My game data. Was: My growth does not include analysis.** It shows match record, tests, coach reports and audience, but no speed, distance or rating history. | `GrowthSections` has no analysis input | Growth gets the rating trend and the comparison across matches |
| B9 | S2 | **FIXED: My game data has "Think a number is wrong?" per match or session. The coach and owner are notified, answer from the squad ratings page, and the player is notified of the answer. One open question per row (database-enforced and tested). Screens and the actions are not tested; any club coach can answer any player's question, not only their own team's. Was: The player cannot see why a rating is what it is** in their own space, and cannot challenge a wrong one. | No page (B1); no dispute path in `actions/player.ts` | Evidence shown on B1, plus a "this is wrong" request that goes to the coach |
| B10 | S2 | **FIXED: Overview has a "Your game data" panel (latest and average rating, moments found, training sessions, open questions, or what is missing), and the empty-clips text points to it. Was: Profile completeness ignores the new data.** Overview's "Finish your channel" checklist has five steps and none involves analysis or data. | `src/app/player/page.tsx:27` | Add "Your first match numbers are in" as a state, not a task |
| B11 | **DECIDED: coach and club tools use the dark control-room theme; the player studio and public pages use the light theme. A player never sees the dark screens (those are staff-only), so there is no crossover. Written here as the rule.** S3 | Studio uses a light theme; the analysis screens use the dark control-room theme. A player moving between them meets two design systems. | `player-shell`, `dashboard/analysis` | Decide one rule: coach tools dark, player and public light, and write it down |

## C. Could go wrong (not broken today, will break under real use)

| ID | Risk | Why it is likely | Guard to add |
|----|------|------------------|--------------|
| C1 | **PARTLY GUARDED: ball actions are left out below 35% ball visibility, and a "Ball tracking" note shows beside any rating under 70%; ratings are still untuned. Risk: A wrong rating is public and hurts a young player.** The ball detector is weak (about 54% recall). Passes, shots and key passes are missed, so some ratings are low for reasons that are not the player's fault. | Verified on test footage that the ball is mostly missing | Show a "ball tracking quality" note beside every rating; withhold ball parts when coverage is low; never show a rating publicly without it |
| C2 | **FIXED: a player linked to two figures gets their time, distance and counts added (top speed is the best of the two). The coach warning now says so. Test T6.** **Two figures, one player.** If a player is mapped twice, the first figure wins and the rest of their time is silently dropped. | `seen` set in `buildPublication` | Merge the two figures' time and distance, or warn |
| C3 | **STILL PARTLY GUARDED: the viewer now has a "Show me where" button that jumps the video to the first moment the selected figure is seen, with the figure highlighted, before the coach links it. No cropped thumbnail beside the name.** **PARTLY GUARDED: a goalkeeper figure linked to an outfield player, or the reverse, is held back. Still open: no sample frame shown next to the name. Risk: A figure is mapped to the wrong player.** One click error puts another player's speed on someone's profile, and it is then public. | Manual mapping, no confirm step | Show the sample frame next to the name; show "re-check" when numbers look implausible (top speed over 37 km/h, distance over 14 km) |
| C4 | **GUARDED: top speed over 38 km/h, over 190 m/min, or over 16 km are held back, never public, never averaged in; the squad page shows how many were held back. Risk was: Implausible numbers publish.** Tracking glitches produce 45 km/h sprints or 20 km in a match. No sanity limit exists. | None in `extractMetrics` | Clamp or flag outliers, mark the match "needs review" instead of publishing |
| C5 | **FIXED: My game data has "Download everything measured about me" (JSON) and "Erase my video numbers" (type erase). Erasing removes the rows, moments and questions and unlinks the player from the club's videos so a re-save cannot bring them back. The club keeps its video files.** **A player leaves the platform and wants their data gone.** Match numbers sit on the match card and on other players' profiles. | Rows cascade on player delete, but no export or erasure flow was found | Export and delete on the player's request, with the rule written down |
| C6 | **VERIFIED AND TESTED: names on `/report`, clip and playlist links are resolved at page load from the player's current hidden and consent state, and match numbers read the same live rule (`publicOk`), so withdrawing consent hides both at once. Under-18s without consent appear as a shirt number only. Test T4.** **Under-18 data.** Match numbers are shown once guardian consent is true. Consent can be withdrawn later; the numbers are re-read live so they disappear, but any shared link already sent (clip, playlist, report) keeps working. | Token pages resolve names at render time; I did not verify that the numbers on `/report/[token]` are re-checked against consent too | Revoking consent also revokes that player's tokens |
| C7 | **PARTLY FIXED: the built-in benchmark is for adult men. A player under 18, or registered to a women's or age-group side, is no longer rated against it when fewer than 4 teammates were measured; they get no rating and the reason says why. Real benchmarks per group still need real data.** **Rating is compared with teammates when 4 or more exist, otherwise a general benchmark.** A women's or youth team is judged against an adult male benchmark. | `BENCH` is one fixed table | Benchmarks per age group and sport, or hide the benchmark rating |
| C8 | **FIXED: two videos of one match no longer count a player twice. The newest ready video of the match is the one that counts; older ones are cleared and the coach list says so.** **A player with two videos of the same match** (two cameras, or a re-upload) gets double counted. | Unique key is job + player, not match + player | One row per match per player, newest wins |
| C9 | **FIXED: every sync records its result on the job. A failure shows a red "did not reach the players" line on the video list; a superseded video says why.** **Sync failure is silent.** `syncAnalysis` never throws, so a failed publish looks like success. | By design | Record last sync result on the job and show it to the coach |
| C10 | **PARTLY FIXED: indexes on player, match and job already existed; the squad ratings read is now capped to the newest 3,000 rows. Not load-tested at federation size.** **Slow pages.** The squad query and profile read every stat row for a club each time. Fine at 30 players, not at 3,000 rows per club. | No pagination or cache | Index review and a limit before a federation-sized club |
| C11 | **FIXED enough: browser run (T1), access test (T2), consent test (T4), double-mapping test (T6). T3 was seen once in the browser, not as an automated test.** **No test covers the player's own journey.** Claim, sign in, see data, receive a notification. | `tests/` has `player*.test.ts` but none for the studio pages or the access rules | T1 to T4 below |

## D. Might cost us (money, trust, time)

| ID | Cost | Detail | Mitigation |
|----|------|--------|------------|
| D1 | **Trust** | One public wrong rating of a teenager is the end of that family's use of the product. | C1, C3, C4 are the priority, ahead of any new feature |
| D2 | **PARTLY DONE: the claim page now shows a written data-use statement and the claim records `data_terms_at`. A lawyer still has to check the wording per country; the guardian's own consent record for under-18s is still the single flag.** **Legal** | Processing performance data of minors needs a lawful basis in the player's country. The consent flag is the only control today. | Written data-use statement shown at claim; record what the guardian agreed to and when |
| D3 | **DOCUMENTED AND GATED: `docs/analysis-licences-and-rights.md` lists every licence. The detector dataset is CC BY 4.0 and the credit now shows on the analysis page. Every upload needs a "I have the right to film and analyse this match" tick, stored with its time. Still needs a person: confirm the dataset's source images are licensable and check the SigLIP checkpoint licence before a commercial launch.** **Licence** | RF-DETR weights are Apache-2.0 but the training dataset's licence and the rights to match footage are unconfirmed. | Confirm dataset licence and get footage rights from the club before commercial use |
| D4 | **MEASURING, NOT YET MEASURED: each job now records worker time per stage and the match length, and the analysis page shows video minutes this month and how many times the video length processing took. `ANALYSIS_GPU_USD_PER_HOUR` turns that into a cost, and `ANALYSIS_MONTHLY_VIDEO_MINUTES` is a per-club monthly cap enforced at upload. The first real GPU run gives the actual number.** **Compute** | No GPU in this environment. Real match video needs a GPU worker, billed per hour. Cost per match is unmeasured. | Measure minutes of GPU per match minute; set a per-club monthly cap |
| D5 | **DONE, 365 DAYS UNTIL YOU CHOOSE: `ANALYSIS_VIDEO_RETENTION_DAYS` (default 365, minimum 30). A daily call to `/api/cron/analysis-retention` (needs `CRON_SECRET`, like billing) warns the club and coaches 30 days before, then deletes the video file and keeps the numbers. Moment, clip and playlist pages say the video was deleted instead of showing a broken player. The scheduler entry still has to be added where the other cron calls are configured.** **Storage** | Full-match video plus frames per job. Never deleted. | Retention rule: keep the numbers, expire the video after N days |
| D6 | **Support load** | Every wrong or missing rating becomes a support request until B6, B7, B9 exist. | The warnings and the "this is wrong" path |
| D7 | **PARTLY DONE: the analysis page now says it is built for football and that passes, shots and ratings should not be trusted for other sports. The pipeline has no sport field yet, so it cannot switch parts off per sport.** **Inconsistency across sports** | The user's aim is every sport. The detector, ratings and benchmarks are football only. Running metrics are generic; ball metrics are not. | Mark non-football as "movement only" instead of showing football parts |
| D8 | **TOOL BUILT, DATA STILL NEEDED: coaches can enter their own 1 to 10 rating on the squad ratings page (the system rating stays hidden until they rate, so it does not anchor them). Once 30 are in it shows correlation, average gap, share within one point and a verdict: good, biased, weak or too few. Needs about 10 real matches rated by coaches; weights are untuned until then.** **Rework** | Weights, benchmarks and goalkeeper scoring are my own picks and were never tuned against coach opinion. | Compare to coach ratings on 10 real matches before publishing widely |

---

## E. The engineering questions, per layer

Each question has the current answer and a box. A box is ticked only when the answer is "yes" in the running app.

### E1. Connection: does everything lead somewhere?

- [x] Can a player reach their own data from the studio in two clicks? **Yes, "My game data" in the studio menu (page not yet seen rendered as a player).**
- [~] Does every number on a screen link to its evidence (the clip or the frame)? **Partly: key moments link to playable clips on My game data; rating parts are still sentences.**
- [x] Does the match card link to each player, and the player to the match? **Yes for the profile and match card.**
- [x] Does a new analysis create a notification, a clip, and a profile update, in that order? **Profile update, notification and moments, yes (B3, B4). Not public clips, by design.**
- [~] Does a sponsor, agent or scout see the same verified numbers the player sees? **No, by decision: out of scope for the player side. Offers, agents and scouting never read analysis data.** (Out of scope now; recorded for the next side.)
- [x] Does a federation registration or a transfer carry the player's history? **Match numbers follow the player; training stays with the club that recorded it (B5, test T2).**
- [x] Is there any dead end: (fixed by B4, moments are found by the system) a button that leads to an empty page? **Overview "Your best clips" shows "Ask them to tag you" even when the club has uploaded video with their key passes (B4).**

### E2. Data

- [x] Is each number traceable to a source video and a time? **Yes for moments (start and end stored); the rating rows keep job and figure.**
- [x] Are units fixed and labelled (km/h, m, minutes)? **Yes.**
- [x] Is there one source of truth for who a figure is? **Yes (job mapping), entered by hand with warnings (B6, C3).
- [x] Are outliers rejected? **Yes (C4), held back for a check.**
- [x] Can a row be re-computed from the original analysis? **Yes: sync rebuilds from the stored document.**
- [x] Is a duplicate video handled? **Yes (C8).**

### E3. Privacy and consent

- [x] Public pages respect hidden and under-18 rules everywhere. **Yes: profile, match card, report and playlist links (C6, test T4).**
- [x] Training cannot be read by anyone outside the right club. **Yes, tested (B5).**
- [x] The player controls what is public. **Yes: a switch on My game data (the club still sees the numbers).**
- [x] The player can export or delete their data. **Yes (C5).**
- [x] Consent withdrawal revokes already-sent links. **Yes: names and numbers are re-checked on every view (C6).**

### E4. Design system

- [x] The player studio and the player's data page use one visual language. **Yes: both light. Dark is for staff tools only (B11).**
- [x] Empty, loading, error and partial states exist for the data page. **Yes: empty and held-back states; seen in the browser.**
- [x] Mobile layout works at 375 px, where most players will look. **Checked at 390 px in the browser run.**
- [~] Contrast and focus meet the project's accessibility rule. **My game data: every visible text passes 4.5:1 by a computed check at 390 px. The dark coach screens were not audited.**
- [x] Words a player understands: "rating", "sprint", "key pass" explained once, on the page. **Yes: a short glossary on My game data.**

### E5. Operations

- [x] A failed sync is visible. **Yes (C9).**
- [x] A stuck job is visible to the coach. **Yes (status labels).**
- [~] Cost per match is known. **Measured per job from now on; first real GPU run gives the number (D4).**
- [~] A bad rating can be rolled back. **Editing the mapping or moments re-syncs. There is no audit trail of who changed what.**
- [x] The e2e test and a production build were run after the latest change. **Yes: production build passes (it had been failing on three routes: `/builder-frame`, `/preset-preview/[id]`, `/clip/[token]`, fixed with `instant = false`), 287 unit tests pass, and the browser checks for export, erase and the privacy switch pass.**

### E6. Tests to add (player side)

- [x] T1. Browser run done (real browser, seeded club): coach viewer readiness chip, claim, studio, My game data, question and answer, public pages, hidden player (B2), claim notification, 390 px mobile. Found and fixed: nested `<main>` on the ratings page, matches and training averaged together on the player page, no reason shown for a missing rating, no notification for players who claim after the sync, and /player/growth overflowing sideways on phones (grid column sizing). Script: `tests/e2e/player-data-seed.mjs`. Not covered: a real ball track, so keeper ratings are untested in the browser.
- [x] T2. Access test: player A cannot see player B's training; after a transfer the new club cannot see old training (B5).
- [~] T3. Notification: seen in the browser run (one notification per player, one more on claim). No automated test, because the sync is server-only.
- [x] T4. Consent test: revoking guardian consent hides the player's numbers on every public link.
- [x] T5. Plausibility test: a 52 km/h sprint is flagged and not published.
- [x] T6. Double-mapping test: two figures mapped to one player merge, not drop.

---

## F. Order of work (proposed, nothing started)

1. **B5** fix the transfer leak first. It is a privacy fault, and small.
2. **B1 + B2** the player's own "My game data" page, so the data reaches its owner, including hidden and minor players.
3. **B3** the notification that sends them there.
4. **C1, C3, C4** quality guards, before any rating is shown to more people.
5. **B4** analysis clips into "My clips".
6. **B6, B7** the warnings to the coach, so players are not silently left out.
7. **B8, B9, B10** growth, challenge path, overview.
8. T1 to T6 alongside each step, not after.

Everything in section A should be re-checked after each step, so a fix does not break something that works.
