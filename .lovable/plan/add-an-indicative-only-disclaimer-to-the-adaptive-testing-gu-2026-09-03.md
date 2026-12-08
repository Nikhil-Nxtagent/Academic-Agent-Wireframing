# Add an "indicative only" disclaimer to the adaptive testing guide

Edit `/tmp/adaptive/gen.py` (the ReportLab generator) to state clearly that every backend artifact in the document — tables, columns, API endpoints, request/response shapes, calibration job, server-authority rules, and the "what moves where" mapping — is **indicative only**: a reference for what the system already contains and what a production backend must cover. Backend engineers are free to design their own schema and API; these are not a mandated contract.

## Changes

1. **Section 7 opener** — reword the intro paragraph under `7 · Backend build guide` (gen.py ~line 606) to lead with the indicative-only stance before the existing Postgres/RLS sentence.

2. **A visible callout box** — add an `accent(...)` callout immediately after the section 7 heading, in the existing red/amber callout style, titled e.g. "INDICATIVE ONLY — NOT A CONTRACT", stating: these tables, endpoints and shapes mirror what the frontend currently does so an engineer knows what to cover; they are a starting point, not a required spec. Build your own schema and API to fit your stack.

3. **Cover status line** — append one short sentence to the cover "Status of the code today" paragraph (gen.py ~line 311) noting the backend guide is indicative, not prescriptive.

## Non-changes
- No app code changes; only the PDF deliverable.
- Numbers, formulas and constants stay as-is (they reflect the real shipping code).
- After editing, re-run `python3 /tmp/adaptive/gen.py`, re-render pages to images, and visually QA the touched section + cover so layout is intact.

## Verification
- `python3 /tmp/adaptive/gen.py` succeeds and PDF page count is unchanged or +1.
- Render affected pages (`pdftoppm`) and confirm the callout renders cleanly with no overflow.
