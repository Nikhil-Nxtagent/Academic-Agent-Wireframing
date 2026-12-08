# Fix the Notes button obstructing header action buttons in the Learn tab

## Problem

In the Learn tab (both normal and focus mode), the "Notes" button sits directly on top of the Exit / AI Tutor / Reset / Enable Focus buttons in the sticky header.

Root cause: `LessonSelectionHost` (`src/components/academic/study/learn/lesson-selection.tsx`) renders the Notes popover trigger as `absolute right-2 top-2 z-20` inside the `relative` host div. That host starts at the very top of the lesson column, so `top-2` lands exactly where the sticky headers (`lesson-panel.tsx`) render their right-side action cluster:
- Focus bar: `sticky -top-1 z-20` → AI Tutor / Reset / **Exit** buttons.
- Normal header: `sticky top-0 z-10` → **Enable Focus Mode** / Reset buttons.

Both headers and the Notes button occupy the same top-right corner, so the floating Notes button covers them.

## Fix

Move the Notes button out of the absolute corner and into the header button rows so it sits inline with the other actions and never floats over them.

### 1. Extract a self-contained `LessonNotesButton`

In `src/components/academic/study/learn/lesson-selection.tsx`:

- Add and export a `LessonNotesButton({ lesson, baseContext })` component containing the existing Popover (trigger + content) that currently lives inside `LessonSelectionHost`.
- It self-provides its own state (`notesOpen`, `useHighlights` keyed by `lesson:${lesson.subjectId}:${lesson.topicId}`) and calls `useTutor().open`, building the lesson-grounded `TutorContext` exactly as today (subject/chapter/topic + `lessonText`, no section needed for saved notes).
- Remove the absolute-positioned Notes Popover block from `LessonSelectionHost` (lines ~233–299). Keep the provider, the host `ref`, the selection bar, and `useLessonTutorContext` exactly as they are.
- Make the trigger button an icon+label chip sized to match the existing header buttons (matching the `px-2 py-1 text-[11px]` family used by Exit / Enable Focus Mode), instead of the standalone `absolute` pill, so it aligns visually.

### 2. Render it inside both headers in `lesson-panel.tsx`

- Import `LessonNotesButton`.
- Focus bar (`ml-auto flex shrink-0 items-center gap-1` cluster): add `<LessonNotesButton ... />` before the AI Tutor button so the order is: Notes · AI Tutor · Reset · Exit.
- Normal sticky header (`flex shrink-0 items-center gap-1.5` cluster): add `<LessonNotesButton ... />` after Reset (order: Enable Focus Mode · Reset · Notes), keeping it on the right with the other controls.

`ctx` (the `baseContext`) and `lesson` are already in scope in `lesson-panel.tsx`, so no new data plumbing is required.

## Scope / non-goals

- No behaviour changes: highlighting, saving notes, "Ask tutor about note", progress, checkpoints, reset, and focus-mode toggling all keep working identically.
- Notes button placement only; no logic changes.
- All styling uses existing tokens (`border`, `background`, `muted-foreground`, `amber-*` accent for the count) — no hardcoded hex.

## Verification

- Build check (build-errors.log shows "build OK").
- Playwright: open `/academic/dashboard/dbms/study/dbms-c0-t0?view=learn`, screenshot the normal header to confirm Notes sits inline with Enable Focus Mode / Reset and no longer covers them. Toggle focus mode and confirm Notes sits inline with AI Tutor / Reset / Exit and none are obstructed; click Notes to confirm the popover still opens and lists saved highlights.
