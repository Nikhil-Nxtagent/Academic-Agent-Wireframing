# API contract

Derived from what the UI actually calls today. Every endpoint is tenant-scoped: the
institution comes from the caller's session, never from the request body.

Two transports are acceptable and can be mixed:

- **Direct table reads** through the generated Supabase client, protected by RLS — best
  for simple list/detail screens.
- **Server functions / RPC** — required whenever the response must hide answer keys,
  aggregate across many rows, or write in bulk.

Anything marked **RPC required** must not be a raw table read.

## Conventions

- Lists accept `?limit=` (default 50, max 500), `?cursor=`, `?q=`, plus resource filters.
- List responses: `{ items: T[], nextCursor: string | null, total?: number }`.
- Errors: `{ error: { code, message, field? } }` with HTTP 4xx/5xx.
- Timestamps ISO-8601 UTC. IDs are uuid strings.
- Mutating endpoints accept `Idempotency-Key` and are safe to retry.

---

## Operations Admin

### Structure

| Screen | Method | Path | Notes |
|---|---|---|---|
| Institution settings | `GET/PATCH` | `/institutions/current` | branding + grading thresholds |
| Structure tree | `GET` | `/structure/tree` | **RPC required** — one nested payload: schools → departments → batches/subjects → faculty/HoD counts |
| Departments | `GET/POST/PATCH/DELETE` | `/departments[/:id]` | |
| Programs | `GET/POST/PATCH/DELETE` | `/programs[/:id]` | |
| Batches | `GET/POST/PATCH/DELETE` | `/batches[/:id]` | POST rejects a duplicate `name_key` with `409 duplicate_batch` and returns the existing record |
| Subjects | `GET/POST/PATCH/DELETE` | `/subjects[/:id]` | |
| Chapters/topics | `GET/POST/PATCH/DELETE` | `/subjects/:id/chapters`, `/chapters/:id/topics` | reorder via `PATCH /chapters/reorder` with `{ ids: [] }` |
| Semesters | `GET/POST/PATCH` | `/semesters[/:id]` | `PATCH /semesters/:id/current` sets the active term |

### People & assignments

| Screen | Method | Path | Notes |
|---|---|---|---|
| Faculty list | `GET/POST/PATCH` | `/staff[/:id]` | creates `profiles` + `user_roles` + invite |
| Appoint HoD | `PUT` | `/departments/:id/hod` | `{ userId }` — also grants the `hod` role and a `staff_scopes` row |
| Appoint dean | `PUT` | `/schools/:id/dean` | same shape |
| Teaching grid | `GET` | `/assignments` | filters: `departmentId, semester, facultyId, unassignedOnly, q` |
| Bulk reassign | `POST` | `/assignments/bulk` | `{ subjectIds[], facultyId }` — one audit entry |
| Batch enrolment | `POST/DELETE` | `/subjects/:id/batches` | `{ batchIds[] }`; students inherit via `student_subjects` |
| Students | `GET/POST/PATCH/DELETE` | `/students[/:id]` | list is cursor-paginated and must handle 10k rows |

### Bulk import (students and structure)

| Step | Method | Path | Notes |
|---|---|---|---|
| Start | `POST` | `/imports` | `{ kind: 'students' \| 'setup', fileName, totalRows, options }` → `{ jobId }` |
| Commit chunk | `POST` | `/imports/:jobId/rows` | `{ rows: [...] }`, max 500 rows. **Idempotent upsert by natural key**: department `name_key`, batch `name_key`, subject `code`, faculty `email`, student `roll_key` then `email_key`. Never auto-merges near matches — the client already resolved them |
| Progress | `GET` | `/imports/:jobId` | counters + status, polled by the wizard |
| Errors | `GET` | `/imports/:jobId/errors` | backs the error-rows CSV download |
| Finish | `POST` | `/imports/:jobId/finish` | writes one `audit_log` entry summarising the run |

Server-side validation must repeat the client rules in `src/lib/studentImport.ts`
(required fields, email format, in-file duplicates, cross-record email/roll collisions).
The client checks are UX, not a security boundary.

### Content authoring

