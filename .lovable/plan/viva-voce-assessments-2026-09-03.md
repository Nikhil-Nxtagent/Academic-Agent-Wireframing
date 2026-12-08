# VIVA VOCE assessments

Turn the assessments module into a dual-mode module: regular written/MCQ assessments (as today) and a new **VIVA VOCE** mode where an AI avatar asks the question and the student answers by speaking on camera, within a per-question time limit.

## 1. Ops admin — assessment setup

In the assessment editor (Subject > Assessments > New/Edit), add a prominent toggle at the very top:

```text
[ ] VIVA VOCE (spoken, avatar-led)   — questions are asked by the AI examiner, answered by voice on camera
```

When VIVA VOCE is on, the form changes:

- Question sourcing pulls only from **viva questions** in the assessment bank (auto / hand-pick / custom-authored all stay, but the pool is viva-only).
- Answer-format options disappear — every viva question is spoken.
- New viva-only settings:
  - Thinking time per question (seconds, default 20)
  - Answer time per question (seconds, default 90–120)
  - Follow-up probes per question (0–2, deterministic prompts)
  - Re-record allowed (on/off)
- Proctoring block: camera + microphone are forced on and locked (a viva cannot run without them); full-screen and tab-switch limit stay editable.
- Negative marking and shuffle-options settings are hidden (not meaningful for spoken answers).
- Everything else stays the same: title, instructions, chapters, duration, total marks, pass mark, attempts, adaptive (Elo + IRT) toggle and its precision settings, publishing, and batch schedules with deadlines/late allowance.

Assessment cards in the list get a `VIVA VOCE` badge so the two kinds are easy to tell apart.

## 2. Ops admin — question bank labelling

The assessment question bank gains an explicit **Viva voce** flag on each question, shown as its own badge and its own filter/segment in the bank list.

Rules enforced in the pickers and auto-selection:
- Regular assessments never see or pull viva questions.
- Viva assessments only see and pull viva questions.
- A viva question's editor is simplified: stem (text + optional image/video), rubric points, model answer, expected talking points, difficulty, Bloom level, topic/chapter, marks, answer seconds. No options, no code/essay fields.

Existing questions stay untouched and default to non-viva.

## 3. Student side — the viva test-taking screen

A dedicated viva stage that reuses the **AI avatar interview screen design** from the Resume Agent UI Refresh project (`ee3bf9a9-7614-4a97-b704-c954bc6440c0`): a dark, focused interview stage with a large centred AI examiner avatar that animates while "speaking," the candidate's live camera as a companion tile, the spoken question surfaced under the avatar, and a circular answer-timer ring. This is adapted for viva — one question at a time, voice-only, with per-question recording windows — rather than copied verbatim. We reuse the existing `AvatarPresenter` and `CameraTile` components as the stage building blocks.

Flow per question:
1. Avatar "asks" the question (speaking animation) — thinking-time countdown runs.
2. Recording starts; answer timer counts down with a waveform-style indicator.
3. Student stops early or the timer ends; optional re-record if allowed.
4. Optional follow-up probe from the avatar, then next question.

Bottom bar keeps the existing controls: question progress, mic/camera status, exit-with-confirm, and submit. Full-screen lock, tab-switch tracking and the proctoring signals behave exactly as in regular assessments.

## 4. Results

The viva result page reuses the existing assessment result shell:
- Overall score, pass/fail, attempt history, proctoring integrity band, topic and Bloom breakdowns, and "Your next steps".
- Per-question review shows the question, the recorded answer with a playback control, the transcript, the rubric points covered vs missed, and the awarded marks — using the existing rubric grader.
- Extra viva-only signals: average answer length, response latency and coverage of expected talking points.

## Technical notes

- `QuestionItem` gains `viva?: boolean` (assessment bank only) plus `maxRecordSeconds` reuse; `OpsAssessment` gains `viva?: boolean`, `vivaThinkSeconds`, `vivaAnswerSeconds`, `vivaFollowUps`, `vivaRetake`.
- `assessment-engine.ts` forces `answerFormat: "voice"` for every question in a viva session and filters the bank by the viva flag; regular sessions filter it out.
- `assessment-player.tsx` branches into a `VivaStage` component (new file under `src/components/academic/assessment/`), reusing `AvatarPresenter`, `CameraTile` and the existing voice recorder from `answer-inputs.tsx`.
- Grading continues through `rubric-grader.ts` on the local transcript; adaptive selection continues through the existing hybrid engine using difficulty of viva items.
- All state stays local (mock store + localStorage attempts), consistent with the rest of the module.
