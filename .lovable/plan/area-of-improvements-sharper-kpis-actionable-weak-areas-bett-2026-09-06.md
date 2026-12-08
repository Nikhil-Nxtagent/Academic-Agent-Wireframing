# Area of Improvements — sharper KPIs, actionable weak areas, better cards

## What changes for the student

### 1. Fewer, more useful KPI cards
- Remove **Average score** (with its sparkline) and **Recent trend**.
- Keep three: **Reports in view** (count, "of N total"), **Subjects covered** / **Topics practised**, and **Weakest areas**.
- Layout becomes: two compact stat cards on the left, one wide **Weakest areas** panel taking the remaining space (roughly half the row on desktop, full width on mobile).

### 2. Weakest areas card gets the subject-dashboard treatment
Today it shows one subject name and a number. It becomes a working panel:
- Lists the 3 weakest topics across everything currently in view (subject, chapter, topic, score, a small "needs work / developing" band).
- Each row has **Filter to this** (narrows the report list to that subject) and **Fix this** (opens the step-by-step plan).
- **Fix this** opens the same guided plan students already get from the subject dashboard: Revise (interactive lesson or best reading material) → Reinforce (a second material) → Clear doubts (AI Tutor on that topic) → Prove it (a practice test scoped to the topic). Completion ticks persist per topic, same as the dashboard.
- A "View all weak areas" link opens the full list in the dialog when there are more than 3.
- When nothing is below the threshold, the panel shows an "All clear" state.

### 3. Score mix becomes a simple, obvious filter
Replace the thin stacked bar with three side-by-side **toggle tiles** — Strong (70%+), Developing (45–69%), Needs work (under 45%). Each tile shows the count, the share as a percentage, and a small filled bar for that band alone. Clicking a tile filters; clicking again clears it; the active tile is visibly selected with a check. The wording says plainly "showing only …" when one is active.

### 4. Report cards redesigned
- Remove the coloured tick/strip across the top of every card.
- New layout: a soft score ring (or large score block) on the left with the band label beneath it, title + subject code · chapter on the right, type badge (Assessment / Viva voce / Practice, plus Adaptive) inline with the title.
- Facts (correct/total, time, difficulty or duration, date) move to a quiet single line with dividers rather than scattered chips.
- Band is expressed through a subtle tinted border/background and the ring colour, not a top edge.
- Actions sit in a footer separated by a hairline: **View report** primary, **Retake / Re-practice** secondary.
- Hover raises the card gently with a ring in the band colour.

### 5. Multiple attempts shown properly
- A card for a test taken more than once shows an **Attempt 3 of 3** pill and a change chip (+12 vs last attempt / −5 / same).
- A new **attempt history strip** appears on those cards: small score dots for each earlier attempt (oldest → newest) with the score and date on hover, so the trajectory is visible on the card itself.
- **Show earlier attempts** expands the card to list previous attempts (score, date, change) with a direct link to each older report.
- Demo data: seeded examples are extended so several assessment and practice tests have 2–3 attempts with improving and declining trajectories, so the multi-attempt card is visible without taking tests.

## Technical notes

- `kpi-strip.tsx`: drop the average/trend/sparkline cards; new grid `sm:grid-cols-2 lg:grid-cols-4` with the weakest panel spanning 2 columns. New `WeakAreasPanel` computes per-topic averages from the visible `ReportItem[]` (using `topicName`/`weakTopic` for practice, `chapterName` for assessments), sorted ascending, threshold 45%.
- Score-mix tiles replace the stacked bar in the same file; keep the existing `onPickBand` contract and `bandOf` helper.
- New `src/components/academic/improvements/weak-areas-dialog.tsx`: a cross-subject variant of `weak-topics-dialog.tsx`. Reuses `buildTopicNextSteps` and `NextStepsList` from `@/components/academic/practice/next-steps*`, building a `BuildNextStepsContext` per subject from `collectDetails()` plus `getLesson`/`useAcademicOverrides` for `hasLesson`. Same `academic.weaksteps.done.<subject>.<topic>` persistence key.
- `report-card.tsx`: remove the `scoreFill` top strip; keep `scoreColor` / `scoreSurface` exports (also used by `report-row.tsx`). Add `AttemptHistoryStrip` and a collapsible earlier-attempts list driven by new `ReportItem.history: { attemptNo, score, timestamp, params }[]`.
- `report-model.ts`: `buildReports` already groups attempts per test to compute `attemptNo`/`delta`; extend it to attach the full per-test `history` array to the newest item and keep older attempts out of the default list (they surface through the expander). Seeded synthetic multi-attempt data added deterministically via the existing `syntheticDate(id)` hash so ordering stays stable.
- Semantic tokens and the existing band helpers only; no new data sources, no backend work.
