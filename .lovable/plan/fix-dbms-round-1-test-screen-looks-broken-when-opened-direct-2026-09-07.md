# Fix: "DBMS Round 1" test screen looks broken when opened directly

## What happens today

Opening the DBMS Round 1 assessment by clicking its card works fine. But loading the
assessment page directly (refresh, pasted link, or a slow load) shows an empty page and then
"This assessment is not available" for a few seconds before the real screen appears.

Confirmed by loading `/academic/dashboard/dbms/assessments/ops_as_dbms_1/take` in a fresh
browser: the page is blank for ~3 seconds, briefly shows "This assessment is not available",
then renders the correct start screen at ~4.5 seconds. The assessment data itself is fine —
all eight DBMS assessments are published, Round 1 included, with its nine mixed-format
questions, 40 minutes and 34 marks.

## Cause

The demo course content is loaded into the browser one moment after the page starts. The
assessment screen asks for its paper before that content has arrived, finds nothing, and
immediately shows the "not available" message instead of waiting.

## The fix

1. Add a shared "content has loaded" signal so any screen can tell the difference between
   "still loading" and "genuinely missing".
2. On the take screen, show a quiet loading state (title placeholder + spinner text
   "Preparing your assessment…") while content is still loading, and only show
   "This assessment is not available" once loading has finished and the paper really is absent.
3. Apply the same guard on the assessment result screen and the practice take/result screens,
   which resolve their content the same way and can flash the same message.

## Technical notes

- `src/data/academic-bridge.ts` — add `useAcademicOverridesSettled()`: returns true once
  `useAcademicOverrides()` is non-null, or after a 6s safety timeout.
- `src/routes/academic.dashboard.$subjectId.assessments.$assessmentId.take.tsx` — when
  `!session`, branch on the settled flag: loading card vs the existing not-available card.
- Same branch in `...assessments.$assessmentId.result.tsx`,
  `...practice.$practiceId.take.tsx`, `...practice.$practiceId.result.tsx`.
- No change to seed data, the assessment engine, grading or the results layout.

## Verification

Direct-load each of the four Foundations assessments and both viva cards, confirming no
"not available" flash, and that clicking through from the assessments tab still works.
