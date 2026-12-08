# Interactive Learn tab in the Study workspace

## What changes for the student

The Study tab's subtabs become: **Learn · Materials · Practice · Tutor**.

- **Learn** (new, first tab) — a guided, scrollable interactive lesson for the topic: explanations, diagrams, comparison tables, callouts, inline checkpoints you answer as you go, a practice question block, and a completion banner that hands you off to the next step.
- **Materials** — the current Learn tab, renamed unchanged (topic documents + chapter-wide overview).
- **Practice** and **Tutor** — unchanged.

Progress is saved in the browser per topic, so a student can leave and come back to the same place, with completed sections and answered checkpoints preserved. A progress bar at the top of the lesson shows how far through they are.

The handoff flow at the end of each lesson mirrors the requested journey: finish the lesson → open additional Materials → run Practice (or ask the AI Tutor) → go to Assessments. These are real buttons wired to the existing tabs and routes.

## Authored content

Full lessons (reference depth: 8-12 sections each) for the first three topics of **Database Management Systems → Foundations**:

1. Data vs information
2. DBMS vs file systems
3. Database architecture

Each lesson includes: a "what you'll learn" opener, concept sections, at least one diagram, a comparison table, worked examples, 2-4 inline checkpoint questions with explanations, a set of open-ended "think like an engineer" prompts, and a completion block.

Topics without an authored lesson show a friendly empty state on the Learn tab pointing to Materials and the Tutor, so nothing breaks for the other topics/subjects.

## Technical notes

- **Content model** — `src/components/academic/study/lessons/lesson-types.ts` defines a `Lesson` = ordered array of typed blocks: `prose`, `keyPoints`, `diagram`, `table`, `callout` (info/warn/tip/danger), `code`, `checkpoint` (MCQ with per-option explanation), `reflection`, `complete`. Lessons live in `lessons/dbms-foundations.ts` and are exported from `lessons/index.ts` keyed by `${subjectId}::${topicId}`.
- **Renderer** — `src/components/academic/study/learn/lesson-renderer.tsx` plus small block components. Purely presentational, uses existing semantic tokens (no hardcoded colors), reuses `TutorIcon` for "Ask tutor about this" affordances on section headers.
- **Interactivity** — checkpoints reveal correctness + explanation on select; sections mark read via `IntersectionObserver`; progress bar derives from read sections and answered checkpoints.
- **Persistence** — `src/components/academic/study/learn/lesson-progress.ts`, a `localStorage`-backed hook keyed `academic:lesson:<subjectId>:<topicId>`, hydrated inside `useEffect` to avoid SSR mismatch.
- **Wiring** — in `src/routes/academic.dashboard.$subjectId.study.$topicId.tsx`, extend `ViewKey` to `"learn" | "materials" | "practice" | "tutor"`, default to `learn`, add the segmented link, and render `LessonPanel`. The existing `LearnPanel` component is reused as-is for the Materials view (file renamed to `materials-panel.tsx` with the export renamed to `MaterialsPanel`).
- Tutor context signalling stays the same, so the floating tutor keeps the topic scope.
