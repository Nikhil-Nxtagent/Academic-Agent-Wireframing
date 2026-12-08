# Two Viva demo cards under Foundations (Assessments tab)

## Goal

On the Academic Agent subject Assessments page (DBMS), the **Foundations** chapter section gains two Viva voce cards, fully mock-data driven:

1. **Foundations Viva — Sample Report** — already "completed"; clicking **View report** opens a rich, pre-populated Viva results page (score, per-question rubric breakdown, transcripts, proctoring integrity, next-steps plan).
2. **Foundations Viva — Try It** — not attempted; clicking **Start** opens the real test-taking experience (dark stage, animated AI avatar asking questions aloud, camera tile, think/record countdown, voice answer with live transcript).

## How it works today (verified)

- Published Ops assessments reach the student tab via `useAcademicSubjectOverride(subjectId).assessments`, but render only in the top "Published assessments" section — never inside the Foundations chapter section.
- The take route + `buildAssessmentSession` already resolve a configured Viva assessment by exact id and render `VivaStage` — so a "Try It" card needs no new player work.
- The result route renders any stored `AssessmentAttempt` (including `viva` badge, rubric, transcripts, proctoring) — so a "Sample Report" card only needs a seeded attempt in localStorage (`assessment.attempts.v1`, key `dbms::<assessmentId>`).
- Six published Viva questions (`qb_viva_dbms_1..6`, Foundations/Relational Model/Transactions topics, with model answers + rubric points) already exist in `mockStore.tsx`; `dbmsChapterId("Foundations")` gives the Ops chapter id.

## Changes

### 1. Seed two demo Viva assessments — `src/data/mockStore.tsx`
- `ops_as_dbms_viva_report` — "Foundations Viva — Sample Report": `viva: true`, Foundations chapter only, manual mode with `qb_viva_dbms_1`, `qb_viva_dbms_2` (+ one more Foundations-flavoured question if needed), 10 min, pass 50%, think 20s / answer 120s, 1 follow-up, re-record on, camera+mic+fullscreen proctoring, `published: true`.
- `ops_as_dbms_viva_take` — "Foundations Viva — Try It": same shape, its own question subset (`qb_viva_dbms_1`, `qb_viva_dbms_2`), so taking it never clashes with the report demo.

### 2. Seeded completed attempt — new `src/components/academic/assessment/demo-attempts.ts`
- Mirrors the practice `demo-attempts.ts` pattern. Exports `seedVivaDemoAttempt(subjectId, assessment, questions)`:
  - Builds a deterministic `AssessmentAttempt` for `ops_as_dbms_viva_report`: voice responses with realistic spoken-style transcripts (one strong answer, one partial), per-question `rubric` results via the existing `gradeWritten`, plausible `seconds`, `viva: true`, and simulated proctoring events + integrity score via `simulateCameraEvents`/`integrityScore`.
  - Writes via `appendAssessmentAttempt` only when `loadAssessmentAttempts(key)` is empty — never overwrites a real attempt.

### 3. Show configured assessments inside their chapter section — `src/routes/academic.dashboard.$subjectId.assessments.tsx`
- In the chapter loop, map configured assessments to a chapter by matching `a.chapterIds` against `override.chapters` (id → name) and comparing with the academic chapter name; matching assessments render as cards inside that chapter section (Viva/Adaptive badges, question count, duration, attempted state — same card design as the current "Published assessments" rows).
- One-time `useEffect` calls `seedVivaDemoAttempt("dbms", …)` using the override's `assessmentQuestions`, so the Sample Report card immediately shows **Attempted** + **View report**, and Try It shows **Start**.
- Keep the top "Published assessments" section as-is (the two demo cards also appear there; harmless duplication, and it keeps Ops-published items discoverable).

## Verification

- `bunx tsgo --noEmit` and production build pass.
- Playwright (auth bypass `nxt.unlocked`): `/academic/dashboard/dbms/assessments` shows both Viva cards under Foundations → Sample Report opens a populated Viva report → Try It opens the avatar/camera/voice stage.

## Not in scope

- No backend, no real audio upload — recordings stay local, as with the rest of the Viva module.
- No changes to Ops admin authoring or other subjects.
