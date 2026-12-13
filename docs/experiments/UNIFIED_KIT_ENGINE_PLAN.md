# GSN-Owned Kit Studio — Experimental Architecture

## Decision (restore the agreed direction)

The target architecture is:

**FormFabric's web application structure + FashionCraft's garment-engine capabilities + a GSN-owned interface.**

This is the approved direction for this experiment. Okarin Kit Editor is not the architecture baseline and must not displace this decision.

## What each project contributes

### FormFabric — application structure reference
Study and selectively adapt the web-application organization and workflow patterns that make a browser-based garment-design product usable: project/workspace organization, editor navigation, asset and design management, and the overall application flow.

Do not copy its branding or present its UI as GSN's. GSN owns the product experience, routes, permissions, data, design system, and customer workflows.

### FashionCraft — garment-engine capability reference
Study and selectively implement the garment-production capabilities: pattern drafting, sewing relationships, cloth simulation, avatar dressing, and production-oriented exports such as GLB/FBX/DXF where technically appropriate.

FashionCraft was identified as MIT-licensed but early alpha. Treat it as a capability/reference and potential production-tool integration, not an assumed stable runtime dependency. Validate its current maturity, interfaces, dependencies, and licence before adopting code.

### GSN — product, interface, and system of record
GSN owns:
- The user experience and visual design.
- Club, team, player, sponsor, supplier and printer workflows.
- Authentication, workspace/role permissions and tenancy.
- Canonical garment/design records and asset ownership.
- Saved designs, revisions, quotes/orders and print/manufacturing handoff.
- The integration layer connecting the web editor to garment-engine capabilities.

The intended technical direction is a GSN-owned sports-platform module with a shared garment/design data model, a Three.js / React Three Fiber presentation layer where appropriate, and Blender-based high-quality rendering/production workflows. FashionCraft capabilities should be integrated behind GSN-owned interfaces rather than allowing an early-alpha external project to dictate GSN's core architecture.

## Existing GSN functionality that must be preserved

The GSN feature-preservation matrix records an existing kit designer at `/dashboard/kit/studio/*`, backed by `src/lib/kit`, `actions/kit.ts`, and `kit_designs`. It also records working kit print orders and printer workflows.

Preserve all existing GSN routes, designs, data, permissions, exports, and print-order flows. Extend the current system additively; do not replace it with a standalone editor or a second kit database.

## Architecture principles

1. **One GSN product:** no separate editor identity, duplicate login, or disconnected design library.
2. **One canonical design model:** 2D editor, 3D preview, garment simulation, rendering, and production exports consume a consistent GSN-owned representation.
3. **Clear engine boundary:** define GSN interfaces/adapters for pattern, sewing, simulation, avatar fitting, rendering, and export. External projects never become the system of record.
4. **Progressive capability integration:** start with the capabilities that can be integrated and tested reliably; isolate early-alpha or heavyweight functions so they cannot destabilize the core editor.
5. **Rights and provenance:** verify licences and third-party asset terms before copying or bundling code, models, patterns, fonts, or templates.
6. **Preserve current working features:** no removal or regression of the existing kit editor, club workflows, saved designs, or printer operations.

## Target experience

### GSN-owned web application
- Professional editor workspace with project and garment navigation.
- Central 2D pattern/design workspace.
- 3D garment/avatar preview with synchronized updates.
- Contextual properties, layer/part management, materials, colours, trims, logos, sponsor marks, player names and numbers.
- Club/team kit collections, reusable templates, asset library and design versions.
- Clear save state, undo/redo, duplicate, compare, preview and export actions.
- Responsive experience consistent with GSN's existing product identity; no generic AI-dashboard styling.

### Garment-engine capabilities
- Pattern pieces and editable pattern geometry.
- Sewing/seam relationships between pieces.
- Garment assembly and fit on avatars.
- Fabric/material properties and cloth simulation where stable and performant.
- Production-oriented export paths, with format support explicitly tested.
- High-quality garment imagery/rendering for club approvals, sponsor presentations and supplier/printer workflows.

### Connected GSN workflows
- Start from a club/team kit brief or a reusable design.
- Apply club crest, sponsor inventory and player identity consistently.
- Produce home/away/alternate variants and squad-specific personalisation.
- Share a review/approval preview.
- Convert an approved design into a printer/manufacturer request using the existing GSN order workflow.
- Keep design ownership, quotes, order status and production records within GSN.

## Build gates

1. **Baseline audit:** inspect current kit routes, components, schema, actions, renderers, tests and uncommitted changes. Record what is genuinely working before editing.
2. **Reference audit:** inspect FormFabric's application structure and FashionCraft's engine interfaces, maturity, dependencies and licence. Produce a capability-to-GSN mapping; do not blindly port either project.
3. **Canonical model and adapters:** document the GSN-owned garment/design representation and the boundaries for pattern, sewing, simulation, avatar, rendering and export.
4. **Web workspace:** improve the GSN editor shell and navigation without breaking existing design persistence.
5. **Engine integration:** integrate the highest-value FashionCraft-derived garment capabilities behind tested GSN adapters.
6. **2D/3D workflow:** verify that pattern/design edits, garment assembly and preview stay synchronized.
7. **Production workflow:** verify save/load, variants, review, export and existing printer-order continuity.
8. **Regression:** run kit tests, application build and relevant browser journeys. Report anything that cannot be tested because of missing credentials, assets or hardware.

## Acceptance criteria

- GSN owns the interface and all user-facing product workflows.
- FormFabric informs the web application structure; it does not dictate GSN branding or identity.
- FashionCraft informs garment-engine capabilities; its early-alpha status is respected and it is not blindly made a core runtime dependency.
- Existing GSN designs remain readable and editable.
- Existing kit orders and printer workflows continue to work.
- 2D, 3D, garment assembly and supported exports use a consistent canonical design state.
- No existing GSN feature is removed or silently downgraded.
- The work remains isolated on `experiment/unified-sportswear-engine` until reviewed.

## Current status

The experimental branch exists and is based on `main`. This document corrects the architecture decision. The application source implementation has not yet started; the next required work is the baseline and reference audits above.
