# Backend readiness: what's ready, what's missing

Short answer: the **Operations Admin side is close to backend-ready** — every entity it configures already has an explicit TypeScript shape in `src/data/mockStore.tsx` (`StoreData` lists 27 collections plus an `ownership` map for multi-tenancy). What is **not** ready is the student-side data, auth, and the written contract a backend engineer would build against.

## Verified current state

- All admin/ops entities are typed: schools, departments, programs, batches/sections, subjects, chapters, topics, faculty/users, students, questions, flashcards, practice sets, assessments + batch-wise schedules, authored lessons, materials, tutor configs, audit log.
- Multi-tenancy exists only as `ownership: Record<recordId, institutionId>` — a flat side-map, not a column on each record.
- No backend is connected. Everything persists to `localStorage`; `src/data/academic-bridge.ts` is the single seam where the Academic Agent reads an Ops snapshot.
- Auth is a shared access code (`Nxtagent1`) in `src/lib/auth-gate.ts` — no users, sessions, or roles enforced anywhere.
- Student-side signals (scores, attempts, topic mastery, flashcard results, lesson progress, tutor chats) are demo/derived data, not modelled as writable records.

## Gaps to close before handoff

1. **Tenancy** — replace the `ownership` side-map with an explicit `institution_id` on every table; that is what row-level security will key on.
2. **Identity & roles** — define the user model (student, faculty, HoD, dean, ops admin) and how a login maps to an institution + scope. Today HoD/dean are just `hodId`/`deanId` pointers, and students are separate from `AdminUser`.
3. **Student activity tables** — attempts, per-question responses, practice runs, flashcard reviews, topic mastery, lesson progress, tutor conversations. These are the highest-volume tables and are currently the least specified.
4. **Enrolment shape** — student→batch is direct, subject enrolment is inherited from batch plus per-student extras; this needs to be one explicit join table.
5. **Stable IDs & timestamps** — many records use generated string ids and only some carry `updatedAt`; standardise on uuid + created/updated timestamps + soft delete.
6. **Bulk import at scale** — the import wizard resolves entities client-side. The backend needs upsert-by-natural-key endpoints (department name, subject code, faculty email, student roll/email) so 10k-row imports are idempotent.
7. **AI Tutor** — config schema exists; the provider call, key handling, and conversation persistence are stubs.

## Proposed deliverable

Produce a written backend handoff spec, checked into the repo, without changing app behaviour:

- `docs/backend/data-model.md` — every table, columns, types, FKs, natural keys, and which are tenant-scoped.
- `docs/backend/erd.md` — ASCII ERD grouped by domain (institution structure, people & access, content authoring, assessment, student activity).
- `docs/backend/api-contract.md` — endpoint list per screen (path, method, request/response shape, pagination, bulk-upsert semantics), derived from the actual calls the UI makes today.
- `docs/backend/access-control.md` — role matrix (student / faculty / HoD / dean / ops admin) mapped to row-level rules per table.
- `docs/backend/migration-notes.md` — how the frontend cuts over: `academic-bridge.ts` and the store actions become the only files that change, plus the seed path for demo data.
- `docs/backend/schema.sql` — ready-to-run Postgres DDL: enums, every table with `institution_id`, uuid PKs, created/updated timestamps, FKs, natural-key unique constraints (department name, subject code, faculty email, student roll/email), indexes for the high-volume activity tables, plus `GRANT` and row-level-security policy stubs per role.
- `docs/backend/seed.sql` — optional demo seed mirroring the current partner institution so the backend team can boot with recognisable data.

## Scope

No backend is being set up in this step. Nothing is provisioned, no database is created, and the app keeps running exactly as it does today on the local demo store. This produces documentation and a SQL file that a backend engineer can execute when they are ready — pure provision, zero runtime change.

## Technical notes

The spec is derived from the existing types, so it stays truthful to what the UI needs. `docs/backend/schema.sql` is a plain file in the repo, not an applied migration. No source files change — `src/data/mockStore.tsx` remains the running demo store until the backend exists.

