# Unified GSN Kit Studio — Experimental Build Plan

## Scope

This experiment upgrades the existing GSN kit designer in the `Mr-nice` application. It does not replace the GSN platform, create a second kit system, or modify the separate `sportswear-studio` repository.

The implementation branch is `experiment/unified-sportswear-engine`, based on `main`.

## Source projects reviewed

- GSN: `tournament-platform/` in this repository. The feature-preservation matrix records the existing kit designer at `/dashboard/kit/studio/*`, backed by `src/lib/kit`, `actions/kit.ts`, and the `kit_designs` data. It also records working kit print orders and printer workflows.
- Okarin Kit Editor: the separate `sportswear-studio` repository. Its documented strengths include a 2D/3D synchronized editor, grouped shirt/shorts/socks layers, pattern and object transforms, logo/text tools, template handling, undo/redo, autosave, and export.

## Non-negotiable preservation rules

1. Keep GSN accounts, workspaces, club and player permissions, kit designs, saved projects, printer orders, and existing routes working.
2. Do not replace the existing GSN kit data model or print-order workflow with Okarin/PES-specific data structures.
3. Keep the existing 2D and 3D rendering capabilities. Improve the editor shell and interaction model around them.
4. Keep the experiment isolated on this branch. Do not merge to `main` or write to `sportswear-studio`.
5. Do not copy Okarin code, templates, PES geometry, fonts, models, or other assets into GSN without checking the GPL-3.0 and third-party asset terms. Prefer a clean implementation of compatible interaction patterns unless the licensing implications are explicitly accepted.

## Proposed unified studio

### 1. Professional workspace shell
- A focused editor workspace with a compact top command bar, left asset/layer rail, central 2D canvas, right properties inspector, and a switchable 3D preview.
- Keep the GSN visual identity and responsive behavior; avoid a generic AI-dashboard aesthetic.
- Provide clear save state, undo/redo, zoom, preview, and export actions.

### 2. Garment and kit structure
- Organize editable parts around GSN kit concepts: shirt, shorts, socks, and accessories.
- Support colour, trim, pattern, logo, text, number, and player-name layers where the existing renderer and schema allow them.
- Use reusable layer operations: select, reorder, group, hide/show, lock, duplicate, delete, and transform.

### 3. 2D/3D synchronization
- Preserve one canonical design state consumed by both the 2D editor and 3D preview.
- Changes in colour, pattern, logo, text, and placement must update both views consistently.
- Keep export output generated from the same canonical state to avoid preview/export mismatches.

### 4. Asset and template workflow
- Improve the GSN asset picker for club crests, sponsor marks, numbers, fonts, patterns, and approved templates.
- Keep uploaded assets scoped to the correct club/workspace and enforce existing permissions.
- Do not bundle third-party artwork or game-specific templates without rights.

### 5. Save, version, and production workflow
- Preserve existing save/load behavior and kit design ownership.
- Add autosave or version history only after confirming current persistence semantics and avoiding duplicate writes.
- Preserve the existing print-order handoff and printer portal.
- Export production-ready files only where the existing GSN pipeline supports the format; label unsupported formats clearly.

## Build sequence and acceptance gates

1. **Baseline audit:** inspect the current kit routes, components, renderers, schema, actions, tests, and existing working-tree/branch changes before editing.
2. **Interaction shell:** implement the improved workspace layout without changing the design schema or renderer.
3. **Layer and inspector parity:** improve layer organization and contextual properties while retaining existing capabilities.
4. **2D/3D parity:** verify synchronized state, garment part selection, transforms, and rendering.
5. **Persistence and production:** verify save/load, exports, and print-order continuity.
6. **Regression:** run the existing kit tests, application build, and relevant browser journeys; document any missing credentials or hardware-dependent checks.

## Acceptance criteria

- Existing GSN kit designs remain readable and editable.
- Existing kit print orders and printer workflows still work.
- The 2D canvas and 3D preview represent the same design state.
- Core editing actions are discoverable and consistent.
- No existing GSN feature is removed or silently downgraded.
- The branch can be compared with `main` and reviewed without merging.

## Current status

Branch created from `main`. This document records the implementation contract and build gates. No application source files have been changed yet.