| Screen | Method | Path |
|---|---|---|
| Question bank | `GET/POST/PATCH/DELETE` | `/subjects/:id/questions[/:qid]`; `POST /questions/import` for CSV/JSON |
| Flashcards | `GET/POST/PATCH/DELETE` | `/subjects/:id/flashcards[/:fid]` |
| Materials | `GET/POST/PATCH/DELETE` | `/subjects/:id/materials[/:mid]`; `POST /materials/upload-url` returns a signed upload URL |
| Practice sets | `GET/POST/PATCH/DELETE` | `/subjects/:id/practice-sets[/:pid]` |
| Assessments | `GET/POST/PATCH/DELETE` | `/subjects/:id/assessments[/:aid]` |
| Schedules | `GET/PUT` | `/assessments/:id/schedules` — `{ schedules: [{ batchId, opensAt, closesAt }] }`, replaces the set |
| Interactive lessons | `GET/PUT` | `/topics/:id/lesson` — `{ lessonKey }` or `{ body }` (validated against the Lesson JSON schema before save) |
| Tutor config | `GET/PUT` | `/tutor-config`, `/subjects/:id/tutor-config` — returns raw and merged |

---

## Academic Agent (student)

| Screen | Method | Path | Notes |
|---|---|---|---|
| Bootstrap | `GET` | `/me` | profile, roles, institution branding/thresholds, enrolled subjects. Replaces `academic-bridge.ts` |
| Subject list | `GET` | `/me/subjects` | with `subject_progress` rollups for the ring cards |
| Subject dashboard | `GET` | `/me/subjects/:id/overview` | **RPC required** — KPIs, Bloom actual vs target, `topic_mastery` heat map, weak topics |
| Study tree | `GET` | `/subjects/:id/outline` | chapters, topics, published materials, lesson availability |
| Material | `GET` | `/materials/:id` | returns a short-lived signed URL for private files |
| Lesson | `GET` | `/topics/:id/lesson` | resolved lesson JSON (authored row wins over built-in key) |
| Lesson progress | `PUT` | `/topics/:id/progress` | `{ checkpointsDone, checkpointsTotal, completed, lastBlockId }` |
| Flashcards | `GET` | `/subjects/:id/flashcards` | **RPC required** — `correct_index`/`explanation` withheld until answered, or returned only for the reveal step |
| Flashcard review | `POST` | `/flashcards/:id/review` | `{ selectedIndex }` → `{ isCorrect, correctIndex, explanation }` |
| Start practice | `POST` | `/practice/start` | `{ subjectId, topicIds?, bloomLevels?, difficulty?, count }` → **RPC required**, returns questions **without** answer keys |
| Start assessment | `POST` | `/assessments/:id/start` | server checks the batch window in `assessment_schedules` and `attempts_allowed` |
| Save answer | `PUT` | `/attempts/:id/responses/:questionId` | `{ selected[], answerText?, timeSpentSec }` |
| Submit | `POST` | `/attempts/:id/submit` | **RPC required** — grades server-side, writes `attempts.score`, updates `topic_mastery` and `subject_progress` |
| Attempt report | `GET` | `/attempts/:id/report` | per-question review with explanations, available only after submit |
| Areas of improvement | `GET` | `/me/improvements?kind=practice\|assessment` | cursor-paginated report cards |
| Tutor history | `GET/POST/DELETE` | `/tutor/conversations[/:id]` | replaces the localStorage store |
| Tutor turn | `POST` | `/tutor/messages` | **RPC required, streaming** — server merges the tutor config, applies grounding/guardrails, calls the provider with a server-held key, persists both turns |

---

## Faculty / HoD / Dean / Analytics

| Screen | Method | Path | Notes |
|---|---|---|---|
| Portal overview | `GET` | `/analytics/overview` | scope inferred from role + `staff_scopes` |
| Performance | `GET` | `/analytics/performance` | filters: `schoolId, departmentId, subjectId, batchId, semesterId` |
| At-risk students | `GET` | `/analytics/at-risk` | uses `institutions.rag_red` and `weak_topic_threshold` |
| Engagement | `GET` | `/analytics/engagement` | from `subject_progress.last_active_at` + practice minutes |
| Assessment results | `GET` | `/analytics/assessments/:id` | distribution, item analysis from `attempt_responses` |
| Student explorer | `GET` | `/analytics/students` | cursor-paginated, scope-filtered |

All analytics endpoints read the rollup tables. None of them aggregate
`attempt_responses` on the request path.

## Rate limits and quotas

- Tutor turns: per-student per-minute cap plus a per-institution monthly token budget
  (`tutor_configs.config` already carries the policy fields).
- Import chunk endpoint: max 500 rows, max 4 concurrent chunks per job.
