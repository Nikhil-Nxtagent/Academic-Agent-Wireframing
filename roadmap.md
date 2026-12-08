# Roadmap

- [ ] Batch-specific practice/assessment releases, local-time controls and schedule migration.
- [ ] Student batch visibility, closed/late windows, preserved attempt deadlines and late reporting; regression and browser verification.

- [x] Add BTL splits to practice/assessment forms, exact three-way validation and randomized attempts; verify required question BTL and regression checks.

- [x] Multi-teacher assignment (approved): store model (`Subject.facultyIds`, per-batch teaching rows), shared teacher multi-select, subjects list/detail, assignments grid, batch detail, faculty pages, students detail, reports gaps, bulk import. No batch→subject-team fallback: empty per-batch teachers show "No teacher assigned".
- [x] Reorder the Operations sidebar to follow the Setup journey; retain Bulk Structure Import and remove the generic student Bulk import tab.
- [x] Make the selected partner a prominent workspace profile and show a minimum three-second frosted transition when switching partners.
- [x] Align Operations relationships: direct Institute–Program, optional Program on Batches/Students, multi-term Batches, Institute calendar overrides, hierarchy validation, and remove Sections from Operations workflows.
- [x] Align module bulk templates/imports and the Setup guide with the confirmed relationship model.
- [x] Show the active partner tag beside institutes in the Operations Academic Calendar.
- [x] Allow multiple optional deans when creating or editing an institute.
- [x] Add the Campus selector to the department profile's Edit form.
- [x] Rename the subject material field from “URL or path” to “URL or Link”.
- [x] Question form, bank lists and Excel import update (named buckets = groups of questions inside a bank; one question can be in several).
- [x] Bucket library tab, Buckets question-selection mode with pinning for practice sets and assessments.
- [x] Practice set / assessment dialog rules (filters, total, ranges, status, shuffle mode, several-answers marking, pick-from-bank, calculated total marks, delete = deactivate) and option scoring (full/partial, negative marking); written answers keep today's marking.
- [x] Shared eligibility panel and publish checks, all-pool audio lights and generation actions, text-sensitive queued audio jobs; 81 tests and both publish/save flows verified in the preview (existing sample-audio provider retained).
- [x] Published-assessment edit locks, immutable publication pools, in-progress unpublish guard and safe published-practice edits; 109 regression tests plus real attempt/unpublish, practice edit/refusal and bucket freeze/republish flows verified.
