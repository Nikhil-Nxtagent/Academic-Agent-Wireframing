# Full subject-level authoring in Operations Admin

Goal: for any subject (e.g. Database Management Systems), an operations admin can configure everything the student sees — flashcards, a real question bank, chapter/topic content and materials, practice sets, interactive Learn lessons, and subject-level assessments scheduled batch-wise — without a code change.

## What exists today

The subject page (`/ops/subjects/:id`) already has tabs for Content, Subject setup, Interactive lessons, Flashcards, and Practice & assessments. Current limitations:

- Practice sets store only a title, difficulty, question count and Bloom tags — there are no actual questions behind them.
- Assessments have a single global open/close window; no batch-wise scheduling.
- Interactive lessons can only be *bound* to a topic by picking from a code-defined catalog (`LESSON_CATALOG`); an admin cannot author or import a new one.
- Topic-level settings (difficulty, Bloom level, minutes, published) exist in the store but are not editable in the Content tab.

## Plan

### 1. Question bank (new tab)

A per-subject bank of reusable questions, the backbone for practice, assessments and flashcards.

Each question: stem, question type (MCQ single / multi / true-false / short answer), options with correct flags, explanation, chapter, topic, Bloom level, difficulty, marks, tags, published flag.

Tab features:
- Filterable table (chapter, topic, Bloom, difficulty, status) with search.
- Add / edit / duplicate / delete, bulk publish and bulk delete.
- **Bulk import/export via CSV and JSON** so an admin can load hundreds of questions at once, plus a downloadable template.
- Coverage strip: questions per chapter/topic and per Bloom level, so gaps are visible.

### 2. Practice sets become real

Practice sets get two composition modes:
- **Manual** — pick specific questions from the bank.
- **Auto rule** — choose scope (subject / chapter / topic), Bloom mix, difficulty mix and count; questions are drawn from the bank at attempt time.

Plus attempt settings: shuffle questions/options, show answers immediately or at the end, time limit (optional), retakes.

### 3. Flashcards tab upgrade

- Keep manual authoring, add **"Generate from question bank"** (pick chapter/topic, converts MCQs into cards).
- CSV/JSON import/export in the same format as the question bank.
- Topic grouping, publish toggles, reorder.

### 4. Chapters, topics and materials

Content tab extended with the per-topic settings that already exist in the data model:
- Difficulty, Bloom level, estimated minutes, published, assessed — edited inline in a topic drawer.
- Topic reordering (chapters already reorder).
- Material rows gain ordering and an "attach to Learn lesson" hint.
- Per-topic completeness chips: materials / lesson / flashcards / questions present or missing.

### 5. Interactive Learn lessons — scalable authoring

Three ways to get a lesson onto a topic, all landing in the same schema:

1. **Bind from catalog** (today's behaviour) — code-authored lessons stay first-class.
2. **Author in the portal** — a section/block builder using the existing lesson block types: prose, key points, diagram flow, table, callout, code, checkpoint (MCQ with per-option "why"), reflection, interactive widget (pick a registered widget variant), and SQL exercise (table, starter query, tasks with solutions/hints).
3. **Import JSON** — paste or upload a lesson JSON matching the schema, with validation errors shown inline; export any lesson back out as JSON.

Scalability rules that make this work:
- The lesson JSON schema is the single contract. Code lessons and admin-authored lessons are merged into one registry keyed by `subjectId::topicId`, admin content taking precedence when published.
- Interactive widgets stay in code but are exposed as a **registered widget library** (id, title, description, preview). Authoring a lesson means choosing widgets, not writing components — so new widgets ship once and become available to every client.
- A live preview pane renders the lesson exactly as the student Learn tab will.
- Draft/publish per lesson; unpublished lessons never reach students.

### 6. Assessments with batch-wise scheduling

Assessment definition: title, instructions, chapters/topics covered, question selection (manual from bank or auto rule), total marks, duration, attempts, negative marking, proctor/shuffle flags, pass mark.

Separate **schedules** list per assessment: each row is a batch (and optional section) with its own opens-on/closes-on date-times and status. One assessment can therefore run for Batch A this week and Batch B next week. A schedule board shows all upcoming windows for the subject.

### 7. Readiness

The subject page header gains a small readiness bar — chapters, topics, materials, questions, flashcards, lessons, practice, assessments — each with done/missing state, feeding the existing `/ops/setup` checklist.

## Technical notes

- All state stays in the client-side store (`src/data/mockStore.tsx`); no backend. New entities: `QuestionItem`, `PracticeSetComposition`, `AuthoredLesson`, `AssessmentSchedule`; extensions to `OpsPracticeSet` and `OpsAssessment`. Every record carries `institutionId` so tenants stay separated, and every write goes through the existing audit wrapper.
- New tabs on `/ops/subjects/:subjectId`: Question bank, plus rebuilt Practice, Assessments and Lessons tabs; new components under `src/components/ops/subject/`.
- Lesson authoring reuses `src/components/academic/study/lessons/lesson-types.ts` as the schema and the existing `lesson-blocks.tsx` renderer for preview — no duplicate rendering logic.
- The bridge in `src/data/academic-bridge.ts` is extended to publish questions, practice compositions, authored lessons and batch schedules, so the Academic Agent picks them up. It stays the single swap-point for a real API later.
- Existing Partner University demo content is preserved; the DBMS lessons remain code-authored and simply appear in the merged registry.

## Build order

1. Question bank tab + store model + CSV/JSON import-export
2. Practice sets rebuilt on the bank (manual + auto rules, attempt settings)
3. Flashcards upgrade (generate from bank, import/export)
4. Content tab: topic settings drawer, ordering, completeness chips
5. Lesson authoring: schema registry merge, block builder, JSON import/export, live preview
6. Assessments: question selection + batch-wise schedules board
7. Readiness bar and bridge wiring
