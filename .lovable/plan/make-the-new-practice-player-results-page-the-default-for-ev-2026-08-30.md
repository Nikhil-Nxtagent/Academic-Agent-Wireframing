# Make the new practice player + results page the default for every practice test

Right now every "Start / Retry" button across the Academic Agent already opens the new full-screen player, but two things still make it feel like a Practice Set 2 special:

1. **"View report" still opens the old demo report** for practice cards (practice list, Study practice panel, Custom practice, Areas of Improvement). So a student who finishes a real attempt lands on the new results screen once, then sees the old static report afterwards.
2. **Only Practice Set 2 of DBMS → Data vs Information shows the full media mix.** Other practice sets fall back to a small demo pool that has text, a paragraph scenario and two image questions, but no video, YouTube, audio or true/false.

Assessments are untouched — they keep their existing report screens.

## What changes

### 1. Practice reports always use the new results screen
- "View report" on any practice card resolves the student's most recent stored attempt for that practice set and opens the new results page for it (score cards, weakest-area callout, topic donut, Bloom staircase, question tabs, per-question review).
- If no real attempt exists yet (demo data says "last attempt" but nothing was actually taken), the card shows the new results screen generated from that practice set instead of the old static report, so the experience is consistent.
- Areas of Improvement practice report links point to the same place.
- The old report route stays in place for assessments only.

### 2. Every practice set gets the full multimedia range
- Expand the default practice question pool so any practice set (any subject, any topic) draws from all supported formats: plain text, paragraph scenario, image stem, text question with image options, image stem with multi-select, video stem, YouTube stem, audio stem, and true/false.
- Question text stays topic/subject-aware as it is today, so DBMS, OS, etc. each read naturally.
- Precedence is unchanged: questions configured in Operations Admin still win; the demo pool is the fallback. Practice Set 2's curated showcase stays as-is.

## Technical notes

- `src/components/academic/practice/practice-engine.ts` — broaden `demoQuestions` with the missing media kinds (video / youtube / audio / true-false) using the existing `media-catalog` demo assets; keep `isShowcaseItem` precedence.
- `src/components/academic/practice/attempt-store.ts` — add a helper to read the latest completed attempt for a `(subjectId, practiceId)` key.
- Report links updated in `src/routes/academic.dashboard.$subjectId.practice.tsx`, `src/components/academic/study/practice-panel.tsx`, `src/routes/academic.dashboard.$subjectId.custom-practice.tsx`, `src/components/academic/improvements/academic-improvements.tsx` → `/academic/dashboard/$subjectId/practice/$practiceId/result`.
- `src/routes/academic.dashboard.$subjectId.practice.$practiceId.result.tsx` — when no `attempt` query param is given, load the latest stored attempt; if there is none, build a results view from the practice session so the page never dead-ends.
- No changes to grading, assessment routes, or Operations Admin data model.
