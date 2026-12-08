# All-campuses term selector: read-only summary, no switching

## Goal
When the campus filter is set to "All campuses", the term selector in the top bar stops acting like a single shared term exists. It shows a read-only summary of what is active across campuses; switching a term is only possible after picking a specific campus.

## Changes

### 1. Top bar term selector under "All campuses"
- `SemesterSelector` (src/components/admin/common.tsx): when no single campus is selected, render a non-interactive summary instead of the dropdown.
  - Every campus has an active term: show "N campuses · M active terms" (e.g. "3 campuses · 2 active terms").
  - Any campus missing one: flag it, e.g. "2 campuses · 1 needs a term", using the existing `campusesMissingActiveTerm` helper.
  - The summary carries a small info tooltip or popover listing each campus and its active term (name + dates), and "No active term yet" where missing — same content as the Settings card.
  - Clicking it does not change the term; a hint line says "Pick a campus to switch its term."

### 2. Term resolution while "All campuses" is selected
- The underlying `currentSemesterId` keeps its existing fallback (partner-level newest active term) so pages that aggregate across campuses keep working unchanged. Only the selector UI changes; no data-model change.

### 3. Consistency check of other places showing "current term"
- Settings card already shows per-campus active terms under "All campuses" — keep as is.
- Verify dashboards/reports that label data "current term" under All campuses either aggregate across campuses or name the term explicitly; adjust labels only where the wording implies a single shared term.

## Technical notes
- Single file touched for the core change: `src/components/admin/common.tsx` (`SemesterSelector`); reuse `campusesMissingActiveTerm`, `currentTermIdFor`, `campusTermsFor` from `src/data/mockStore.tsx`.
- No store, migration, bulk-import, or backend changes.
- Verify in browser: one campus → dropdown unchanged; All campuses → summary chip + popover; campus without a term → flagged.
