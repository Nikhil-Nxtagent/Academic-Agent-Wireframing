# Data model

Derived from the live TypeScript types in `src/data/mockStore.tsx`, `src/data/tutor-config.ts`
and `src/data/academic-bridge.ts`. Table names and columns match `schema.sql`.

Every table below except `institutions`, `profiles` and the pure join tables carries
`institution_id`. That column is the tenancy key and the basis of every RLS policy.
All tables carry `created_at` / `updated_at`; content tables also carry `deleted_at`
for soft delete.

## 1. Tenancy & identity

| Table | Purpose | Natural key | Notes |
|---|---|---|---|
| `institutions` | One partner university/college | `slug` | Holds branding + grading config (`grading_scheme`, `pass_mark`, `rag_red`, `rag_green`, `weak_topic_threshold`) currently in the `Institution` type |
| `profiles` | One row per human with a login | `(institution_id, email)` | Mirrors `auth.users`; replaces `AdminUser` |
| `user_roles` | Role grants | `(user_id, institution_id, role)` | Separate table by design — never a column on `profiles` |

`app_role` = `student | faculty | hod | dean | ops_admin`. The current frontend `Role`
type only has `faculty | hod | dean`; students and ops admins become first-class here.

## 2. Institution structure

| Table | Parent | Natural key | Frontend source |
|---|---|---|---|
| `campuses` | institution | `name_key` / `code` | `Campus` — a partner may run several campuses; `code` always extends `institutions.code` (KLU → KLU-MAIN) |
| `schools` | campus | `name_key` | `School` (`deanId` → `dean_id`, the primary dean; `campusId` → `campus_id`) |
| `school_deans` | school | `(school_id, profile_id)` | `School.deanIds` — an institute can have several deans; `is_primary` marks the one shown first |
| `departments` | school | `name_key` | `Department` (`hodId` → `hod_id`) |
| `programs` | department | `code` | `Program` |
| `semesters` | institution | `code` | `Semester` — label and code only; dates live per campus |
| `campus_terms` | campus + semester | `(campus_id, semester_id)` | `CampusTerm` — that campus's start/end dates and its `is_current` flag (partial unique index enforces one running term per campus) |
| `batches` | department + semester | `(semester_id, name_key)` | `Batch` / `Section` — **batch and section are the same entity**; `Section` is dropped. `semester_id` ties the batch to one academic term and `rolled_from_id` records a roll-forward |
| `subjects` | department | `code` | `Subject` + `SubjectMeta` merged (credits, type, outcomes, `bloom_targets`, `academic_key`) |
| `chapters` | subject | — | `Chapter` |
| `topics` | chapter | — | `Topic` + `TopicMeta` merged (difficulty, bloom level, minutes, published, assessed) |

`name_key` is the normalised name (`lower(trim(name))`, collapsed whitespace) that the
frontend's `src/lib/entityMatch.ts` already computes. The unique index on it is what
stops "CSE-A 2025" and "cse-a  2025" forking into two batches during import.

### Terms govern what is live

Every batch belongs to exactly one `semesters` row, and the term is scheduled per
campus in `campus_terms`. The term whose `campus_terms` row is `is_current` for a
given campus is the live one there — two campuses can run different terms at once,
and a campus with no row for a term simply has not set that term up. The live term: only its batches drive content release, new enrolment and new
attempts. Earlier terms remain fully readable — students, faculty and admins pick
a past term from the term dropdown and see that term's batches, subjects and
results as read-only history.

Moving a cohort forward is a roll-over, never an edit: copy the batch into the
next term (`rolled_from_id` points at the source) along with its students,
subjects and teaching assignments. The old row and its results stay untouched.

## 3. People, enrolment, teaching

