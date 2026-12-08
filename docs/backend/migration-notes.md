# Migration notes: cutting the frontend over

Nothing in this folder is wired into the running app. The demo store keeps working
exactly as it does today until someone executes `schema.sql` and swaps the seams below.

## The three seams

The frontend was built so a backend cutover touches very few files.

1. **`src/data/mockStore.tsx`** — the `StoreProvider` context. Every Operations Admin
   screen reads `data` and calls actions (`saveProgram`, `bulkImportStudents`,
   `bulkImportSetup`, `bulkAssign`, `setDepartmentHod`, …). Replace the localStorage
   reducer with API calls; keep the exact same context value shape and no screen changes.
2. **`src/data/academic-bridge.ts`** — how the Academic Agent gets its content. Today it
   reads a published snapshot of the Ops store from localStorage and overlays it on
   built-in demo content. It becomes `GET /me` + `GET /me/subjects/:id/overview`.
   Its comment already says this is the only file that changes.
3. **`src/lib/auth-gate.ts`** — the shared access code. Delete it; replace with real
   sessions.

Smaller localStorage users that get their own tables:
`src/components/academic/tutor/tutor-history.ts` → `tutor_conversations` / `tutor_messages`;
`src/components/academic/study/learn/lesson-progress.ts` → `lesson_progress`;
`src/components/academic/dashboard/flashcards-section.tsx` → `flashcard_reviews`.

## Suggested order

**Phase 1 — foundation.** Run `schema.sql`. Enable auth. Create `profiles`,
`user_roles`, `institutions`. Replace `auth-gate.ts` with a real session and a route
guard; map role → landing portal (`/academic`, `/admin`, `/ops`).

**Phase 2 — structure, read-only.** Move schools, departments, programs, batches,
subjects, chapters, topics behind the API. Point `mockStore` reads at it while writes
still go to the local reducer, so the Ops UI keeps working during the swap.

**Phase 3 — structure writes + import.** Implement `/imports` with the chunked,
idempotent upsert contract. This is the highest-risk piece: the wizard already commits
in chunks and shows progress, so it maps one-to-one, but the server must repeat every
validation rule and must upsert by natural key so a retried chunk cannot duplicate rows.

**Phase 4 — content authoring.** Questions, flashcards, materials (with object storage
and signed URLs), practice sets, assessments, schedules, lessons.

**Phase 5 — student activity.** Attempts, responses, server-side grading, rollups into
`topic_mastery` / `subject_progress`. Only now do the student dashboards stop being demo
data. Keep the built-in DBMS demo content as seed rows so the demo never regresses.

**Phase 6 — AI Tutor.** Provider key as a server secret, streaming turn endpoint, config
merge on the server, conversation persistence, per-tenant token budget.

## Things that will bite

- **Natural keys must be normalised the same way on both sides.** The server's
  `name_key` / `email_key` / `roll_key` must match `normalizeKey` and `normalizeEmail`
  in `src/lib/entityMatch.ts` exactly, or imports will fork records.
- **Near matches must not auto-merge.** The wizard deliberately defaults a fuzzy match
  to "create" and asks the admin. The server must honour the client's resolved decision
  and never merge on similarity by itself.
- **Batch = section.** One entity, one table. Do not reintroduce a separate sections table.
- **Rollups, not live aggregation.** Dashboards read `topic_mastery` /
  `subject_progress`. Aggregating `attempt_responses` per request will not survive a
  10k-student tenant.
- **Seed the demo institution.** `institutions.is_demo` exists so the demo tenant can be
  reset without touching real partners.

## What does not change

Route structure, component tree, design system and the Operations Admin UX all stay as
they are. The cutover is a data-source swap, not a rewrite.
