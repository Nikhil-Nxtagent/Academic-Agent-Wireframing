# Bulk student onboarding (5,000–10,000 at once)

Today Operations Admin → Students only supports creating one student at a time and selecting rows by hand to move them into a batch. That does not scale to a full university intake. This adds a guided bulk import flow plus list changes that make large rosters usable.

## 1. Import wizard (`/ops/students/import`)

A 4-step wizard launched from a new "Bulk import" button next to "New student".

**Step 1 — Upload**
- Drop a CSV or Excel file (parsed in the browser, no upload to a server).
- "Download template" gives a ready-made file with the expected columns and two example rows.
- Expected columns: `name`, `email`, `roll_no` (optional), `department`, `batch` (= section), `program` (optional), `subjects` (optional, semicolon-separated subject codes).

**Step 2 — Map columns**
- Auto-matches headers to fields; any unmatched column can be mapped manually or ignored, so partners can upload their own export without reformatting.

**Step 3 — Validate & preview**
- Row-level checks: missing name/email, malformed email, duplicate email inside the file, email already in the platform, unknown department / batch / subject code.
- Summary counters: ready to import, will be updated (existing email), skipped with errors.
- Errors listed in a virtualised table with row numbers; "Download error rows" exports just the failing rows so the partner can fix and re-upload only those.
- Unknown departments/batches/programs can be auto-created with one toggle ("Create missing departments and batches"), shown as a preview list before committing.
- Duplicate handling choice: skip existing, or update existing records.

**Step 4 — Commit**
- Processes in chunks of 500 with a live progress bar so the UI stays responsive at 10k rows.
- On finish: result summary (created / updated / skipped), a link to the affected batches, and an audit entry recording file name, counts and timestamp.

## 2. Preventing duplicate / misspelled batches and departments

The import never creates a batch (or department) straight from raw text. Every name goes through a matching step first:

- **Normalise before comparing** — trim, collapse repeated spaces, lowercase, and strip punctuation/separators, so `CSE-A 2025`, `cse a 2025`, and `CSE  –  A  2025` all resolve to the same existing batch.
- **Fuzzy near-match check** — anything not matched exactly is compared against existing names (edit distance); close matches like `CSE-A 20205` or `Mechanicl` are flagged as "Did you mean *CSE-A 2025*?" with one-click accept.
- **Explicit review list** — Step 3 shows a "New batches / departments to be created" panel listing every unmatched name with its row count. Nothing is created until the admin ticks it; each entry can instead be remapped to an existing batch from a dropdown.
- **Whole-file consistency** — two spellings of the same new batch inside one file are grouped into a single entry, so one upload can't create two variants.
- **Same rules outside import** — the manual "New batch" dialog warns on a normalised-duplicate or near-duplicate name before saving, so the list stays clean regardless of how a batch was created.
- Optional `batch_code` column: when the partner's file has a stable code, it is used as the primary key for matching and names become display-only, which removes spelling risk entirely.

## 3. Student identity: duplicate names and clashing emails

Identity is decided by rules first, not by AI.

- **Identity key order** — `roll_no` (if present) → `email` → normalised `name + batch`. Roll number is the recommended key and the template puts it first, because it's the only value a university guarantees unique.
- **Same email on two different students** — hard error, never auto-merged. Both rows are shown side by side in the review table with their differing names/roll numbers, and the admin picks: keep row A, keep row B, or treat as two people and edit one email inline. The commit is blocked until every email clash is resolved.
- **Duplicate names are allowed** — two real students can share a name. They are not errors, only a "possible duplicate" warning when name + batch + no distinguishing roll number all match; the admin confirms "these are different people" or merges.
- **Same email already on a different existing student** — flagged as a conflict with the existing record shown, resolvable as update-that-student or fix-the-email.
- **Near-duplicate emails** (`ravi.k@uni.edu` vs `ravik@uni.edu` on the same name) surface as a warning, not a block.
- Every decision is remembered per import so the same file re-uploaded doesn't re-ask.

