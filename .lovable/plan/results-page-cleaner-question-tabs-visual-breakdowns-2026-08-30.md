# Results page: cleaner question tabs + visual breakdowns

Two refinements on the practice results page (`src/components/academic/practice/practice-result.tsx`). No logic, grading, or routing changes.

## 1. Question tabs — modern, clean, simple

Keep the current pill-strip concept (matches your screenshot) and tighten it:

- Remove the duplicated status cues: one clear signal per tab instead of icon + bottom bar + tinted background all at once. Tab shows the number; state shown by a soft tinted fill and a small status icon — active tab keeps the ring highlight.
- Softer, more consistent rounding and spacing; skipped tabs read as quiet/neutral.
- Filter pills (All / Incorrect / Skipped) stay top-right, slightly smaller and cleaner.
- Strip stays sticky and horizontally scrollable; arrow-key navigation unchanged.

## 2. By topic & Bloom's levels — visual instead of bar lists

Replace the two horizontal bar-list cards with visuals suited to each:

- **By topic → donut / radial chart card.** A donut (or ring-per-topic radial) showing correct share per topic with a legend of topic chips (RAG coloured), hit/total counts, and percentages. Centre of the donut shows overall accuracy for the set. Hover highlights a topic slice.
- **Bloom's levels → cognitive staircase.** Reuse the staircase metaphor already used on the subject dashboard: levels laid out as ascending steps Remember → Create, each step's height/colour driven by its score (RAG), with hit/total and % on each step. The weakest step gets a subtle "focus here" marker with an Ask AI Tutor shortcut.

Both stay in the existing two-column grid and keep the weakest-area callout above them.

## Technical notes

- All changes confined to `practice-result.tsx` (plus no new dependencies — charts drawn with simple SVG/divs like the existing ScoreRing, consistent with the app's approach).
- Data (`byTopic`, `byBloom`, `weakest`) already computed; only presentation changes.

## Verification

Build log clean, then a browser pass on the results route checking the tab strip, filter pills, donut, and staircase render correctly for a mixed correct/incorrect attempt.
