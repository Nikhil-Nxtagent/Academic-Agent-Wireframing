# Fix: multimedia questions not showing in DBMS Foundations practice

## What's actually happening

The showcase set was built, but it never runs. The DBMS subject already has published practice sets and a published question bank seeded in the Operations store (`Foundations — quick drill` etc.). The practice resolver prefers configured Operations content over demo content, so every DBMS practice card — including Practice Set 2 under *Data vs. Information* — is served from the seeded question bank, and none of those bank questions carry stem or option media. Result: plain-text questions only.

## The fix

1. **Showcase wins.** In `practice-engine.ts`, check the showcase card (topic `dbms-c0-t0`, set 2) before the configured-set branch, so that card always plays the eight multimedia questions.
2. **Give the seeded bank real media** so any DBMS practice card shows variety, not just the one showcase card. Attach to the Foundations / Relational Model questions in `src/data/mockStore.tsx`:
   - `qb_dbms_1` — image stem (raw records vs summarised chart).
   - `qb_dbms_3` — image stem (table with a packed cell) for the multi-select.
   - `qb_dbms_4` / `qb_dbms_5` — image stem (three-schema / ER diagram).
   - `qb_dbms_8` (INNER JOIN) — image options using the four bundled join diagrams.
   - One Foundations question gets a video stem and one a YouTube stem, so the configured path also demonstrates every media type.
3. Keep everything else untouched — the media fields are already optional on `QuestionItem`, so no schema, route, or Operations Admin change is needed.

## Media used

Existing bundled files under `public/materials/`: `er-diagram.svg`, `normal-forms.svg`, `raw-data-card.svg`, `information-chart.svg`, `join-inner.svg`, `join-left.svg`, `join-full.svg`, `join-outer-only.svg`, plus the existing sample mp4 and a YouTube explainer URL.

Note: the Operations store persists to `ops.store.v1` in the browser, so seeded changes apply to a fresh store. The plan includes a version bump of the persisted store key so existing sessions pick up the new seeds instead of replaying old text-only ones.

## Verification

TypeScript check, build log, and a browser pass through both Practice Set 1 and Practice Set 2 under Data vs. Information: confirm image/video/YouTube stems and image options render in the player and again in the results review.