## 4. AI data review (optional step between validate and commit)

Yes — worth doing, with one boundary: **AI advises, it never writes.** It runs on the flagged subset only, and every suggestion lands as a reviewable diff the admin accepts or rejects. Deterministic rules stay the source of truth so an import is repeatable and explainable.

- **Where it sits** — a "Review with AI" action on Step 3. Deterministic validation runs first; only rows with errors/warnings (typically a few hundred out of 10k) go to the model, batched.
- **What it's good at** — the messy stuff rules can't judge: name casing and spacing (`RAVI  kumar` → `Ravi Kumar`), swapped name/email columns, obvious email typos (`@gmial.com`), stray roll-number prefixes, inconsistent department spellings, deciding whether two similar rows look like one person or two.
- **Output** — a per-row suggestion list: field, current value, proposed value, one-line reason, confidence. Rendered as a diff table with per-row and bulk "Accept all high-confidence" controls. Nothing is applied silently.
- **Guardrails** — it may only propose edits to the fields in the file; it can't create batches or departments, delete rows, or change anyone already in the platform. Emails it "fixes" are re-run through the deterministic validator afterwards. A single "Undo AI changes" restores the parsed original.
- Skipping the AI step entirely still leaves a fully working import — it's an assist, not a dependency.

**Now vs later.** The AI model is *not* wired up in this build. What gets built now is the full provision around it, so the step is demoable end to end:

- The "Review with AI" button, progress state, suggestion diff table, accept/reject/undo controls and re-validation all exist and work.
- Suggestions come from a local stub (`src/lib/studentImportAi.mock.ts`) that produces realistic fixes for the flagged rows — casing, obvious email-domain typos, whitespace, swapped columns — so a demo shows the real experience.
- The call goes through a single provider function with the exact shape the real one will have, so the backend engineer swaps the stub for a live call in one place once the API key is configured — no UI or data-flow changes.
- A settings row under Ops → Settings shows "AI data review: demo mode (no model connected)" so it's never mistaken for real model output during a demo.


## 5. Batch assignment at scale

- Batch is taken straight from the file, so most students land in the right batch on import — no manual selection.
- On the Students page: "Select all N matching filters" (not just the visible page), so a filtered set of thousands can be moved to a batch in one action.
- Bulk actions bar gains: move to batch, enrol into subjects (by batch's program defaults or picked subjects), and delete.




## 6. Making a 10k roster usable

- Server-free pagination + virtualised rows replacing the current hard cap of 200 shown.
- Filters for batch and "no batch assigned", alongside the existing department filter and search.
- Batch detail page gets a per-batch roster count and a "Import into this batch" shortcut that pre-fills the batch column.

## Technical notes

- Parsing uses the `xlsx` package already present in the project (`src/lib/exportStudentsXlsx.ts`), loaded lazily so the wizard doesn't grow the main bundle.
- New store actions in `src/data/mockStore.tsx`: `bulkUpsertStudents(rows, options)` and `bulkAssignStudentsToBatch(batchId, studentIds)`, both applying one state update per chunk instead of per student (the current per-row `saveStudent` would re-render thousands of times).
- Lookup maps (normalised name → student/department/batch/subject) built once per import to keep validation O(n); fuzzy suggestions only run for the small set of unmatched names.
- Normalisation and near-match helpers live in `src/lib/entityMatch.ts` and are shared by the import wizard and the manual create dialogs.
- New files: `src/routes/ops.students.import.tsx`, `src/components/ops/students/ImportWizard.tsx`, `src/lib/studentImport.ts` (parse, map, validate, template generation).
- AI review is stubbed for now: `src/lib/studentImportAi.ts` exposes `reviewRows(rows) => Suggestion[]` where `Suggestion = {rowIndex, field, from, to, reason, confidence}`, backed by a local mock. The real implementation later becomes a server-side call behind the same signature (server function + API key, key never in the browser, only flagged cell values sent). No API key or model dependency is added in this build.
- Existing single-student create/edit, delete and current filters stay exactly as they are.
