# Little Genius
*A world of discovery. A lifetime of learning.* An interactive learning universe for children aged 3–5.

**What works today:** child profiles with a permanent home (achievement gallery, library, collection, memory wall, room & garden), the companion Pico, a connected world map with mastery-based unlocking, and one complete learning journey — **Mrs Marigold's Fruit Market** (counting 1→10: discover, learn, practise, shopping mission, mastery check) with an adaptive engine, parent area (account, child profiles, learning reports, settings, delete data), offline play and multi-device sync.
**Not yet:** 3D visuals, other towns' content, recorded voices — see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

```bash
npm start            # http://localhost:8080  (Node >= 20, no dependencies)
npm test             # unit + store + server/sync tests
NODE_PATH=$(npm root -g) node tests/e2e/journey.e2e.cjs   # optional browser E2E (Playwright)
```
Children are added from **🔒 Grown-ups** (answer the gate sum). Sign in there to sync across devices; without an account progress stays on the device.

Docs: [architecture & audit](docs/ARCHITECTURE.md) · [licence register](docs/LICENSES.md)

## Godot 3D client
`godot/` holds the walkable 3D world (Godot 4.3). Open it with Godot, or see `docs/ARCHITECTURE.md` → "Godot 3D client" for tests, screenshots and the honest list of what is and isn't verified.

**New in the Godot client:** Art Studio (colours, painting, free drawing), Museum (history) and Health Clinic - see `docs/ARCHITECTURE.md`.
