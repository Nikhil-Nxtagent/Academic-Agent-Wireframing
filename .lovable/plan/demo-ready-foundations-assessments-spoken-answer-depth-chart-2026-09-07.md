# Demo-ready Foundations assessments + spoken-answer depth chart (DBMS)

Make the Foundations chapter of DBMS look like a live, already-used system, and give every
spoken answer the interview-style technical-depth wheel from the Resume Agent report.

## Part 1 — The Foundations line-up

| Card | State in the demo | What it shows the client |
| --- | --- | --- |
| Foundations Viva — Try It | Open, ready to take | The AI examiner viva experience, live |
| Foundations Viva — Sample Report | Completed report | Spoken answers, transcripts, depth wheel, integrity |
| DBMS Viva Voce (6 questions) | Completed report | A longer viva across topics, multiple attempts |
| DBMS Round 1 | Open, ready to take | A general assessment with every question style |
| Foundations — Objective Quiz | Completed report | Choice-heavy: single, multi-select, true/false, image, video, audio |
| Foundations — Mixed Paper | Completed report | Written, essay, code and spoken answers graded on rubrics |
| Foundations — Adaptive Test | Completed report | Adaptive question selection, ability and confidence |

Everything is local demo data — a real attempt always replaces the demo one for that card.

### What each report contains
- Score with pass/fail band, time taken, correct / incorrect / skipped.
- Question-by-question review with the student's answer, the model answer and rubric coverage.
- Two or three attempts on most cards, so trend lines and attempt history are alive.
- "Your next steps" plan linking into the matching lessons and practice.

### The "open" assessment (DBMS Round 1)
Rebuilt so its paper walks through every question style: single-choice, multi-select on a
diagram, video-stem, audio-stem, true/false, short written, essay with a word range, SQL code
with starter code, and a spoken answer on camera. Duration, marks and pass mark adjusted.

## Part 2 — Technical depth wheel for spoken answers

On viva reports, and on spoken questions inside general assessments, each question gains an
interview-style depth breakdown:

- A sunburst wheel with one petal per component — **Concept accuracy, Terminology, Reasoning,
  Examples, Communication**. Petal length is that component's score; colour follows the
  score band; the centre shows the overall depth score for that answer.
- Clicking (or arrow-keying to) a petal opens that component's detail card underneath: what
  it measures, the score with its band, a short note on this specific answer, and guidance on
  how to improve. A compact switcher lets the client move between components without the wheel.
- The wheel appears per question — expanding a spoken question in the review list reveals its
  own wheel and detail card. Choice, written and code questions keep their current review.

## Part 3 — Proctoring at test level

Proctoring stays a single test-level panel (integrity score, band, event timeline) at the top
of the report rather than repeating per question — it is already there; it will be moved into
its own clearly-labelled overall section and kept out of the per-question blocks.

## Technical notes

- `src/data/mockStore.tsx` — retune the seeded DBMS Ops assessments: give `ops_as_dbms_1`
  (DBMS Round 1) a mixed-format question list from the assessment bank (adding missing
  short/essay/code/voice/media bank items), and add published Foundations assessments
  `ops_as_dbms_found_objective`, `ops_as_dbms_found_mixed`, and `ops_as_dbms_found_adaptive`
  (`adaptive: true`, auto mode) so the report styles differ.
- `src/components/academic/assessment/demo-attempts.ts` — add a seeding pass for configured
  Ops assessments in Foundations, driven by a blueprint list (assessment id → target score,
  attempts, days ago). Exclude `ops_as_dbms_viva_take` and `ops_as_dbms_1` so they stay
  unattempted. Reuse `buildDemoAttempt` / `gradeWritten`, and add more spoken and written demo
  answers so the cards do not read identically.
- `src/routes/academic.dashboard.$subjectId.assessments.tsx` — run the seeding on mount (today
  it only runs on the results and improvements pages) so cards show Attempted, the score chip
  and View report immediately. This also fixes the Sample Report viva card reading
  "Not attempted". `ConfiguredCard` gains the score chip and last-attempt date.
- New `src/components/academic/assessment/depth/` — port the presentational sunburst from the
  reference project (`src/components/history/tech-sunburst.tsx`, plus the band colour helper,
  `component-switcher.tsx` and the metric detail card) as local components with academic
  wording; no dependency on the other project at runtime.
- New `depth-model.ts` — derive the five component scores deterministically from the existing
  `RubricResult` for that answer (coverage → concept accuracy and examples, keyword hits →
  terminology, depth → reasoning, structure → communication), plus a short per-component note.
  No grading-engine change: the rubric result already stored on each outcome is the only input.
- `src/components/academic/assessment/assessment-result.tsx` — render the wheel + detail card
  inside the expanded review block when `q.answerFormat === "voice"`; leave other formats
  untouched; keep the proctoring panel as a single overall section.

## Verification

Load the DBMS Foundations assessments tab: two viva reports plus three general reports open
the new results page with varied question types; spoken questions show the depth wheel and
open the right detail card on click; proctoring appears once per report;
"Foundations Viva — Try It" and "DBMS Round 1" start fresh.
