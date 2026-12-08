# Pick the campus and institute when creating anything

Right now the New program form only asks for a department. If two institutes have
a department with a similar name, there is nothing on the form telling you which
one you are attaching the program to. The same gap exists on Batches, Subjects and
Students. Institutes already ask for a campus; Departments already ask for an
institute; Staff already asks for institutes and departments.

## What you will get

**New / edit program**
- Two new pickers above Department: **Campus** and **Institute**.
- Picking a campus narrows the institute list; picking an institute narrows the
  department list. Department stays the field that is actually saved.
- Both pre-fill from the campus you are currently viewing at the top of the portal,
  so in the normal case you just carry on and pick the department.
- The program row and detail page show campus and institute alongside the department.

**Same pickers added where they are missing**

| Screen | Today | After |
|---|---|---|
| Programs | Department | Campus → Institute → Department |
| Batches | Department, term, section | Campus → Institute → Department, term, section |
| Subjects | Department, teachers, semester | Campus → Institute → Department, teachers, semester |
| Students | Department, section | Campus → Institute → Department, batches |
| Departments | Institute | Campus → Institute |
| Staff | Institutes, departments | **Campuses** (multi), then institutes, then departments |
| Institutes | Campus | unchanged |
| Campuses | — (partner is implied) | unchanged |
| Assignments | subject + batch + teacher | unchanged — all three already come from scoped lists |

Everywhere the rule is the same: the extra pickers are there to find the right
parent quickly, only the lowest level (department, or subject/batch for
assignments) is stored, and nothing about existing records changes.

**Teachers across multiple campuses**
- The New / edit staff form gets a **Campuses** multi-select at the top. Pick as
  many campuses as the teacher works at; the institute picker then offers the
  institutes of all the chosen campuses, so one person can hold institutes in
  KLU Main and KLU Hyderabad at the same time.
- The chosen campuses are stored on the teacher, so a teacher stays visible under
  a campus even before an institute there is picked.
- Campus chips appear next to the institute chips on the Faculty list, the
  faculty detail page, staff pickers, assignment screens and the teaching-team
  views, with a "Campuses" count on the detail page beside Institutes.
- The Faculty page gets a campus filter, and the campus selector at the top of
  the portal keeps showing a teacher under every campus they belong to.
- The Faculty bulk template gains a **Campuses** column (several separated by
  `;`), filled with current data, validated on upload, and included in export.



**Bulk upload templates**
- Programs, Batches, Subjects, Faculty and Assignments templates already carry
  Partner, Partner code, Campus, Campus code and Institute columns. Today those
  columns are only printed — on upload they are ignored.
- After this change an upload checks them: a partner or campus code that does not
  match the partner you are importing into is an error on that row, and a
  department that sits under a different institute than the row claims is flagged
  as a warning with the correct institute named, so you can fix the sheet.
- The Students template gains **Campus** and **Institute** columns (optional,
  used the same way: to confirm the department is the one you meant), and the
  upload preview shows a warning when they disagree.
- Every template keeps downloading with your current data filled in, so the new
  columns arrive already populated.

## What does not change

- A batch still belongs to exactly one department — that is how it works today,
  and the new pickers only help you find that department faster.
- A student still has one home department, and can still be a member of several
  batches at once, including batches owned by another department. That reach is
  untouched.
- Teachers can still belong to several institutes and departments, and can still
  teach across them.

## Technical notes

- New shared helper `src/components/ops/ParentPickers.tsx`: a small hook +
  fields returning `{ campusId, schoolId, departmentId }` with cascading option
  lists derived from `data.campuses` / `data.schools` / `data.departments`,
  seeded from `activeCampusId` and clearing children when a parent changes.
  Used by the `EntityDialog` field arrays in `ops.programs.index.tsx`,
  `ops.batches.index.tsx`, `ops.students.index.tsx`, `ops.departments.index.tsx`
  and by the hand-rolled subject dialog in `ops.subjects.index.tsx`.
- `EntityDialog` in `src/components/ops/ops-ui.tsx` needs dependent option lists:
  add an optional `optionsFor(values)` on a select field so a field can recompute
  from the current form values, falling back to the static `options`.
- `Assignments` in `mockStore.tsx` gains `campusIds?: string[]`; `StaffDialog.tsx`
  gets a campuses MultiSelect whose selection drives `schoolOptions`
  (institutes of all selected campuses, not the active campus), and removing a
  campus drops its institutes and their departments. Saving a teacher with
  institutes auto-adds those institutes' campuses so existing records stay right.
- `scopeToCampus` also keeps users whose `assignments.campusIds` include the
  campus, so a multi-campus teacher shows up under each of them.
- Campus chips: extend the existing institute chip rendering on
  `ops.faculty.index.tsx`, `ops.faculty.$facultyId.tsx` and the teaching-team /
  assignment views; add a campus filter to the faculty list.
- `FACULTY_SPEC` in `src/lib/bulkImport/specs.ts` gains a `campuses` field
  (multi-value, `;`-separated, ref to `campuses`), with parsing and validation in
  the faculty importer and the value included in export rows.
- No other store or model changes: programs still hang off `departmentId`, campus is
  derived through `campusOfDepartment`.
- Bulk import validation in `src/lib/bulkImport/engine.ts`: for rows carrying
  `partnerCode` / `campusName` / `campusCode` / `school`, compare against the
  active partner (`institution.code`), `data.campuses` and
  `campusOfDepartment` / `schoolOfDept`; emit an error for a partner/campus
  mismatch and a warning for an institute mismatch. `src/lib/studentImport.ts`:
  add `campus` and `school` to `STUDENT_FIELDS` with aliases and the same checks.
- Verify with a type check, a build, and a Playwright pass: create a program via
  the cascade, confirm it lands under the chosen department; check the same
  pickers on batches/subjects/students; download the Programs and Students
  templates and confirm the columns; upload a sheet with a wrong campus code and
  confirm the row is flagged.
