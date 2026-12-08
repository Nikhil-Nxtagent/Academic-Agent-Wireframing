# Multiple teachers per subject (and per batch)

Today a subject can hold exactly one teacher, so co-taught subjects and different teachers for
different sections cannot be represented. This change makes teaching assignment a list everywhere
in the Operations Admin portal.

## What changes

**A subject has a teaching team**
- Any number of teachers can be added to a subject; none is special — they are all equal.
- Everywhere a single teacher name is shown today, show the team instead: the names when there are
  one or two, "3 teachers" with the names on hover/expand beyond that, and "Unassigned" when empty.

**A subject can name teachers per batch**
- On the subject page and on the batch page, each batch enrolled in a subject can list its own
  teachers (for example DBMS taught by one teacher in Batch A and by two others in Batch B).
- Per-batch teachers are explicit: a batch with none set shows "No teacher assigned" (with the
  pickers to fix it) — it does NOT silently fall back to the subject's teaching team.
- So the picture per subject is: teaching team for the subject overall, and separately, zero or
  more teachers named for each batch the subject is enrolled in.

## Screens touched

- **Subjects list** — "Faculty owner" column becomes "Teachers" (multi-select filter: shows subjects
  where any selected teacher is on the team); the add/edit dialog swaps the single dropdown for a
  multi-select teacher picker.
- **Subject detail** — Setup tab shows the teaching team with add/remove, plus a "Teachers by batch"
  block listing every batch enrolled in the subject with its own teacher picker.
- **Assignments → Teaching** — each subject row's single dropdown becomes a teacher multi-select
  (add/remove chips); bulk actions gain "Add teacher" and "Remove teacher" alongside the existing
  enroll/remove batch actions, replacing bulk "reassign".
- **Batches → batch detail** — the subject list for the batch shows who teaches each subject for
  that batch, editable inline.
- **Faculty list & faculty detail** — a teacher's subjects now come from team membership, so a person
  shows every subject they co-teach; detail page also lists the batches they teach.
- **Departments detail, Students detail, Structure tree, Reports** — show all teachers of a subject;
  the Reports "subjects with no faculty" gap now means "empty teaching team", and a new gap row flags
  batches enrolled in a subject with no teacher for that batch.
- **Bulk import** — the subject sheet's faculty column accepts several names/emails separated by
  semicolons.
- **Audit log** — team changes record as assign entries ("added X to CS307", "removed Y").

Other admin portals (Faculty / HoD / Dean dashboards and analytics) keep working: where they need a
single name they use the first teacher on the team.

## Technical notes

- `src/data/mockStore.tsx`: `Subject.facultyId: string` becomes `Subject.facultyIds: string[]`; seed
  data and all derived maps updated. New `SubjectBatchTeaching { subjectId; batchId; facultyIds }`
  array on the store with actions `setSubjectFaculty(subjectId, facultyIds)`,
  `addSubjectFaculty` / `removeSubjectFaculty`, and `setSubjectBatchFaculty(subjectId, batchId, ids)`
  — all through the existing audit wrapper. `bulkAssign` edits change from `facultyId?: string | null`
  to `addFacultyIds?: string[] | removeFacultyIds?: string[]`, and it keeps syncing
  `user.assignments.subjectIds` both ways.
- Helpers in `src/data/mockStore.tsx` (exported): `subjectTeachers(data, subjectId)` and
`batchSubjectTeachers(data, subjectId, batchId)` (explicit only — returns just that batch's named
  teachers, possibly empty), used by every consumer so the rule lives in one place.
- A small shared `FacultyMultiSelect` in `src/components/ops/ops-ui.tsx` (popover + checkbox list +
  removable chips) reused by the subjects dialog, subject detail, assignments grid and batch detail.
- Files to update: `ops.subjects.index.tsx`, `ops.subjects.$subjectId.tsx` (+ `subject/SubjectSetupTab.tsx`),
  `ops.assignments.tsx`, `ops.batches.$batchId.tsx`, `ops.faculty.index.tsx`, `ops.faculty.$facultyId.tsx`,
  `ops.departments.$deptId.tsx`, `ops.students.$studentId.tsx`, `ops.reports.tsx`,
  `components/ops/StructureTree.tsx`, `lib/bulkImport/specs.ts` + `engine.ts`, and the `admin.*` /
  `academic-bridge.ts` readers that currently touch `s.facultyId` (switch to `facultyIds[0]` where a
  single value is required).
- No backend involved; state stays in the existing client-side store.
