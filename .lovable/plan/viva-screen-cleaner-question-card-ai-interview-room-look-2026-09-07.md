# Viva screen: cleaner question card + AI interview room look

Bring the viva/assessment test-taking screen in line with the AI interview experience, and strip away everything that gives away the answer or asks the student to do post-processing work.

## What changes on screen

1. **No answer hints.** The "What the examiner is listening for" list is removed from the live screen. It stays available where it belongs — in the report after the test — so the student never sees the marking points while answering.
2. **No transcript editing.** The transcript box in the review step disappears. Speech is captured silently in the background; all processing of the audio and video happens after the test ends. The review step keeps only playback of the recording and, when re-records are allowed, the Re-record button.
   - Fallback: if the microphone is genuinely unavailable, the student still gets a plain typing box so the attempt is not lost. Otherwise nothing to edit.
3. **No metadata tags.** The Bloom level, difficulty and marks chips are removed from the question card. Only the question number and a single question-type label remain (e.g. "Spoken answer").

## The interview room look

The viva stage adopts the AI interview screen's visual language:

- Full-height dark stage with the gradient backdrop, translucent glass panels, thin top progress line, and a small pill showing whether the examiner is speaking or listening.
- **Real examiner faces** instead of the abstract icon: the four interviewer portraits (Radhika, Deepika, Manoj, Hemanth) are copied over from the AI interview project. A circular portrait sits on the examiner tile with the pulsing speaking rings behind it while the question is being asked, then settles while it listens. The examiner's name and title appear beneath.
- A short **examiner pick** step before the viva begins, so the student sees who will interview them; the choice sticks for the attempt. Default is Radhika if nothing is chosen.
- The candidate camera moves into the matching self-view tile with the same rounded glass frame, name plate and live dot.
- The question text sits in a focused question panel under the examiner, with the same gentle rise-in animation used by the interview screen.
- The recording control row keeps the stop/timer/waveform, restyled to the stage palette.

## Technical notes

- Copy `src/assets/avatars/{radhika,deepika,manoj,hemanth}.png` from the Resume Agent project into this project's `src/assets/examiners/`, and add a small `examiners.ts` catalog (id, name, title, colour, image) — no gateway/Simli fields, these are static portraits.
- Port the presentational pieces only: `stage-panel` / `stage-chip` / `live-pulse` / `animate-pulse-ring` utilities and the `--stage-*` tokens into `src/styles.css` (namespaced so they don't collide), plus local equivalents of `LivePill`, `CandidateVideo` and the question rise animation under `src/components/academic/assessment/stage/`.
- `viva-stage.tsx`: remove the rubric-points block (lines ~289-300), remove the transcript `Textarea` block (lines ~381-397) keeping a mic-failure fallback, and reduce the chip row to question number + type label. Speech recognition keeps running and still writes `response.transcript` silently for post-test grading.
- `avatar-presenter.tsx` and `camera-tile.tsx` gain the portrait/stage treatment so non-viva assessments share the aesthetic.
- No scoring, engine, or results changes — `rubric-grader`, `assessment-engine` and `assessment-result` are untouched, and the report continues to show rubric points and the transcript.

## Verification

Typecheck and build, then a browser pass on the DBMS Foundations viva: confirm no rubric hints, no transcript editor, only the type label on the question, the examiner portrait animating while asking, and the recording/review/next flow still working end to end.
