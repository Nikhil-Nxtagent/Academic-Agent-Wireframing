# Audio questions + a better results page

Two changes: a new listen-and-answer question format across the practice player and Operations Admin, and a visual upgrade of the practice results page.

## 1. Audio questions

- A question stem can now be **audio**: the student sees the prompt text plus an audio player, listens, then picks from the options (text or image options, single or multi, same as today).
- Player shows a clear audio card: play/pause, scrub bar, duration, replay button, and an optional caption/transcript hint. It uses the same rounded-card aesthetic as the existing image/video stems.
- Audio also renders in the results review, so a student can replay the clip while reading the explanation.
- The Practice Set 2 showcase gains one audio question so the demo covers audio too.

## 2. Authoring in Operations Admin

- In Subject → Question bank, the stem media type list gains **Audio** alongside none/image/video/YouTube.
- Same authoring pattern as today: paste a URL or pick a bundled demo file, with an inline player preview so the admin hears exactly what the student hears.
- A demo audio clip is added to the bundled media catalog so admins can pick one without hosting a file.

## 3. Results page UI

- **Summary header**: keep the score ring, but tighten the stat pills into a small stat grid (correct / incorrect / skipped / time / accuracy) with clearer labels.
- **Topics and Bloom levels**: replace the two plain bar lists with a cleaner breakdown card — each row gets a labelled chip, a count, a percentage, and a RAG-coloured track, with Bloom levels shown in cognitive order (Remember → Create) rather than arbitrary order. Weakest topic and weakest Bloom level are called out so the student knows where to focus, with an "Ask AI Tutor" shortcut on that callout.
- **Question tabs**: redesign the number strip — larger rounded tabs with a status icon (tick / cross / dash) plus the number, a bottom status bar in green/red/grey, a filter row (All / Incorrect / Skipped / Flagged) that narrows the strip, and a clear active state. Sticky at the top of the review section while scrolling, keyboard-navigable with arrow keys.
- The selected question card gets a tighter header (Q number, topic chip, Bloom chip, marks, status badge) and the explanation panel stays as-is.

## Technical notes

- Add `"audio"` to the media kind union in `practice-types.ts` and `QuestionMedia` in `src/data/mockStore.tsx`; render an audio branch in `question-media.tsx`.
- Extend `DEMO_MEDIA` in `media-catalog.ts` with an audio entry; add the media-kind option and preview in `src/components/ops/subject/SubjectQuestionsTab.tsx`.
- Add the showcase audio question in `practice-engine.ts` (Practice Set 2 list stays eight questions unless you'd like nine — this plan makes it nine so no existing combination is dropped).
- Results changes are confined to `src/components/academic/practice/practice-result.tsx` plus small shared styling; grading, attempt storage, and routing are untouched.

## Verification

TypeScript check, build log, and a browser pass through Practice Set 2: play the audio question, answer, submit, and confirm the new tabs, filters, and breakdown cards behave.
