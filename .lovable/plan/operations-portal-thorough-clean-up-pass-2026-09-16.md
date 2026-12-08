# Operations portal — thorough clean-up pass

I went through every Operations screen, the shared data layer, the delete flow and the bulk import/export. The good news: no missing pages, no broken links, every list has an empty state, every page has its own title. What I found are four real gaps, listed worst first.

## 1. Deletes leave invisible leftovers

The confirmation dialog promises more than the system actually does. It tells you exactly what will be detached or removed, then removes only the record itself.

- Deleting a staff member: they stay inside every subject's teaching team, inside each per-batch teacher list, and stay recorded as a department head or dean. Screens hide the ghost by skipping names they can't resolve, so a subject silently looks like it has fewer teachers while the slot is still occupied. Template downloads and exports still carry the removed person.
- Deleting a subject: batches keep listing it, students keep it in their enrolled subjects, and its assessments and scheduled tests stay behind.
- Deleting a batch: its scheduled assessments and its content-release rules stay behind forever.
- Deleting an institute or department: the "this is blocked" check is advisory only — nothing stops the removal at the data level, so children can end up pointing at something that no longer exists.
- Deleting a student: they remain listed in any cohort.

Fix: make each deletion do exactly what its dialog promises — clean every reference it names — and make blockers actually block, not just warn.

## 2. Bulk import loses per-batch teachers

The Assignments template correctly exports "Asha teaches CSE-A, Vikram teaches CSE-B". On re-upload, the batch column is only used to enroll the batch in the subject and both names are merged into one subject-wide team, so the batch distinction is destroyed. Re-uploading a file you just downloaded changes your data — that has to stop.

Also, the Batches template has a Program column that is always exported empty and completely ignored on upload. It will be removed so nobody fills it in expecting it to work.

Faculty (multi-institute/department), Students (multi-batch) and Batches (type, release rules) all round-trip correctly today.

## 3. Four dashboard screens still show one teacher

The main admin dashboard's Faculty column, the assessments analytics page and the at-risk page each show only the first teacher of a subject, while the performance and engagement pages show the whole team. They will be brought in line.

## 4. Two small consistency gaps

- The institute and program detail pages are the only entity pages without the "Recent activity" button. Adding it.
- Two places use a fragile shortcut when reading a name that could be missing; rewriting them safely.

## Technical notes

- `deleteFaculty` prunes the id from `subject.facultyIds`, `subject.facultyId`, every `subjectBatchTeaching.facultyIds` row (dropping rows that empty out), `department.hodId` and `school.deanId`. `deleteSubject` prunes `batch.subjectIds`, `student.enrolledSubjectIds`, `opsAssessments` and `assessmentSchedules`. `deleteBatch` prunes `assessmentSchedules`, `contentAccess` and `topicReleases`. `deleteStudent` prunes `cohort.studentIds`.
- Each reducer re-runs `describeDeletion` from `src/lib/ops/deletion.ts` and returns without mutating when `blocked` is non-empty, so the guarantee lives in the store rather than only in `DeleteRecordButton`.
- Assignments branch of `bulkImportSetup` (`mockStore.tsx` ~3778-3809): when a row names both a batch and one or more teacher emails, upsert a `subjectBatchTeaching` row for that subject+batch instead of merging into the subject-wide team; rows with no batch keep the current subject-team behaviour.
- Remove the `program` column from `BATCH_SPEC` in `src/lib/bulkImport/specs.ts`.
- Replace `subject.facultyId` name lookups with the team pattern already used in `admin.analytics.performance.tsx:118`, at `admin.index.tsx` (4 sites), `admin.analytics.assessments.tsx:39`, `admin.analytics.at-risk.tsx:47`.
- Add `RecentActivityButton` to `ops.institutes.$instituteId.tsx` and `ops.programs.$programId.tsx`; replace the non-null assertions at `ops.students.$studentId.tsx:136` and `deletion.ts:164`.

## Verification

After the changes I'll walk the portal in a browser: delete a staff member who teaches two subjects and one batch and confirm they vanish from every team and every downloaded template; download and immediately re-upload the Assignments template and confirm per-batch teachers survive unchanged; check a blocked delete really refuses; and confirm the dashboard shows all co-teachers.