| Table | Purpose |
|---|---|
| `students` | Student record. `user_id` is null until the student first logs in. Unique on email; unique on roll number when present |
| `student_subjects` | Explicit subject enrolment with `source` = `batch \| manual \| import`, so a batch re-sync can replace inherited rows without wiping manual ones |
| `batch_subjects` | Which subjects a batch studies (was `Batch.subjectIds`) |
| `teaching_assignments` | `(subject, faculty, batch)`. `batch_id` null means subject owner/coordinator (was `Subject.facultyId`) |
| `staff_scopes` | HoD/dean reach beyond direct teaching (was `AdminUser.assignments`) |

Arrays on the frontend (`Student.enrolledSubjectIds`, `Batch.studentIds`,
`Batch.subjectIds`) all become join tables — required for 10k-student tenants.

## 4. Content authoring

| Table | Frontend source |
|---|---|
| `materials` | `ContentMaterial` + `LearningMaterial`, with `storage_path` added for uploads |
| `questions` | `QuestionItem` — the shared bank behind practice, assessments and the tutor |
| `flashcards` | `FlashcardItem` |
| `lessons` | `AuthoredLesson` + `LessonBinding` merged: either `lesson_key` (bind a built-in lesson) or `body` (authored JSON matching `src/components/academic/study/lessons/lesson-types.ts`) |

`questions.correct_indexes` and `questions.answer_text` are answer keys. They must never
be selected by a student session — see `access-control.md`.

## 5. Practice & assessment definitions

| Table | Frontend source |
|---|---|
| `practice_sets` (+ `practice_set_questions`) | `OpsPracticeSet`; `mode` = `manual` (fixed list) or `auto` (drawn from bank at attempt time) |
| `assessments` (+ `assessment_questions`) | `OpsAssessment` + `Assessment` merged |
| `assessment_schedules` | `AssessmentSchedule` — one window per batch, unique on `(assessment_id, batch_id)` |

## 6. Student activity (the high-volume half)

These do not exist in the frontend today; they are demo/derived values. They are the
tables the backend must get right.

| Table | Grain | Written by |
|---|---|---|
| `attempts` | One assessment or practice run | Student session |
| `attempt_responses` | One answer within an attempt | Student session |
| `flashcard_reviews` | One flashcard answered | Student session |
| `lesson_progress` | One student × topic, checkpoint counters | Learn tab |
| `topic_mastery` | One student × topic rollup | Job/trigger from `attempt_responses` |
| `subject_progress` | One student × subject × semester rollup | Job/trigger |

`topic_mastery` and `subject_progress` are denormalised on purpose: the heat map,
weak-topic card, RAG rings, Bloom staircase and every admin analytics screen read from
them instead of aggregating raw responses per request.

Bloom-level analytics come from `questions.bloom_level` joined through
`attempt_responses`; no separate table is needed.

## 7. AI Tutor

| Table | Purpose |
|---|---|
| `tutor_configs` | Institution-level row (`subject_id` null) plus per-subject override rows; `config` is a partial `TutorConfig` merged at read time by the existing `mergeTutorConfig` logic |
| `tutor_conversations` | ChatGPT-style history, scoped to subject/chapter/topic |
| `tutor_messages` | Turns, with `payload` for practice cards and citations, plus token counters for cost tracking |

The model provider key is a server-side secret. The client never calls the provider.

## 8. Bulk import & audit

| Table | Purpose |
|---|---|
| `import_jobs` | One upload; progress counters let the wizard poll while chunks commit |
| `import_row_errors` | Per-row errors/warnings, backing the "download error rows" CSV |
| `audit_log` | `AuditEntry`, plus an `import` action for bulk operations |

## Fields dropped or reshaped

- `StoreData.ownership` (side-map) → `institution_id` column everywhere.
- `Section` → merged into `batches`.
- `SubjectMeta` / `TopicMeta` → folded into `subjects` / `topics`.
- `LearningProgress` → split into `subject_progress` (rollup) and `topic_mastery` (weak topics).
- Faculty-only cohort/library entities (`Cohort`, `CohortAction`, `LibraryFolder`,
  `LibraryItem`, `CohortAssignment`) are intentionally **out of scope for phase 1**;
  they belong to the Faculty portal and can be added later with the same shape.
