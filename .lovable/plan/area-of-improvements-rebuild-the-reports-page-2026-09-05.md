# Area of Improvements — rebuild the reports page

Turn the two tabs (Assessments / Practice) into a proper "all my reports" workspace: newest attempt first, strong cards, and full search / sort / filter control with KPIs that react to what is filtered.

## What the student gets

**Two separate tabs, unchanged in place** — Assessments and Practice stay independent, each with its own filters and KPIs.

**A real timeline, newest first**
- Every attempt the student actually took in the app (stored practice and assessment attempts, including viva) is listed with its real date and time, plus attempt number when a test was taken more than once.
- Demo/seeded items that only say "Recently" get a stable simulated date so ordering is meaningful. Default sort: most recent first.

**Better cards**
- Header: subject colour accent, subject code, chapter, and a type badge (Assessment / Viva voce / Practice, plus Adaptive when the attempt was adaptive).
- Big score with a colour band (strong / developing / needs work) and a thin bar showing where the score sits.
- Facts row: correct vs total, time taken, questions, difficulty (practice) or duration (assessment), date + "3 days ago".
- Improvement chip when there are earlier attempts of the same test: "+12 vs last attempt" (or "first attempt").
- Weakest topic chip for the attempt, so the card itself says what to fix.
- Actions: **View report** (primary) and **Retake / Re-practice**.
- A compact list/table view toggle for students with many attempts.

**Search, sort, filter**
- Search box: matches title, subject, chapter and topic (debounced, also reflected in the URL).
- Filters: subject (multi), chapter (depends on chosen subjects), score band, date range (7 / 30 / 90 days / all), difficulty (practice) or type incl. viva (assessments), attempt state (first attempt / repeats / improved / declined).
- Sort: most recent, oldest, highest score, lowest score, biggest improvement, biggest drop, subject A–Z.
- Active filters show as removable chips with a "Clear all"; results count always visible; empty state offers to clear filters.
- Filter/sort/search state lives in the URL so a filtered view can be shared or reloaded.

**KPIs that follow the filters**
Recomputed from the currently visible set (with a note when filtered):
1. Attempts in view — count + "of N total".
2. Average score — with delta vs the previous comparable period.
3. Trend — average of last 3 attempts vs the 3 before, up/down.
4. Coverage — subjects covered (assessments) / topics practised (practice) against the total.
5. Weakest area — the subject/topic with the lowest average in view, click-through to filter to it.
6. Score mix — strong / developing / needs-work counts as a small clickable bar that filters by band.
A small sparkline of scores over time sits alongside the KPIs.

## Technical notes

- New folder `src/components/academic/improvements/`: `report-model.ts` (unified `ReportItem` builder), `filters.ts` (search/sort/filter reducers + URL sync), `report-card.tsx`, `report-row.tsx`, `filter-bar.tsx`, `kpi-strip.tsx`; `academic-improvements.tsx` becomes the composition shell.
- Data sources merged in `report-model.ts`:
  - real attempts from `loadAttempts`-style maps in `academic.practice.attempts.v1` and the assessment attempt store (read the whole map, flatten, sort by `submittedAt`), giving true timestamps, correct/total, seconds, `attemptNo` and `adaptive`;
  - generated `practiceItems` / `assessmentItems` from `getAcademicSubjectDetail` for anything with no stored attempt, with a deterministic synthetic date derived from the existing hash seed so ordering is stable.
  - Real attempts win over generated ones for the same test id.
- Weakest topic per attempt comes from the stored `questions[]` topic tags where present; otherwise falls back to the item's topic.
- Search params validated with `zodValidator` + `fallback()` on both routes (`q`, `subjects`, `chapters`, `band`, `range`, `sort`, `view`), read via `Route.useSearch()`; no bounds/enums in the schema, clamped in the component.
- Read localStorage inside `useEffect` / hydration-safe state — the routes are SSR-rendered.
- Keep existing deep links to `/academic/dashboard/$subjectId/assessments/$assessmentId/report` and `/academic/dashboard/$subjectId/practice/$practiceId/result`; viva attempts route to the assessment result page.
- Semantic tokens only; no hardcoded colours beyond the existing score-band helpers in `subject-shared`.
