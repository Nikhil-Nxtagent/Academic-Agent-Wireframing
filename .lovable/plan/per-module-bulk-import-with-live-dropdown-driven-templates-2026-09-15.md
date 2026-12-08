# Per-module bulk import with live, dropdown-driven templates

## What you'll get

### 1. Bulk import from every module
Each module page gets a **Bulk import** button next to "New …" and "Recent activity":
Institutes, Departments, Programs, Batches, Subjects, Faculty, Assignments (Students already has one).

It opens a single-entity import wizard for that module only — upload, map columns, review warnings and blocked rows, commit — reusing the existing engine, so the same duplicate matching and dependency-safe rules apply.

### 2. Templates carry your current data
The template downloaded from a module is not an empty file: it is an Excel workbook pre-filled with **every existing record of that module, with its links resolved to readable names** — e.g. the Subjects template lists each subject with its department name, semester and the emails of its whole teaching team; the Faculty template lists each staff member with their institutes and departments.

So the flow becomes: download → edit in Excel → re-upload. Existing rows are matched and updated, new rows are created. A checkbox on the download lets you get just the headers + example row instead, when you want a blank sheet.

### 3. Dropdowns instead of typed names
Every column that points at another record (department, institute, program, batch, subject code, role, degree type, difficulty-like fixed lists) becomes a real Excel dropdown backed by a hidden **Lists** sheet generated from your current data. Picking from a dropdown removes the spelling mismatches that today only surface as "looks like the existing …" warnings.

Columns that accept several values (teaching team, institutes) get a dropdown too, plus a note in the header comment that extra values are added after a `;`.

### 4. Bulk structure import page
On `/ops/setup/import`, the single "Download templates" button is removed. Each of the six entity cards below the drop zone gets its own **Download template** action (with the same "current data / blank" choice), and one **Download full workbook** button stays at the top for all sheets at once.

## Technical details

- **New file `src/lib/bulkImport/exportTemplate.ts`** — `buildTemplateWorkbook(specs, data, { withCurrentData })`. For each spec it emits one sheet named after `spec.sheet`, header row = field labels, then either current rows (via a new per-spec `toRows(data)` serialiser) or the spec's `example` rows. A hidden `Lists` sheet holds one column per ref list (institutes, departments, programs, batch names, subject codes, faculty emails) plus `oneOf` value sets; each mapped column gets an Excel data-validation list pointing at the matching named range. Header cells carry a comment with the field description.
- **Dependency:** `xlsx` (already installed) cannot *write* data validation. Add `exceljs` and use it only in this template writer (lazy-imported, client-side). Reading/parsing keeps using `xlsx` unchanged.
- **`src/lib/bulkImport/specs.ts`** — add `toRows(data): string[][]` to each spec, returning current records in field order with ids resolved to names/codes/emails (multi-values joined by `; `). Add a `schools` spec so Institutes can be imported too, and register it in `SPECS`/`SPEC_LIST` after adding `"schools"` to `EntityKind`/`ENTITY_ORDER` (ordered first, before departments).
- **New component `src/components/ops/import/ModuleImportWizard.tsx`** — thin wrapper around the existing `SetupImportWizard` internals restricted to one `EntityKind`: same upload/map/review/commit steps, only that sheet bound, commits through `bulkImportSetup` with a single-key payload. Shared pieces (`Stat`, `SheetSummary`, `RowTable`) move out of `SetupImportWizard.tsx` into `import/shared.tsx` so both wizards use them.
- **New routes** `ops.institutes_.import.tsx`, `ops.departments_.import.tsx`, `ops.programs_.import.tsx`, `ops.batches_.import.tsx`, `ops.subjects_.import.tsx`, `ops.faculty_.import.tsx`, `ops.assignments_.import.tsx` — each renders `PageHeader` + `ModuleImportWizard kind=…`, with its own `head()` title/description, matching `ops.students_.import.tsx`.
- **New component `TemplateDownloadButton`** (split-button: "Download template" + a menu with "With current data" / "Blank with example row"), used on each module page, on each import page, and in the six cards on `/ops/setup/import`.
- **Module pages touched:** `ops.institutes.index`, `ops.departments.index`, `ops.programs.index`, `ops.batches.index`, `ops.subjects.index`, `ops.faculty.index`, `ops.assignments`, plus `ops.students.index` (gains the same template-with-current-data download alongside its existing import button).
- **`ops.setup_.import.tsx` / `SetupImportWizard.tsx`** — replace `downloadTemplate()`'s six-file CSV burst with a single multi-sheet workbook download, and render a per-card download in the spec grid.
- Assignments templates list one row per existing subject↔batch↔teacher link, so the current mapping round-trips.
