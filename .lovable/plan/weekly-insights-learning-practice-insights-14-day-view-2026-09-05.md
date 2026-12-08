# Weekly Insights → Learning & Practice Insights (14-day view)

Rework the Weekly Insights block on the Academic Agent dashboard so the summary numbers, the activity grid and the subject mastery view all sit in one card and all read the same two-week period.

## What the student sees

**One card, one time period**
- The card header becomes "Learning & Practice Insights" with a single date-range control: `Aug 23 – Sep 5` with back/forward arrows moving 14 days at a time.
- The four summary tiles (study time, days active, average performance, streak) recalculate for whichever 14 days are selected, and the comparison arrow compares against the previous 14 days instead of "last week".
- The activity grid below uses the exact same window — no second, separate pager.

**Learning + practice activity grid**
- Renamed from "Practice activity" to "Learning & practice activity".
- Each subject row now blends both kinds of work: interactive Learn sections completed and learn time, plus practice sessions, topics and practice time. Cell shading reflects total effort (learn + practice) for that day.
- A small toggle above the grid lets the student view All activity / Learning only / Practice only.

**Subjects fully visible**
- Every subject shows by default instead of only the top 8; the grid scrolls when the list is long, with the subject-name column pinned so names stay readable while scrolling.
- Wider name column with subject code, a per-row mini total (e.g. "4h 10m · 6 days") on the right so a row is meaningful even before hovering, and slightly taller cells with day-of-month labels above the 14 columns.
- Hover/focus tooltip is restructured: subject and date at top, then a "Learning" group (sections completed, time) and a "Practice" group (sessions, topics, time), then the intensity chip. Days with no activity say "No learning or practice logged".

**Subject mastery replaces the standalone chart**
- The separate "Subjects: Performance vs Completion" section goes away as its own titled block. Its plot moves inside the insights card as "Subject mastery".
- The axes are described in mastery terms: horizontal = syllabus completion, vertical = assessment performance. Both numbers come from the subject's assessments only — practice test results are excluded and this is stated in the subtitle.
- Quadrant filters, subject legend, hover card and reset stay as they are, with labels re-worded around mastery.

## Technical notes

- `src/components/academic/dashboard/weekly-insights.tsx`: owns the 14-day window state (`pageOffset`) and passes `windowStart` / `windowEnd` down to the stats builder, the heatmap and the mastery chart. `buildWeekly()` becomes `buildPeriodStats(subjects, windowStart)` returning current + previous-period figures from the same deterministic hash used by the grid, so tiles and grid agree.
- `src/components/academic/dashboard/subject-heatmap.tsx`: accepts `windowStart` / `windowEnd` / pager as props instead of holding its own; extends the per-day generator with `learnSections` and `learnMinutes` alongside existing `count` / `topics` / `minutes`; adds the activity-type toggle, sticky name column, per-row totals, date header row and the regrouped tooltip.
- `src/components/academic/dashboard/subject-quadrant.tsx`: renamed heading to "Subject mastery", subtitle "Assessment performance vs syllabus completion — practice tests excluded", and points derived from assessment-backed values per subject (assessment scores from `term.assessments` for that subject, falling back to `scorePct`/`completionPct` when a subject has no assessment record).
- No data-layer or backend changes; all figures stay deterministic mock values.
