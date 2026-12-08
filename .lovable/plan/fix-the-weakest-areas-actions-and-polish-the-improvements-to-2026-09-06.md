# Fix the Weakest Areas actions and polish the Improvements toolbar

## 1. Make "Fix this" / "View all" actually open

Confirmed by reproducing it in the running app: clicking "Fix this" on the Improvements page throws
`useTutor must be used inside <TutorProvider>` and the page breaks. The step list inside the
Weakest Areas dialog includes an "Ask the Tutor" action that needs the tutor to be available on the
page; on the subject dashboard it is, on the Improvements page it is not.

Fix: make the tutor available on the Improvements pages, the same way it already is on the subject
dashboard. Then:
- "Fix this" opens the Weakest Areas dialog on that exact topic with its plan.
- "View all" opens the same dialog with the full list.
- "Ask the Tutor" inside a plan opens the tutor with the topic already in context.

Also add a small safeguard so a plan step can never take the whole page down again if the tutor
isn't present.

## 2. Icons on the summary cards

Give each summary card a themed icon badge (rounded tinted square, matching the Weakest Areas card
style already used):
- Assessment / Practice reports — file-with-chart icon, primary tint
- Subjects covered / Topics practised — layered books/target icon, indigo tint
- Score mix bands keep their colour dots, plus a small icon per band (trophy / trending-up /
  alert) so the three tiles read at a glance
- Weakest areas keeps its warning badge

Icons stay decorative (aria-hidden) so nothing changes for screen readers.

## 3. Rework the search / filter / sort bar

Today the sort control is pushed onto its own line by wrapping, so it floats out of alignment, and
the filter row mixes highlighted and plain controls at different widths.

New layout:

```text
┌──────────────────────────────────────────────────────────────────────┐
│ [🔍 Search…                                    ]   [Sort ▾]  [▦ ☰]   │
├──────────────────────────────────────────────────────────────────────┤
│ Filters  [Subject ▾][Chapter ▾][All scores ▾][All time ▾]            │
│          [All types ▾][All attempts ▾]              Clear all        │
├──────────────────────────────────────────────────────────────────────┤
│ 41 reports   ⟨active filter chips⟩                                   │
└──────────────────────────────────────────────────────────────────────┘
```

- Row 1: search grows to fill, then sort, then the grid/list toggle — all the same 36px height and
  vertically centred.
- Row 2: one "Filters" label, then equal-height pills in a consistent order; each pill shows a
  count badge when active instead of just changing colour, so active state is obvious.
- Row 3: result count and removable chips, with "Clear all" only when something is active.
- On narrow widths the rows stack cleanly instead of the sort jumping around.

## Technical notes

- Wrap the `/academic/improvements` layout route in `TutorProvider` (same pattern as
  `src/routes/academic.dashboard.tsx`), and add an optional `useTutorOptional()` accessor used by
  `next-steps-plan.tsx` so a missing provider degrades gracefully.
- Icon work in `src/components/academic/improvements/kpi-strip.tsx` (`StatCard` gains an `icon`
  prop; `BAND_META` gains an icon).
- Toolbar work in `src/components/academic/improvements/filter-bar.tsx`: replace the wrapping
  `ml-auto` sort with a fixed three-zone grid, normalise trigger heights/widths, add active-count
  badges. No filter logic changes in `filters.ts`.
