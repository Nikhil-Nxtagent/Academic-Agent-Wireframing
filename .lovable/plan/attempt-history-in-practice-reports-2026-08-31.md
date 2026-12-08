# Attempt history in practice reports

Two things: let students switch between past attempts of the same practice set, and make every practice card that says "already taken" actually have reports behind it.

## What's happening today

- Practice cards in the Study tab (e.g. "Data vs. Information" → Practice set 1) are marked as attempted from demo data, with a "Last: Recently" label and a score chip.
- The report screen reads completed attempts from browser storage only. Since the demo attempt was never actually played, the page shows "No completed attempt yet" — the mismatch you saw.
- The report URL already accepts an attempt id, but there is no way in the UI to pick one; it just shows the most recent.

## What we'll build

### 1. Attempt selector on the report page

- A dropdown at the top of the result screen listing every stored attempt for that practice set, newest first, each labelled like `Attempt 3 — 76% · 31 Aug, 7:05 pm` with a "Latest" tag on the newest.
- Defaults to the latest attempt. Choosing another one updates the URL so the view is shareable and the browser back button works.
- A small delta line next to the score ("+12 pts vs previous attempt") when an earlier attempt exists.
- Everything below (topic donuts, Bloom staircase, per-question review, adaptive mastery summary) re-renders for the selected attempt.
- Hidden when only one attempt exists.

### 2. Demo attempt history for every attempted practice set

- On first visit, any practice card marked as attempted in the demo data but with no stored attempts gets a seeded history generated once and saved to the same storage real attempts use.
- 2–4 attempts per set, deterministic per subject/set, with an improving score trend that lands on the score already shown on the card, realistic timestamps over the past few weeks, varied durations, and a mix of correct/incorrect/skipped answers so the per-question review is meaningful.
- Questions come from the same engine that builds a live session, so demo reports look identical to real ones (including multimedia and adaptive sets).
- This runs for all practice sets across all subjects — not just Practice set 1 — so the "Report" button never dead-ends.
- Real attempts always take priority; seeding never overwrites or duplicates once it has run.

## Technical notes

- Seeding lives next to `attempt-store.ts` as a `seedDemoAttempts(subject)` helper, driven by the existing `buildPracticeSession` in `practice-engine.ts` and graded through the existing `gradeAttempt` logic, with a one-time marker key in localStorage.
- Invoked from the practice/report/study routes before reading attempts, so both the report page and the Area of Improvements list see the same history.
- Attempt dropdown uses the existing shadcn `Select`; selection is written to the route's existing `attempt` search param.
- No backend or schema changes; all data stays in local storage as it is today.
