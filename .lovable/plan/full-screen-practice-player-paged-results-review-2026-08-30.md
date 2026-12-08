# Full-screen practice player + paged results review

## 1. Full-screen test taking

When the student starts (or resumes) a practice test, the player takes over the whole screen — no sidebar, no dashboard chrome:

- The running player renders in a fixed, full-viewport overlay with its own scroll area, layered above the app shell.
- Top bar keeps: test title, subject/chapter, question counter, timer, answered count, **Submit test**, and the question palette.
- A new **Exit** button sits in the top bar (left of Submit).
- Body scroll is locked while the player is in full screen.
- The intro/start screen stays as it is today (normal page), so the layout only goes full screen once the test is running.

## 2. Exit with confirmation

Clicking **Exit** opens a confirmation dialog:

- Title: "Exit this practice test?"
- Message: progress so far (X of N answered) is saved, and the student can resume later from where they left off; the timer stops counting.
- Buttons: **Keep practising** (dismiss) and **Save & exit** (writes progress, leaves full screen, returns to the subject's practice list).
- Nothing is graded on exit; the existing resume flow on the intro screen picks the attempt back up.

## 3. Results page — one question at a time

Replace the long stacked review list with a paged reviewer:

- A horizontal, scrollable strip of question-number tabs above the review card.
- Colour coding: green tab for correct, red for incorrect, muted/grey for skipped; the active tab is outlined/filled with the primary accent.
- Clicking a tab jumps to that question. **Previous / Next** buttons under the card move one question at a time (disabled at the ends).
- The card shows the same content it does today for the selected question: number, topic/Bloom chips, correct/incorrect/skipped status, stem, media, options with the student's choice and the correct answer marked, and the "Why this answer" explanation.
- Score header, topic breakdown and Bloom breakdown stay exactly as they are, above the reviewer.

## Technical notes

- `src/components/academic/practice/practice-player.tsx`: wrap the running phase in a fixed overlay container (`fixed inset-0 z-50 bg-background overflow-y-auto`), add `useEffect` body-scroll lock, add exit state + confirmation using the existing `AlertDialog` shadcn component, and force a `saveProgress` call before navigating out.
- `src/components/academic/practice/practice-result.tsx`: add local `selected` index state, a tab strip built from `attempt.questions` with per-question status from the existing `isCorrect` helper, and render only the selected question's review block plus prev/next controls.
- No changes to routing, grading, `attempt-store.ts`, or the practice engine.
