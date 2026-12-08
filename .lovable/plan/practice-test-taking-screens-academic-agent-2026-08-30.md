# Practice test-taking screens (Academic Agent)

Build a real, multimedia MCQ practice player that opens when a student clicks a practice card, driven by practice sets and the question bank configured in Operations Admin.

## What the student gets

1. **Start screen** — practice set title, subject/chapter/topic, question count, difficulty, time limit, attempts left, and a Start button.
2. **Test player** — one question at a time in the current platform aesthetic (rounded cards, primary accents, RAG chips):
   - Stem can be text, a paragraph, an image, or a video (uploaded URL, YouTube, or a demo file bundled with the app).
   - Options can be words or images (image options render as a selectable 2-column grid with a check overlay).
   - Supports single-choice, multi-select, and true/false questions from the bank.
   - Question palette strip (answered / flagged / unanswered), Previous / Next, Flag for review, timer countdown when the set has a time limit, and auto-submit at zero.
   - Reveal mode honours the Ops setting: `immediate` shows correct/incorrect and the explanation right after answering; `end` defers everything to the results screen.
   - Progress is kept in local storage per attempt so a refresh does not lose answers.
3. **Results screen** — real score computed from the student's answers: percentage ring, correct/incorrect/skipped counts, time taken, per-topic and per-Bloom breakdown, and a per-question review list showing the student's choice, the correct answer, and the explanation. Actions: Retry (if retakes remain), Back to practice, Ask AI Tutor about weak topics.

## Where the questions come from

- Ops Admin → Subject → **Practice sets** defines the set (auto from bank or hand-picked, topic filter, difficulty, Bloom mix, shuffle, reveal, time limit, retakes).
- Ops Admin → Subject → **Question bank** supplies the questions.
- The academic side resolves a practice card to a published Ops practice set for the linked subject; auto sets draw a deterministic sample from the published bank filtered by topic/difficulty/Bloom, manual sets use the fixed list.
- **Fallback**: when a subject has no Ops set or an empty bank, the player generates deterministic demo MCQs (mix of text, image and video questions) so every practice card is playable.

## Media authoring in Operations Admin

Extend the question editor so each question and each option can carry media:

- Stem media: `none | image | video | youtube`, plus a URL field and a "pick demo file" selector listing media bundled in the app (`/public/materials/...`), with an inline preview.
- Option media: per-option optional image URL/demo file with thumbnail preview, alongside the existing text.
- Practice player and the Ops preview render the same media component, so what an admin sees is what a student gets.

## Technical notes

- New types on `QuestionItem` in `src/data/mockStore.tsx`: `media?: { kind: "image" | "video" | "youtube"; url: string; caption?: string }` and `optionMedia?: (string | null)[]`. Purely additive — existing seeded questions keep working.
- New resolver `src/components/academic/practice/practice-engine.ts`: maps `practiceId` → Ops practice set (via `academic-bridge` overrides) → concrete question list, with seeded shuffling and the demo fallback generator.
- New attempt store `src/components/academic/practice/attempt-store.ts`: localStorage-backed in-progress answers plus completed attempts (score, per-question answers, timestamps) keyed by `subjectId::practiceId`.
- New routes:
  - `src/routes/academic.dashboard.$subjectId.practice.$practiceId.take.tsx` — start screen + player.
  - `src/routes/academic.dashboard.$subjectId.practice.$practiceId.result.tsx` — real results from the recorded attempt.
- New components under `src/components/academic/practice/`: `practice-player.tsx`, `question-media.tsx`, `option-grid.tsx`, `question-palette.tsx`, `practice-result.tsx`.
- Practice cards that currently link to `/report` get a Start/Retry link to `/take`; the existing demo report page stays reachable for historical attempts, while attempts taken in-app open the real result view.
- Ops changes limited to `SubjectQuestionsTab.tsx` (media fields + preview) and a small shared media renderer reused by both portals.
- Assessment test-taking screens are explicitly out of scope for this change.

## Verification

TypeScript check, build log, and a browser pass: open a practice card, answer text/image/video questions, submit, and confirm the score and per-question review match the answers given.
