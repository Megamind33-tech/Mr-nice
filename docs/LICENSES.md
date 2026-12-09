# Asset & content licence register

Every asset, library and piece of content shipped in Little Genius must appear here **before** it is merged.

| Item | Where | Origin | Licence | Notes |
|---|---|---|---|---|
| Fruit, Pico, Mrs Marigold, basket, furniture, apple tree, avatars (SVG) | `web/index.html`, `web/js/art.js` | Drawn originally for this project | Project-owned | Original characters; no third-party artwork used |
| App icon | `web/icons/icon.svg` | Original | Project-owned | |
| Chimes | `web/js/audio.js` | Synthesised at runtime with WebAudio | Project-owned | No audio files |
| Narration | `web/js/audio.js` | Device speech synthesis (Web Speech API) | N/A — uses the device's own voice | Quality varies by device; see "Risks" in ARCHITECTURE.md |
| Curriculum text, story, rewards | `web/js/*.js` | Written originally | Project-owned | Learning *structure* (discover → learn → practise → apply → master) is generic pedagogy |
| JS runtime dependencies | — | **None** | — | Node ≥ 20 built-ins only; Playwright is used only by the optional E2E script |

## Rules
- **Little Monsters** (books, characters, illustrations, songs, audio, text, branding) must never be copied. Little Genius characters (Pico, Mrs Marigold) and content are original.
- Accepted licences for future assets: CC0, public domain, CC-BY (with attribution recorded here), OFL (fonts), MIT/Apache-2.0/BSD (code). Avoid CC-NC and CC-ND.
- History content (future): record the primary source for each fact and mark fiction explicitly in the data (`fact` vs `story`).

## Candidates investigated (not adopted yet)
See ARCHITECTURE.md → "Open-source evaluation". Nothing from these is bundled, so nothing needs registering until it is.
