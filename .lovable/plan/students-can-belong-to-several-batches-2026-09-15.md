# Students can belong to several batches

Today a student sits in exactly one batch: adding them to a new batch silently removes them from
the old one. Students should be able to belong to any number of batches at once — a core class
batch plus, say, an elective group and a remedial group.

## How it behaves

**Batch types** — every batch gets a type: Core, Elective, Remedial or Other (default Core). The
type is shown as a small tag on batch lists, the batch page and on the student's memberships, so
staff can tell a main class from a support group at a glance.

**Adding and removing** — adding a student to a batch no longer pulls them out of other batches.
The Students list bulk action becomes "Add to batch" (it adds, never moves) with a separate
"Remove from batch" option for the selected students. The student page lists every batch the
student is in, each with its type, year, department, section and a Remove button, plus an "Add to
batch" picker.

**Subjects the student gets** — the union of the subject lists of all their batches, plus anything
enrolled manually. On the student page each subject is tagged with which batch it came from
(several batches can contribute the same subject); manually added ones show no tag. Removing a
student from a batch drops the subjects that only that batch provided, and keeps the rest.

**Assigned faculty** — for each subject the student takes, the teachers shown are those named for
that subject in any of the student's batches; if no batch names a teacher, the subject's teaching
team is shown, and if that is empty it reads "No teacher assigned" (unchanged rule, now applied
across all of the student's batches).

**Release rules (Academic Agent access)** — when two of a student's batches set different rules for
the same subject, the most generous wins: if any batch has the subject open, it is open; with
sequential rules the lowest pass mark and the fewest requirements apply; with scheduled release a
chapter or topic is open if any of the batches has released it. A subject is only gated when every
batch the student is in gates it.

**Programs tab** — unchanged. Programs stay a department rollup, so overlapping batches do not
affect program counts.

**Gaps and reports** — "no batch" still means zero memberships. Reports keep counting a student
once, no matter how many batches they are in.

**Templates and bulk import** — the Students template's Batch column accepts several batches
separated by `;`, and exporting with current data writes every batch a student is in. Importing
adds the listed batches without removing ones already set. The Batches template gains a Type column
(Core / Elective / Remedial / Other) as a dropdown. The batch page's "Add students" picker and the
Students list "Add to batch" action both show students already in other batches, with their current
batches listed beside the name.


## Technical notes

- `Batch` gains `kind: "core" | "elective" | "remedial" | "other"` (default `"core"`), seeded as
  `core` for existing batches via the persistence migration in `src/data/mockStore.tsx`. Exposed in
  the batch create/edit dialogs (`ops.batches.index.tsx`, `ops.batches.$batchId.tsx`), the batch
  bulk-import spec (`src/lib/bulkImport/specs.ts`, dropdown column) and `BulkSetupPayload`.
- `assignStudentsToBatch(batchId, studentIds)` stops stripping students from other batches (drop
  the `else` branch that filters `studentIds` out of every other batch). `bulkAssignStudents` /
  student-import commit paths get the same additive behaviour. `removeStudentFromBatch` already
  exists and stays the single removal path.
- New store helpers in `mockStore.tsx`: `batchesForStudent(d, studentId)`,
  `subjectIdsForStudent(d, student)` (union of batch `subjectIds` + `enrolledSubjectIds`), and
  `batchesProvidingSubject(d, studentId, subjectId)` for the source tags. Call sites that do
  `data.batches.find((b) => b.studentIds.includes(id))` are replaced: `ops.students.index.tsx`
  (`batchOf` → list of badges, "no batch" filter unchanged), `ops.students.$studentId.tsx`,
  `src/lib/ops/deletion.ts` (student detaching already lists all matching batches).
- `src/data/academic-bridge.ts` currently resolves one `preferred` batch per subject. It instead
  collects every configured batch policy for the subject and merges them with a
  most-generous rule: mode `open` if any batch is open; otherwise `sequential` with
  `min(passMark)`, `requireMaterials`/`requirePractice`/`gateAssessments` true only when true for
  all; `scheduled` releases are OR-ed per chapter/topic id. `SubjectAccessConfig` keeps a single
  `batchId`/`batchName` for display (the first contributing batch, name suffixed with "+N" when
  several); `content-access.ts` needs no change.
- Student list bulk bar: "Add to batch" calls `assignStudentsToBatch`; new "Remove from batch"
  select calls `removeStudentFromBatch` per selected student, both audited as today.
- Bulk import / templates:
  - `BATCH_SPEC` in `src/lib/bulkImport/specs.ts` gains a `kind` field with
    `oneOf: ["Core","Elective","Remedial","Other"]` (dropdown in the generated workbook) and
    `toRows` writes the existing type; `bulkImportSetup` in `mockStore.tsx` maps it onto the batch.
  - Student import (`src/lib/studentImport.ts`, its wizard and
    `src/lib/exportStudentsXlsx.ts`): the `batch` column becomes multi-value, split on `/[;|]/`,
    resolving to `batchIds: string[]`; per-row warnings list each new batch to be created; commit
    adds memberships additively instead of moving. Export writes all of a student's batches joined
    by `; `.
  - `ASSIGNMENT_SPEC` and the subject/faculty sheets are unaffected — they key off batches, not
    student membership.
- Screens to update so nothing still assumes one batch: `ops.students.index.tsx` (badges, filter,
  bulk bar), `ops.students.$studentId.tsx` (memberships card, subject source tags, faculty, gaps),
  `ops.batches.$batchId.tsx` (candidate list no longer excludes students who have a batch; shows
  their other batches; batch type in the edit dialog), `ops.batches.index.tsx` (type column/tag),
  `ops.programs.$programId.tsx` (unchanged, department rollup), `ops.reports.tsx` (unbatched
  students = zero memberships; no double counting), `src/lib/ops/deletion.ts` (batch delete detaches
  only that membership), `src/components/ops/StructureTree.tsx` and `ops.assignments.tsx` counts,
  and the dashboard/analytics rollups in `mockStore.tsx` that iterate `batches.forEach(b =>
  b.studentIds...)` — these de-duplicate student ids.
