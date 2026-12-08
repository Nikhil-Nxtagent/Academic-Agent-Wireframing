# Plan — "Your next steps" on the assessment result page

## Goal
Show the same collapsible, condensed "Your next steps" guided plan (already live on practice results) at the bottom of the assessment result page, driven by the assessment attempt's own missed topics.

## Why a small refactor is needed
The planner (`next-steps.ts`) currently takes a `PracticeAttempt`, where correctness comes from `answers[q.id]` (option indices). An assessment attempt stores `responses` (options / text / code / voice) and pre-graded `outcomes[q.id].correct` — including rubric-graded written answers. So correctness must come from the attempt's outcomes, not from re-grading options.

## Changes

### 1. Generalize the planner input (`src/components/academic/practice/next-steps.ts`)
- Introduce a small source type the planner consumes:
  `{ title: string; score: number; questions: PracticeQuestion[]; isCorrect: (q) => boolean }`.
- Replace the internal `isCorrect(q, attempt.answers[q.id])` calls with the supplied `isCorrect`.
- Keep `buildNextSteps(attempt, ctx)` working for practice by accepting a `PracticeAttempt` and deriving the default `isCorrect` from `answers`. No change to ranking, lesson/material/tutor/Bloom/final-test logic.

### 2. Generalize the UI (`src/components/academic/practice/next-steps-plan.tsx`)
- Accept the same generalized attempt source plus an `attemptId` for the localStorage keys (`academic.nextsteps.done.<id>`, `academic.nextsteps.open.<id>`).
- No visual change: same collapsible header, summary line, progress chip, condensed rows, material overlay and Tutor invocation.

### 3. Wire it into the assessment result (`src/components/academic/assessment/assessment-result.tsx`)
- Resolve subject detail via `getAcademicSubjectDetail(attempt.subjectId)` and lesson bindings via `useAcademicOverrides()` + `getLesson`, exactly as `practice-result.tsx` does, to build `BuildNextStepsContext` (chapters, learning items, `hasLesson`, `adaptiveReport`).
- Build the attempt source from the assessment attempt: `questions`, `score`, `title`, and `isCorrect = (q) => attempt.outcomes[q.id]?.correct === true` (partially-credited written answers below full marks count as not mastered only when `correct` is false — the rubric grader already sets this).
- Render `<NextStepsPlan …/>` after the topic / Bloom / integrity breakdown section and before the per-question review, matching the practice page's placement.

## Notes
- Steps still end on a Custom Practice test over the weak topics — appropriate for assessments too, since retaking an assessment is usually restricted.
- No planner-logic, routing, or data-model changes; no new dependencies.

## Verification
Typecheck, build, and a browser check on a completed DBMS assessment result: expanded and collapsed states render, deep links open the right lesson/material, completion persists across reload.
