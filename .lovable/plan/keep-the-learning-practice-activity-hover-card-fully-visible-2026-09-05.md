# Keep the Learning & practice activity hover card fully visible

## Problem
In `src/components/academic/dashboard/subject-heatmap.tsx`, each heatmap cell shows a
hover tooltip positioned **above** the cell (`bottom-[calc(100%+8px)]`, line 173). That
tooltip lives inside a wrapper with `max-h-[300px] overflow-y-auto` (line 114).

For the **first/top row** the tooltip rises above the cell, passes the scroll container's
top edge, and is clipped — matching the attached screenshot (clock icon, "Time", "0 min"
cut off at the top). The horizontal centering (`left-1/2 -translate-x-1/2`) can also push
the 224px-wide card off the left/right edge for the first/last day columns.

## Fix (single file: `src/components/academic/dashboard/subject-heatmap.tsx`)

1. Track whether the hovered cell belongs to the first row. The `rows` array is already
   mapped by index, so pass the row index into the cell render and record it in `hover`
   state (e.g. `hover: { rowId, idx, rowIndex }`).

2. **Vertical flip:** when `rowIndex === 0`, render the tooltip **below** the cell using
   `top-[calc(100%+8px)]` instead of `bottom-[calc(100%+8px)]`. All other rows keep the
   current above-the-cell placement.

3. **Horizontal clamp:** replace the fixed `left-1/2 -translate-x-1/2` with edge-aware
   positioning so the card never escapes the container horizontally. A simple, dependency-free
   approach:
   - Keep `left-1/2 -translate-x-1/2` as the default.
   - For the **first day column** (i === 0), pin left edge: `left-0` (no translate).
   - For the **last day column** (i === days.length - 1), pin right edge: `right-0 left-auto`
     (no translate).
   This keeps the card readable at the grid's horizontal extremes.

4. No change to the scroll behavior, sticky header, or any other section. The tooltip stays
   `z-30` and `pointer-events-none`.

## Scope
One component, ~15 lines changed. No data, no routing, no other modules.
