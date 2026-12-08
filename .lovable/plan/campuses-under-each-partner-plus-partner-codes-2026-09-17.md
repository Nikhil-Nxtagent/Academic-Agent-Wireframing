# Campuses under each partner, plus partner codes

Today the portal has two levels at the top: the partner university, then institutes. This adds a Campus level in between, gives every partner a short code, and threads both through the whole portal and the bulk import templates.

```text
Partner (KLU University, code KLU)
  └── Campus (Vijayawada, code KLU-VJA)
        └── Institute (School of Engineering)
              └── Department → Program / Batch / Subject → Staff, Students
```

## Partner codes

- Every partner gets a short code (KLU, SRM). Existing partners are given one automatically from their short name; it stays editable on the Partner page.
- The code shows in small grey text under the partner name everywhere the partner appears: the top switcher (button and dropdown list), the Partner page header, the new-partner form, reports headers and the Setup checklist.
- Creating a new partner asks for the code, pre-filled from the name, and warns if another partner already uses it.

## Campuses

- New "Campuses" section under the partner: list page with name, code, city, institute/department/student counts, plus a detail page listing the institutes on that campus.
- Adding a campus asks for name, campus code suffix, city/address and an optional contact. The code is shown as `KLU-` + what you type, so it always extends the partner code and can never drift.
- Every existing partner gets a "Main Campus" (code `<PARTNER>-MAIN`) automatically and all current institutes are moved under it, so nothing appears broken. A brand new partner is created with one Main Campus too.
- A campus cannot be deleted while institutes still sit under it — the existing two-step delete confirmation lists them as blockers and offers to move them first.

## Campus filter next to the partner

- A campus dropdown sits beside the partner switcher in the top bar, defaulting to "All campuses".
- Choosing a campus narrows every list that hangs off it: institutes, departments, programs, batches, subjects, staff, students, assignments, reports and the structure tree. Switching partner resets it back to "All campuses".

## Where campus appears

- Institute create/edit: a required Campus picker (defaults to the currently filtered campus).
- Institute list, institute detail, structure tree, department/program/batch/subject/student/staff detail pages: campus name shown alongside the institute it belongs to.
- Staff can belong to institutes across campuses; their campuses are listed on the staff record.
- Reports and dashboards gain campus as a grouping/filter option alongside institute.
- Recent activity and the audit log record campus creation, renaming and institute moves.

## Bulk import templates

- Every downloaded template gains a header block or leading columns identifying the partner: **Partner name**, **Partner code**, and for campus-scoped sheets **Campus name** and **Campus code**, filled with the current values and offered as dropdowns.
- New **Campuses** sheet in the full structure workbook (name, code, city, contact), placed above Institutes in the import order.
- **Institute** column added where it was missing so rows resolve unambiguously: Departments already has it; Programs, Batches, Subjects, Faculty and Assignments sheets gain a read-only-style Institute column derived from the department, and Institutes gains Campus.
- Uploads validate that partner/campus codes in the file match the partner you are importing into, and flag any row whose institute and department disagree.

## Technical notes

- `src/data/mockStore.tsx`: `Institution` gains `code`; new `Campus { id, institutionId, name, code, city?, contactEmail? }` with `campuses` in `StoreData`; `School` gains `campusId`. New actions `createCampus` / `saveCampus` / `deleteCampus` with audit entries, and `createInstitution` also seeds a Main Campus.
- Persistence migration next to `migrateLegacyInstitutionNames`: backfill `institution.code` from `shortName`, create a Main Campus per partner, and stamp `campusId` on every campus-less school — so saved browsers self-heal.
- `scopeToInstitution` filters `campuses` by `institutionId`; school scoping stays ownership-based. A new `activeCampusId` (null = all) lives in the store context next to `activeInstitutionId` and is applied by a `scopeToCampus` helper used by list pages.
- New `src/components/ops/CampusSwitcher.tsx`, `NewCampusDialog.tsx`, routes `ops.campuses.index.tsx` / `ops.campuses.$campusId.tsx` / `ops.campuses_.import.tsx`; `InstitutionSwitcher` renders the code under each name.
- `src/lib/bulkImport/engine.ts`: add `campuses` to `EntityKind`, `ENTITY_ORDER` and `RefList`. `specs.ts`: `CAMPUS_SPEC`, campus field on `SCHOOL_SPEC`, institute column on program/batch/subject/faculty/assignment specs. `exportTemplate.ts`: `refListValues` handles campuses and emits the partner/campus identification columns.
- `src/lib/ops/deletion.ts`: campus dependency rules (institutes block, otherwise cascade).
- `src/components/ops/setup/knowledge.ts`: campus step in the checklist, a Campuses article, and FAQs ("What is a campus?", "How do campus codes work?").
- Backend docs `docs/backend/schema.sql`, `data-model.md`, `erd.md`: `campuses` table (institution_id, name, code unique per institution, city), `institutions.code`, `schools.campus_id`.
- Verify with type check, build, and a Playwright pass: campus list and creation, code prefixing, campus filter narrowing institutes/departments/students, and a template download containing the new columns.
