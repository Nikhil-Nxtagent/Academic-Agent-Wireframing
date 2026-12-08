# Connect batches to the academic calendar, and allow several deans per institute

## Part 1 — Batches belong to a term

Today a batch has no link to a term, so when a student moves into a new batch for a new
semester, their earlier semester simply disappears from view. There is no way to look back.

What changes:

1. **Every batch is created for one term.** The batch form (and the batch templates used for
   bulk upload) gains a required Term field, defaulting to the active term. Existing batches are
   attached to the currently active term so nothing is lost.
2. **Batch lists and detail pages show the term** and can be filtered by it. By default the lists
   show the active term with a "Show past terms" switch, so the screen stays clean at the start
   of each semester.
3. **A student can be in several batches in the same term** (core, elective, remedial) and in
   different batches in different terms. Their student page gets a term grouping: current term
   batches first, earlier terms collapsed underneath.
4. **Roll-over helper.** From a past batch, "Continue into <term>" creates the next-term batch
   with the same students and subjects pre-filled, so nobody re-enters a class list each semester.

## Part 2 — Term switcher everywhere

1. A single term selector in the top bar of the student Academic Agent and the faculty/leadership
   dashboards. It lists only terms the person actually has data in, active term selected by default.
2. Switching to a past term shows that semester's subjects, batches, materials, practice and
   assessment results **read-only**: no starting a practice test, no submitting, no editing —
   an "Archived term" banner explains why. The current term behaves exactly as today.
3. Every screen that already filters by semester (dashboard, subjects, performance, engagement,
   at-risk, reports, student explorer, weak topics, heat map) reads the selected term instead of
   assuming the active one.
4. Faculty see only the batches they teach **in the selected term**; ops keeps full access.

## Part 3 — Several deans per institute

The institutes list already shows multiple deans, but the institute page only lets you pick one.
That dropdown is replaced by a dean list: each dean shown as a removable row, plus an "Add dean"
picker. Adding or removing keeps the institute's own record and the person's institute
assignments in step, and both actions are written to the activity log. Everywhere that reads a
single dean (structure tree, reports, exports, bulk templates) shows the full list, with
"No dean assigned" when empty.

## Part 4 — Backend architecture

The backend documents are updated so the built version carries this from day one:

- `batches` gains `semester_id` (required, referencing `semesters`), with the uniqueness rule
  changing from name-per-department to name-per-department-per-term.
- `student_batches`, `batch_subjects`, `teaching_assignments`, `assessment_schedules`,
  `batch_content_access` and `topic_releases` inherit the term through the batch, so no result
  from an old semester can leak into a new one.
- Every activity table (`attempts`, `lesson_progress`, `topic_mastery`, `subject_progress`)
  keeps its `semester_id` and becomes read-only once the term has ended.
- `school_deans` join table replaces the single `dean_id` column.
- Notes on archived-term reads and the roll-over operation are added to the access-control and
  data-model documents, along with an ERD refresh.

## Technical notes

- `Batch` in `src/data/mockStore.tsx` gains `semesterId`; the store seeds existing batches with
  the active term and adds `rolloverBatch`. Deletion rules, dependency reports and audit entries
  stay as they are but include the term in their labels.
- `School.deanId` becomes `deanIds: string[]`, with a compatibility read for the old field during
  the data migration in the store; `setSchoolDean` becomes `addSchoolDean` / `removeSchoolDean`.
- Term selection moves into a shared context (extending
  `src/components/academic/term-context.tsx`) that both the admin and academic shells consume,
  driven by store `semesters` instead of the static mock terms, and exposes an `isArchived` flag
  that gates action buttons.
- `src/data/academic-bridge.ts` filters batch memberships, content access and topic releases by
  the selected term before computing the most-generous release outcome.
- Bulk import/export: the Batches, Students and Assignments templates gain a Term column
  (dropdown of terms) and import resolves batches per term.
- Setup knowledge base gains an article on terms and batch roll-over, plus FAQ entries on seeing
  past semester data and on multiple deans.

## Verify

Create a batch in the active term, add a student, switch to a past term and confirm the older
batch and its results appear read-only, roll a batch into the next term, and add plus remove two
deans on an institute page.
