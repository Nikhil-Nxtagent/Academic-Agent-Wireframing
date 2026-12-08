# Assignments tab: make batches easy to see and assign

On the Assignments tab (Teaching), each subject row shows its teachers clearly, but the batch side is
hard to find and incomplete:

- Batches appear as a row of small tick boxes under a faint "Batches" label, easy to miss.
- Only batches of the subject's own department are listed, so a subject can never be given a batch
  from another department here.
- There is no way to say who teaches the subject for a given batch — that only exists on the subject
  page and the batch page.
- Nothing on the row tells you how many batches are enrolled or which ones have no teacher.

## What changes

**A clear "Batches" block on every subject row**
- The block gets a proper heading with a count, for example "Batches — 2 enrolled".
- Enrolled batches are listed first as full rows (name, year, student count, a Remove control), then a
  single "Add batch" picker lists every batch not yet enrolled, grouped by department, so a subject
  is no longer limited to its own department's batches.
- When no batch is enrolled, the block says so plainly and points at the Add batch picker.

**Teachers per batch, right on the row**
- Each enrolled batch line carries its own teacher picker (the same multi-select used elsewhere).
- A batch with nobody set shows "No teacher assigned" in a warning tone, so gaps are visible at a
  glance rather than silently blank.

**Easier to find the right rows**
- A Batch filter joins the existing department / semester / teacher filters: pick a batch to see only
  subjects enrolled in it, or "Batch without teacher" to see subjects that have an enrolled batch
  with nobody teaching it.
- The bulk bar's batch picker keeps Enroll / Remove, and gains "Set teacher for batch" so a selected
  group of subjects can be given the same teacher for one batch in one action.

Everything else on the tab (teacher multi-select per subject, selection, pagination, leadership tab)
stays as it is.

## Technical notes

- `src/routes/ops.assignments.tsx` — `TeachingGrid`: replace the flat `deptBatches` checkbox list with
  an enrolled-batch list plus an add picker sourced from all `data.batches` (grouped by department
  name). Per-batch rows use `batchSubjectTeachers(data, s.id, b.id)` and `setSubjectBatchFaculty`
  from `@/data/mockStore`, rendered with the existing `MultiSelect` from `@/components/ops/ops-ui`.
- Add `batchFilter` state with the `unassigned-teacher` sentinel alongside the existing filters, and
  a bulk `setSubjectBatchFaculty` loop for the new bulk action.
- Enroll / remove continues through `setBatchSubject`; removing a batch also clears its per-batch
  teachers via `setSubjectBatchFaculty(subjectId, batchId, [])`, matching `deleteBatch` behaviour.
- No store shape changes; no other screens touched.

## Verification

Type check, build, and a browser pass: enroll a batch from another department, set a teacher for one
batch only, confirm the other batch reads "No teacher assigned", and confirm the batch filter narrows
the list.
