# Assessment test-taking + results (proctored, AI-avatar led)

Assessments get the same end-to-end treatment practice just got — Ops Admin setup, a real player, a real results page — plus the things that make an assessment an assessment: batch assignment with deadlines, an AI avatar presenting each question, mixed answer formats (MCQ, essay, short text, code), a live candidate camera, and proctoring on the report.

## 1. Ops Admin — assessment setup

The assessment editor gains the controls the practice set already has, plus assessment-only ones:

- **Adaptive (Elo + IRT)** toggle, identical to practice: start difficulty, length, minimum questions, early stop, coverage (spread / weakest), precision target (Standard / High). Off by default; when off, the fixed question list is served in order.
- **Question sourcing**: Auto from the assessment bank / hand-picked / on-the-fly custom questions — reusing the practice patterns.
- **Answer formats per question** in the assessment bank: MCQ, multi-select, true/false, short text, long essay (word limit, default 400–500), and code (language + starter snippet). Each carries a rubric so it can be scored.
- **Assign to batches**: pick one or more batches/sections, set open date, deadline (close date/time), attempts allowed, duration, and late-submission on/off. Assigned batches show as chips on the assessment card, and a schedule row per batch drives student visibility.
- **Proctoring** block: require camera, require fullscreen, flag tab switches, disable copy/paste — plus a weighting for how heavily flags reduce the integrity score.

## 2. Student — assessment test-taking screen

Full-screen, aesthetically in line with the AI interview agent screens: dark, focused, centred question stage with a presenter panel on one side and the candidate camera tile on the other.

- **AI avatar presenter** (left/top): a silent animated avatar that "presents" each question — subtle talking/idle motion, speaking ring, and the question stem typed out beside it. No audio; the question is always fully readable as text.
- **Candidate camera tile**: live webcam preview pinned in a corner, with a recording dot and a pre-test camera/mic check step before the assessment starts.
- **Answer surfaces**, chosen by the question type — every practice question type is supported, plus four new ones:
  - MCQ / multi-select / true-false — the existing option cards, including image options and audio-listening questions.
  - Short text — single compact box with a character counter.
  - Essay — large editor with a live word counter, 400–500 word guidance and a hard cap, plus autosave.
  - Code — monospace editor with language label, line numbers, and a reset-to-starter action.
  - Voice / verbal — record a spoken answer with the browser mic: press-to-record, waveform level meter, timer, re-record, and playback before moving on. The recording is transcribed with the browser's built-in speech recognition where available, and the transcript is what gets rubric-scored (the audio is kept locally for playback in the review).
- Question stems carry the full media set, on any answer type: text, paragraph, image, video, YouTube, audio — and combinations (e.g. an image plus text stem feeding an essay answer).
- Everything else practice has carries over: timer with auto-submit, flag for review, question palette, resume-after-refresh, and the Exit → confirm → resume flow.
- Adaptive assessments serve one question at a time from the pool, using the same hybrid engine — essay, code and voice items get IRT parameters too, so they can be adaptively selected alongside MCQs.


## 3. Results page

Same structure as the practice result (score ring, per-question navigation strip, topic donuts, Bloom staircase, attempt-history dropdown, adaptive mastery band and confidence curve when adaptive is on), with additions:

- **Proctoring & integrity panel**: an integrity score out of 100 with a RAG band, plus a timeline of flagged events (tab switches, fullscreen exits, camera gaps, paste attempts, idle stretches) and a one-line verdict. These values are generated deterministically per attempt for the demo — no real monitoring is performed.
- **Written, code and spoken answers** in the review: the student's essay/short/code answer — or the voice recording with its transcript and a replay control — shown next to the model answer, with a rubric breakdown (coverage of key points, structure, length) and the score it earned. Scoring is a deterministic local rubric, consistent for the same answer — not an LLM.
- **Section split**: objective score vs written/code/spoken score, so the student sees where marks came from.

## Technical notes

- New `src/components/academic/assessment/` mirroring the practice folder: `assessment-types.ts`, `assessment-engine.ts` (resolves an Ops assessment + schedule to a concrete session, demo fallback included), `assessment-attempt-store.ts` (localStorage progress + attempts), `assessment-player.tsx`, `avatar-presenter.tsx`, `camera-tile.tsx`, `answer-inputs.tsx` (essay / short / code / voice recorder), `proctoring.ts` (deterministic event + integrity generation), `rubric-grader.ts`, `assessment-result.tsx`.
- The adaptive stack is reused unchanged: `practice/adaptive-engine.ts`, `irt.ts`, `item-calibration.ts` are imported by the assessment engine rather than duplicated; non-MCQ items map their rubric score into the same 0–1 `answerScore` the engine expects.
- `mockStore.tsx`: `OpsAssessment` gains the adaptive fields (mirroring the practice set), `proctoring` settings, and `mode: "manual" | "auto" | "custom"`; `AssessmentSchedule` gains `dueAt` / `allowLate`. `QuestionItem` gains `"essay" | "code" | "voice"` types with `wordLimit`, `language`, `starterCode`, `maxRecordSeconds` and `rubricPoints`; media stems stay shared with the practice bank, so any answer type can carry image / video / YouTube / audio.
- New routes: `academic.dashboard.$subjectId.assessments.$assessmentId.take.tsx` and `...result.tsx`; existing assessment cards link Start / Retake / View report to them, and the current demo report route stays reachable.
- Ops edits are confined to `SubjectAssessmentsTab.tsx` (adaptive block, batch assignment + deadline, proctoring block) and `QuestionEditor.tsx` (new answer formats + rubric fields).
- Camera uses `getUserMedia` for the live preview only — no recording, upload, or frame analysis. Voice answers use `MediaRecorder` plus the browser's built-in speech recognition when available (typed fallback when it is not), stored locally with the attempt. Proctoring numbers on the report are simulated.

## Verification

Typecheck and build, then a browser pass: configure an adaptive proctored assessment in Ops, assign it to a batch with a deadline, take it as a student through MCQ / essay / short / code questions with the camera on, submit, and confirm the score, rubric feedback, mastery band, and integrity panel all render.
