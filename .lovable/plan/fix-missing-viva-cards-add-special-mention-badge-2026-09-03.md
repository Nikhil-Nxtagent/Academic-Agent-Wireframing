# Fix missing Viva cards + add "special mention" badge

## Root cause (verified)

The Viva cards come from the Operations Admin mock store, which publishes a snapshot to `localStorage` (`academic.overrides.v3`) **only when the Ops portal mounts** (`mockStore.tsx` StoreProvider effect). A student who opens the Academic Agent directly — never visiting Operations Admin in that browser — has no snapshot, so `useAcademicSubjectOverride("dbms")` returns null and the configured assessment cards (both Viva cards, DBMS Round 1, Mid-term) never render. That is exactly why the cards are missing on the current preview.

## Fix 1 — Seed default published content on app start

- In `src/data/mockStore.tsx`: export a `publishDefaultAcademicOverrides()` helper that builds the snapshot from the existing `initialData` seed and calls `publishAcademicOverrides` **only when no snapshot exists yet** (never overwrites an admin's edits).
- In `src/routes/__root.tsx`: call it once in a client-side effect so every Academic Agent page (assessments, practice, study, tutor config) sees Ops-configured content without requiring an Ops visit first.
- No circular import: `mockStore.tsx` already imports from `academic-bridge.ts`; the helper lives in mockStore, root imports mockStore.

## Fix 2 — "Special mention" badge on Viva cards

In `src/routes/academic.dashboard.$subjectId.assessments.tsx` (`ConfiguredCard`):

- Add a highlighted **"New · Featured"** style badge next to the existing `Viva voce` badge (e.g. gradient pill with a sparkle icon, "Featured: AI Viva voce") so students immediately notice the new format.
- Give Viva cards a subtle visual lift vs regular assessments: gradient ring/border tint on the card, keeping it consistent with the platform's indigo/violet aesthetic.
- Regular (non-viva) assessment cards unchanged.

## Verification

- Typecheck + production build.
- Playwright with **cleared localStorage** (simulating the user's current state): unlock, go straight to `/academic/dashboard/dbms/assessments` **without** visiting `/ops`, confirm both Foundations Viva cards render with the new badge, Sample Report opens the seeded report, Try It starts the avatar stage.
