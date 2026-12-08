# Fix: circular question tabs clipped at the top

## Problem
On the practice result page (`src/components/academic/practice/practice-result.tsx`), the top arc of the circular question-number tabs is cut off — especially the active tab's purple ring.

Root cause: the tab row container uses `overflow-x-auto`. Per CSS, setting one overflow axis to `auto`/`scroll` forces the other axis from `visible` to `auto`, so it clips vertically. The active tab's `ring-2 ring-offset-2` (and the `hover:scale-105`) extend above the button's box and get clipped by that scroll container, and the sticky wrapper's tight `p-4`/`pb-1` leaves no room for them.

## Fix (presentation-only, no logic change)
In `practice-result.tsx`, give the tab strip vertical breathing room so rings and hover scaling render fully:

- Tab row: change `-mx-1 flex gap-2 overflow-x-auto px-1 pb-1` → add vertical padding (`py-2`) and keep horizontal scroll, e.g. `-mx-1 flex gap-2 overflow-x-auto px-1 py-2`.
- Sticky wrapper: ensure it has enough top padding so nothing is flush against its top edge (already `p-4`; leave as is unless still tight after the row change).

Optionally reduce the active ring offset from `ring-offset-2` to `ring-offset-1` to lessen the out-of-box extension if clipping persists.

## Scope
Single file: `src/components/academic/practice/practice-result.tsx`. No grading, data, or routing changes.

## Verification
Build log clean, then a browser pass on the result route confirming the full circle (including active tab's purple ring) renders without top clipping.
