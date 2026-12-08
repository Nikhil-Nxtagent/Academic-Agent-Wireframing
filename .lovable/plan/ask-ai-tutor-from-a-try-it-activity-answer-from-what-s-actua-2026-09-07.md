# Ask AI Tutor from a "Try it" activity — answer from what's actually on screen

Right now the small tutor button inside a Try it activity sends only a generic sentence ("Explain how raw data becomes information"). The tutor gets no lesson and no activity data, so it invents a table instead of using the one the student is looking at.

## What changes

- Clicking the tutor icon in any Try it activity sends the tutor everything visible: the lesson it sits in, the section, the activity's title and instructions, and a live snapshot of the activity's own data — the table rows currently shown, the filters or sort the student picked, the query they typed and the rows it returned, the tasks they've solved and the one they're stuck on.
- The tutor answers using those exact rows, names, numbers and column names. If the student asks "why is this row missing?", the answer refers to the real record on screen.
- The question that gets sent is phrased around the current state ("I'm looking at the students table filtered to CSE…") instead of a fixed sentence, so the first reply is already specific.
- If the tutor panel is already docked open in focus mode, the question goes into that same conversation and the activity snapshot is refreshed with it.
- Follow-up questions in the same conversation keep the activity snapshot, so "and what about Guntur?" still works.

## Coverage

All six activity types get a snapshot: data explorer, query playground, file-system vs DBMS, storage viewer, query pipeline, tier switcher, plus the SQL exercises.

## Technical notes

- New lightweight React context in `learn/lesson-selection.tsx` exporting the existing `tutorContext(selection)` builder (lesson id/title, section, flattened `lessonText`) so nested widgets can reach it; `LessonSelectionHost` provides it, and a `useLessonTutorContext()` hook returns a no-op fallback outside a lesson.
- `WidgetShell` gains an optional `snapshot?: () => string` prop next to `askPrompt`. On click it merges lesson context + `snapshot()` into `open({ mode: "doubt", context, initialPrompt })`.
- `TutorContext` in `tutor/mock-tutor.ts` gains `activityTitle?: string` and `activityState?: string` (pre-rendered plain text / small markdown table).
- Each widget passes a `snapshot()` closure over its own state:
  - `data-explorer.tsx` — visible columns, active filter/grouping, rendered rows as a text table.
  - `query-playground.tsx` — current clause selections, generated SQL, result rows.
  - `sql-exercise.tsx` — table schema + rows, current query text, engine result or error, per-task solved state and current task.
  - `fs-vs-dbms.tsx`, `storage-viewer.tsx`, `pipeline.tsx` — selected scenario/step/tier and what that step is currently showing.
  - Row dumps capped (~15 rows / ~2 KB) to keep the prompt small.
- `src/lib/tutor.functions.ts` `buildSystemPrompt` adds an "on-screen activity" block when `activityState` is present, with an instruction to answer strictly from those rows and never invent data; it is kept in the context for follow-up turns.
