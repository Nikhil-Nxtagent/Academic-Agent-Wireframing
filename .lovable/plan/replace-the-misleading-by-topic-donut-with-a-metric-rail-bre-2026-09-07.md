# Replace the misleading "By topic" donut with a metric rail breakdown

The current donut sizes each slice by how many marks a topic carried, not by how well the student scored — so a big weak topic looks like the biggest achievement. Replace it with the chosen "Metric rail breakdown" design (equal-weight rows, score-first).

Applies everywhere the shared card is used: practice results, general assessment results, and Viva Voce results (all render `TopicPerformanceDonut` from `src/components/academic/results/performance-visuals.tsx`).

## Changes

Rewrite `TopicPerformanceDonut` in `src/components/academic/results/performance-visuals.tsx` as `TopicPerformanceRails` (same props, so both call sites keep working — only the component body changes):

- **Header:** Layers icon in a soft primary tile, title "By topic", subtext "Where your marks came from in this set". On the right, the overall score as a large figure ("71%") with a small "Total score" label above it — replaces the donut's centre number.
- **One rail per topic (equal weight):**
  - Status tag above the topic name, RAG-driven: "High performance" (≥70, emerald), "Room for growth" (≥45, amber), "Critical review" (<45, destructive).
  - Topic name; right side shows hit/total marks and the score % in the RAG colour.
  - A slim rounded progress track filled to the score % in the RAG colour (replaces the donut slice).
- **Footer strip:** separated footer with "Weighted average — X% overall" and "Topic coverage — N of N attempted", giving the card a clear summary close.
- Works for 2–8 topics; rows wrap/truncate cleanly. `marksLabel` prop keeps the "marks" suffix behaviour for assessments/viva.

## Explicitly unchanged

- Bloom's levels staircase card and the weakest-area callout stay as they are.
- No grading, data, or routing changes; no new dependencies (plain divs/Tailwind, RAG tones already defined in the file).

## Verification

Build log clean, then a browser pass on a practice result and a Viva/assessment result with multiple topics, checking rails, RAG colours, and the footer render correctly.
