# Lumio Design Studio (vendored, adapted)

This directory is a fork of the editor from **Lumio Design Studio**,
<https://github.com/vipinyadav01/lumio-design-studio>, commit `3a8034c`.

Copyright (c) 2026 Vipin Yadav. Used under the MIT License; the full text is in
[`LICENSE`](./LICENSE) and must stay with this code.

## What changed here

- Imports moved to `@/vendor/lumio/...`.
- Uploads go to this app's `/api/images` and are served from `/media/<key>`.
- Removed: Lumio's own templates, brand kit, AI, history, share, presence, project
  import/export, background removal and bulk export (CSV/ZIP).
- `Editor` takes host-supplied panels, save callback, header actions and size presets,
  so the ticket studio (`src/components/ticket-studio`) can add ticket fields, the QR
  code, club branding and publishing.
- Fonts: a ticket-oriented set served by Fontsource; a `maxLines` property on text.
