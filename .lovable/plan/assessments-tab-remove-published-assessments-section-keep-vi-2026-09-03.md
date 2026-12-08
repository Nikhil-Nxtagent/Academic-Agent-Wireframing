# Assessments tab: remove "Published assessments" section, keep Viva cards in chapters

## Current state (verified)

In `src/routes/academic.dashboard.$subjectId.assessments.tsx`:

- A top **"Published assessments"** section renders every configured assessment again with the caption "Set up by your faculty in Operations Admin." Since everything from Ops is published by definition, this duplicates the chapter cards.
- Configured assessments (incl. both Viva cards) already render **inside their chapter section** via `configuredForChapter()`, and Viva cards already carry the **"Viva voce"** badge plus a **"New · AI examiner"** gradient badge and a violet-tinted card.

## Changes

### 1. Remove the "Published assessments" top section
- Delete the `configuredAssessments.length > 0` section block (header, count, card list) — lines ~163–185.
- Chapter sections become the single place configured assessments appear. Chapter assessment counts (`items.length + configuredHere.length`) stay correct.

### 2. Keep the Viva emphasis inside chapter cards
- No change needed: Viva cards already show Mic icon, "Viva voce" badge, "New · AI examiner" badge, and the violet gradient border in chapter sections.

### 3. Focus/pulse deep link still works
- The `?focus=<id>` scroll/highlight targets `assessment-${a.id}` rendered inside chapters, so Ops → assessment deep links keep working.

## Verification

- Typecheck + build.
- Playwright on `/academic/dashboard/dbms/assessments`: no top "Published assessments" block; both Viva cards (Sample Report, Try It) visible under Foundations with badges; View report / Start still work.
