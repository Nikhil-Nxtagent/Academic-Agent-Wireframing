# Redesign Improvements report cards (chosen direction: Sophisticated grid)

## What you'll see
The report cards in Area of Improvements get a calmer, better-organized layout, three per row:

- **Top row:** score ring on the left, band badge (Needs work / Developing / Strong) top-right — no more badge stacked under the ring.
- **Middle:** small kind label (Assessment / Practice / Viva), a bold title, and the subject · chapter breadcrumb in quiet text.
- **Meta block:** a tidy two-column block for "x/y correct" and duration, with the date and "First attempt / ± vs last" on a single line below.
- **Footer:** a full-width "View report" button plus a compact icon-only Retake button.
- Extra details stay but stop cluttering the card: the Adaptive chip sits next to the kind label, the "Weakest topic" hint becomes a small line of text, and the attempt-history trail/expander only appears when a test was actually retaken.
- Cards keep the soft border + gentle hover lift, and can grow a little taller.

## Technical
- Rewrite `ReportCard` in `src/components/academic/improvements/report-card.tsx` to the v3 prototype structure (header row / body / meta grid / footer), using existing helpers: `ScoreRing`, `KindBadge`, `DeltaChip`, `AttemptTrail`, `ViewReportLink`, `RetakeLink`, `scoreColor`/`scoreStroke` etc.
- Semantic tokens only (bg-card, border-border, primary, muted-foreground, emerald/amber/destructive band colors) — no hardcoded colors.
- Grid in `academic-improvements.tsx` stays `sm:grid-cols-2 lg:grid-cols-3`, gap bumped to 6; list view untouched.
- Keep all behaviors: links, history expander, adaptive/repeat chips.
- Verify with a Playwright pass on `/academic/improvements/assessments` (3-up grid, alignment, hover) and a typecheck.
