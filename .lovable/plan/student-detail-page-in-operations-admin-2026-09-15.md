# Student detail page in Operations Admin

Today the Students screen is only a list. Faculty, Subjects, Departments and Batches each have a
detail page; students should too. Clicking a student opens a full profile where every detail about
that student can be reviewed and edited in one place.

## What the student page shows

**Header** — name, roll number, email, department and section, with Edit and Delete buttons
(same pattern as the staff detail page).

**Summary tiles** — Batch, Subjects enrolled, Department, Section.

**Profile** — editable name, email, roll number, department and section via the existing edit dialog.

**Batch membership** — the batch this student currently belongs to (or "No batch"), with a picker to
move them to another batch or remove them from their batch. Shows batch year, department and section,
and links to the batch page.

**Subject enrolment** — checkbox list of subjects available in the student's department, showing which
are already enrolled, plus a note of which ones come from the batch's subject list so ops can see
inherited vs manual enrolment. Ticking/unticking saves immediately. Each subject links to its page.

**Assigned faculty** — read-only list derived from the enrolled subjects: which staff member teaches
each of the student's subjects, so ops can confirm the student's timetable is fully staffed.

**Gaps** — small warning strip when the student has no batch, no subjects, or subjects with no
assigned faculty.

## List page changes

- Each row's name becomes a link to the student's page.
- Everything else on the list (search, filters, bulk batch assignment, pagination, bulk import) stays
  as it is.

## Technical notes

- `src/routes/ops.students.tsx` becomes a pathless layout rendering `<Outlet />`; the current list
  moves unchanged (plus the name link) to `src/routes/ops.students.index.tsx`.
- New `src/routes/ops.students.$studentId.tsx` with `createFileRoute("/ops/students/$studentId")` and
  its own `head()` metadata.
- The existing bulk-import route is already `ops.students_.import.tsx`, so it is unaffected by the
  layout split.
- Uses existing store actions only: `saveStudent` (name/email/roll/dept/section and
  `enrolledSubjectIds`), `assignStudentsToBatch` for batch moves, `deleteStudent`. Removing a student
  from a batch needs a tiny store helper `removeStudentFromBatch(studentId)` in
  `src/data/mockStore.tsx`, written through the same audit wrapper.
- Shared UI reused: `PageHeader`, `SectionCard`, `Kpi`, `EntityDialog`, `ConfirmDelete`.
