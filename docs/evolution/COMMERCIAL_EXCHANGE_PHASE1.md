# Commercial Exchange, phase 1: commercial foundation

Phase 1 of `COMMERCIAL_EXCHANGE_MAP.md`. It gives every business a verifiable identity, partner statuses that admins configure for each category, and agreements that each party accepts digitally. Phases 2 to 7 build on it.

## What a business can do
- **Ask for verification.** This is on the new workspace page *Verification and partnership* (`/brand/[slug]/partnership`).
  - The business chooses one of the 15 categories from the prompt and gives a company registration number. Medical, finance and insurance businesses give a licence number instead.
  - Existing businesses had their category filled in from their old industry.
- **Apply for a GSN partner status** once verified. Only statuses in the business's own category are shown.
  - The business states what it commits: cash to the sponsorship programme, product value and/or a discount for GSN clubs and players.
  - GSN refuses the application if those commitments don't meet the status's requirements.
  - Only one open application per status is allowed, and the business can withdraw it.
- **Read and accept the agreement** at `/agreements/[id]`. The business types its name as a signature and ticks a confirmation box.

## What a GSN admin does (`/admin/commerce`, "Businesses" in the admin menu, with a count badge)
- **Verification queue:** verify, or decline with a reason the business sees. Licensed categories carry a note to check the licence with the regulator.
- **Partner statuses** for each category:
  - The admin sets any combination of minimum cash, minimum product value and minimum discount, under a rule of "any one" or "all".
  - The admin also sets how many months the status lasts.
  - A status can be turned on or off.
  - Statuses exist only where an admin creates them, so there is no universal charge to sell on GSN.
- **Applications:** approve, which draws the agreement and records GSN's acceptance, or decline with a reason.
- **Agreement templates:**
  - Each template has text with `{{placeholders}}`.
  - Saving creates a new version, and the agreements already drawn keep their frozen copy.
  - One partnership template is seeded. Templates can be added for any of the 11 agreement kinds in section 15.

## Agreements and digital acceptance
- **Drawing the agreement:** the admin's approval renders the active template with the business, registration number, status, category, dates, commitments and note.
  - The rendered text is stored on the agreement with its SHA-256 fingerprint.
  - Placeholders that can't be filled stay visible, so nothing is silently dropped.
- **Accepting:**
  - The text the user saw must match the stored fingerprint, so nobody accepts an outdated copy.
  - Each acceptance records the user, the typed name, the time, the IP address, the browser, and the fingerprint.
  - There can be at most one acceptance per party.
- **Completion:** when every party has accepted, the agreement becomes *accepted* and the partner status becomes *active*. Declining or withdrawing closes both.
- **Who can see it:** only members of a party, and GSN admins. Anyone else gets "not found".
- **Not a third-party e-signature.** This is acceptance recorded by GSN. A signature provider can be added later without changing the data.

## Money
Phase 1 records commitments only.
- The agreement shows the committed value labelled "not money received".
- Cash is paid through the existing payment engine in phase 2. It counts as received only when the provider confirms it.
- Every decision (verification, statuses, applications, templates and acceptances) is written to the audit log, which admins see on `/admin/billing`.

## Where verification shows
- The brand directory that clubs and players browse.
- The brand's profile page.
- The offer list that clubs, players and organisers receive.

## Data (migration `0045_commercial_foundation`, additive)
- **`brands`** gains these columns, and a check on the status:
  - `category`, `registration_no`, `verify_status`, `verify_note`;
  - `verify_requested_at`, `verified_at`, `verified_by`.
- **New tables:**
  - `partnership_tiers`;
  - `partnership_applications`;
  - `agreement_templates`, seeded with the partnership template;
  - `agreements`;
  - `agreement_acceptances`.
- **Backfill:** each existing brand's category is filled in from its industry.

## Code
- `src/lib/commerce.ts` holds the pure rules:
  - categories and the industry mapping;
  - the verification preconditions;
  - `tierMet` and `tierProblem`;
  - `renderTerms`, `unfilled` and `termsHash`.
- `src/lib/commerce-data.ts`: data access, plus `agreementRole`, which works out who may act for which party.
- `src/app/actions/commerce.ts`: the actions.
- Pages:
  - `src/app/brand/[slug]/partnership`;
  - `src/app/agreements/[id]`;
  - `src/app/admin/commerce`.

## Tests
- **Unit:** `tests/commerce.test.ts` covers the category mapping, verification preconditions, "any" and "all" tiers, placeholders and the fingerprint.
- **End to end:** `tests/e2e/commerce.mjs` covers the full flow:
  1. An unverified business is blocked from applying.
  2. It asks to be verified, and the admin verifies it.
  3. The admin sets a status of 5,000 cash or 15% discount. An offer of 10% is refused, and 20% is accepted.
  4. The admin approves the application. The agreement contains the commitments, and GSN's side is already accepted.
  5. The business accepts, and the status becomes active.
  6. A signed-in outsider gets "not found" for the agreement.

## Not done in this phase
- **Paying commitments (phase 2):** paying cash commitments through GSN, and tracking product deliveries against them.
- **Business stores and listings:** linking marketplace listings to verified businesses, and showing "official supplier" on them (phase 3).
- **Expiry:** status expiry is checked when read. There are no renewal reminders yet.
- **Verification documents:** businesses can't upload documents yet. The admin checks the registration number directly with the registry.
