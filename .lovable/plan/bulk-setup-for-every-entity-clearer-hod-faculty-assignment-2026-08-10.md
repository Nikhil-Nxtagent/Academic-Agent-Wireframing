# Bulk setup for every entity + clearer HoD / faculty assignment

## Where things stand today (verified in code)

**Bulk upload exists only for students.** The import wizard (`/ops/students/import`) parses CSV/XLSX, maps columns, validates, AI-reviews and commits in chunks. It can *auto-create* departments, batches and programs referenced by a student row, but there is no way to upload departments, batches, subjects or faculty as files with their own attributes.

**Everything else is created one record at a time** through dialogs: Departments, Programs, Batches, Subjects, Faculty. For 10k students that means hundreds of manual clicks for ~50 departments, ~300 batches, ~500 subjects and ~800 staff.

**Assignment today:**
- Faculty → subject: one dropdown per subject on `/ops/assignments` (a subject holds a single `facultyId`).
- Batch → subject: checkboxes per subject on the same page.
- Staff → department: the faculty form stores `assignments.departmentIds` (single department picked in the dialog).
- **HoD is only a role label.** A department has no `hodId` field — an HoD is just a user with `role: "hod"` whose `departmentIds` contains that department. Nothing prevents two HoDs on one department or zero HoDs, and the department page cannot show its head.
- **Dean** has no school/institution link at all beyond the same department list.

## What to build

### 1. One generic import engine, five importers
Refactor the student wizard's internals into a reusable engine (upload → map → validate/AI review → commit) driven by an *entity spec*. Then ship importers for:

| Importer | Columns | Creates / links |
|---|---|---|
| Departments | name, code, school | department |
| Programs | name, code, degree type, department, duration, credits | program |
| Batches / Sections | name, year, department, program, capacity | batch |
| Subjects | code, name, department, semester, credits, faculty email | subject + faculty link |
| Faculty & staff | name, email, role (faculty/hod/dean), department(s), subjects, employee id | staff + department + subject links |
| Students | (existing) | student + batch/program/dept |

All of them reuse the same normalization + fuzzy near-duplicate matching already in `entityMatch.ts`, so "CSE-A", "cse a" and "CSE‑A " resolve to one batch.

### 2. Dependency-aware "Setup import" (recommended path)
A single page at `/ops/setup/import` that accepts a **multi-sheet Excel workbook** (or several CSVs) with sheets named Departments, Programs, Batches, Subjects, Faculty, Students. It commits in dependency order and shows one combined preview: *42 departments, 310 batches, 512 subjects, 780 staff, 9,842 students — 61 warnings, 3 blocked*. Downloadable master template with all sheets pre-headed and one example row each.

### 3. Assignment at scale
- **Assignment importer**: a CSV of `faculty_email, subject_code, batch_name` that creates faculty↔subject and batch↔subject links in bulk.
- **Rework `/ops/assignments`** into a filterable grid with search, department/semester/unassigned filters, virtualized rows, multi-select rows and bulk actions ("assign selected subjects to X", "add selected batches to subject").
- Coverage banner: unassigned subjects, batches with no subjects, staff with no assignment.

### 4. Make HoD and Dean first-class
- Add `hodId` to Department and `deanId` to School, set from the department/school page with a searchable staff picker, and shown on `/ops/faculty`, department detail and the structure tree.
- Setting an HoD auto-syncs that user's role and department list; changing it releases the previous holder.
- Validation surfaced on `/ops/setup`: departments without an HoD, schools without a dean, duplicate HoD claims.
- Faculty can belong to multiple departments (multi-select instead of the single dropdown).

### 5. Roster safety
- Blocked vs warning rows, per-sheet error export, and "commit only clean rows".
- Every bulk commit writes one audit entry per entity type with counts and an undo-by-batch reference.

## Technical notes
- Generalize `src/lib/studentImport.ts` into `src/lib/bulkImport/` with `engine.ts` (parse/map/validate) plus one spec file per entity; the student spec keeps its current behaviour so nothing regresses.
- Reuse `ImportWizard` as a spec-driven shell; `ReviewStep` gains a per-entity summary panel.
- `mockStore.tsx`: add `bulkImportDepartments/Programs/Batches/Subjects/Faculty/Assignments`, all following the existing `bulkImportStudents` pattern (ownership tagging + audit), plus `Department.hodId` and `School.deanId` with a migration default derived from the current `role: "hod"` users so existing demo data keeps working.
- Commits stay chunked (500 rows) with progress, so a 10k workbook does not block the UI.
- The AI review step stays demo-stubbed and is extended to the new entity types with the same swappable provider signature.
