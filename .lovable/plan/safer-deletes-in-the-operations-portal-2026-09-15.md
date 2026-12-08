# Safer deletes in the operations portal

Today several lists (departments, subjects, batches, students, staff, chapters, topics, materials, calendar terms) delete a record the moment the bin icon is clicked — no warning, no idea what else is attached. Detail pages do warn, but never block and never ask twice.

Every delete in the operations portal will go through one shared two-step dialog.

## Step 1 — What depends on this

The dialog first shows a dependency report for the exact record, grouped into three lists:

- **Blocked by** — things that would lose people or data. Deletion is refused; the admin is told to move these first.
- **Will also be deleted** — content that lives inside the record and goes with it.
- **Will be unlinked** — references that simply get cleared.

If nothing depends on the record, it says so plainly.

## Step 2 — Type DELETE

When deletion is allowed, the Delete button stays disabled until the admin types `DELETE` in a small field. Cancel is always available. Nothing is removed until both steps are passed.

## Rules per record

| Record | Blocked when | Also deleted | Unlinked |
| --- | --- | --- | --- |
| Institute | it has departments, or programs/batches under them | — | staff attached to it, dean |
| Department | it has students or batches | — | subjects, programs, staff links, HoD |
| Program | it has batches with students | — | batch links |
| Subject | it has enrolled students or scheduled assessments | chapters, topics, materials, per-batch teaching | batch and staff links |
| Batch | it has students | schedules for that batch | subject-teaching rows |
| Student | never | — | batch membership, enrolments |
| Staff | they are an HoD or dean | — | subject teaching teams, department/institute links |
| Chapter | — | its topics and materials | — |
| Topic | — | its materials | — |
| Material / calendar term | — | — | — |

Blocked cases list the blockers by name (up to a few, then "and N more") so the admin knows where to go.

## Technical notes

- New `src/lib/ops/deletion.ts`: `describeDeletion(data, kind, id)` → `{ entity, name, blocking[], cascading[], detaching[] }`, computed from the store so every screen reports the same thing. Reuses `dependentLabel` phrasing.
- `ConfirmDelete` in `src/components/ops/ops-ui.tsx` is extended: accepts a `report` from `describeDeletion` (existing `dependents`/`blocked` props kept working), renders the three grouped lists, and adds the type-`DELETE` gate on the confirm button.
- New `useConfirmDelete` helper (or a small `DeleteButton` wrapper) so list rows can swap `onClick={() => deleteX(id)}` for the dialog without repeating state in each route.
- Wire every call site: `ops.institutes.index/$id`, `ops.departments.index/$deptId`, `ops.programs.index/$programId`, `ops.subjects.index/$subjectId` (subject, chapter, topic, material), `ops.batches.index/$batchId`, `ops.students.index/$studentId`, `ops.faculty.index/$facultyId`, `ops.calendar`.
- Cascade behaviour in the store already matches the "also deleted" column for subjects, batches and students; extend `deleteSchool`, `deleteDepartment` and `deleteChapter`/`deleteTopic` where the report promises a cascade so the data cannot be left orphaned.
- Deletes stay recorded in the audit log with the dependency counts in the entry detail.
