# Faculty: drop the role picker, add Designation

## What changes

**No role choice when adding faculty.** The "Role" dropdown disappears from the add/edit faculty form. Everyone added there is simply faculty.

**Role tag appears only when earned.** A person shows a "Head of Department" or "Dean" tag only after they are actually made HoD of a department or dean of an institute (done on the Department and Institute pages, as today). Plain faculty get no role tag — the lists stay clean. On the faculty detail page the tag names where it comes from, e.g. "Dean · School of Engineering".

**New Designation field.** A free-text field ("Designation") in the add/edit faculty form, for the real-world title used at the institution (Assistant Professor, Associate Professor, Professor of Practice, Lab Instructor, and so on). It is captured and displayed only — it drives no permissions.

Where it shows:
- Faculty list: under the name, small grey text.
- Faculty detail page: in the header line, next to email.
- Teaching-team and staff pickers: kept simple, name first, designation in small grey where there is room.

**Bulk import/export.** The Faculty template gets its own "Designation" column (free text, with examples). The existing "Role" column stays for import only, so an upload can still mark someone HoD/Dean as it does now, but it no longer doubles as designation — the "designation" alias is removed from it. Exports include Designation.

## Technical notes

- `src/components/ops/StaffDialog.tsx`: remove the Role select and `ROLE_OPTIONS`; keep `role` in `StaffValues` but set it from `initial?.role ?? "faculty"` so editing an HoD/dean never downgrades them. Add `designation: string` to `StaffValues` with an Input under Email.
- `src/data/mockStore.tsx`: add `designation?: string` to the `User` interface; thread it through `createUser`/`updateUser` paths and the bulk-import user mapper; seed a few realistic values on existing demo faculty so the column isn't empty.
- `src/routes/ops.faculty.index.tsx`: replace the always-on `<Badge>{u.role}</Badge>` with a badge rendered only when `u.role !== "faculty"`; show `u.designation` as small muted text under the name.
- `src/routes/ops.faculty.$facultyId.tsx`: subtitle becomes `email · designation`; role rendered as a badge with its source (department name for HoD, institute name(s) for dean) instead of `role.toUpperCase()`.
- `src/lib/bulkImport/specs.ts` FACULTY_SPEC: new `designation` field (free text, aliases `designation`, `title`, `rank`); drop `"designation"` from the `role` field aliases; add sample values to the example rows.
- No change to how HoD/dean are assigned, to `deanIds`/`hodId`, or to any access rule.

## Role tag shown consistently everywhere

A single shared helper renders the role tag, so every screen behaves the same: nothing for plain faculty, a "Head of Department" or "Dean" tag for people who hold that post, with the department/institute name on hover.

Applied on: the Faculty list and faculty detail page, Departments list and department detail (HoD row), Institutes list and institute detail (deans), Assignments and teaching-team views, staff pickers, the structure tree, and reports/dashboards that list staff.

## Bulk templates: role follows assignment, not creation

- The Faculty template's "Role" column becomes read-only information in downloads (it shows what a person currently holds) and is ignored on upload, so an upload can never invent a dean or HoD.
- Roles are set where the post lives, as in the portal: the Departments template's "HoD email" column and the Institutes template's "Dean email" column. Uploading those promotes the named person to HoD/Dean, and clearing the cell removes the post.
- The Departments template gains an "HoD email" column if missing (Institutes already has "Dean email").
- The Faculty template's new "Designation" column is the free-text field and is fully importable.

### Technical notes (additions)

- New `roleTag(user, store)` helper (in `src/components/ops/StaffDialog.tsx` or a small `staff-role.tsx`) returning `{ label, source }` or null; used by every listed screen instead of local `u.role` badges.
- `FACULTY_SPEC`: `role` field marked export-only (skipped by the row mapper in `src/lib/bulkImport/engine.ts` / the users mapper in `mockStore.tsx`); new `designation` field importable.
- `DEPARTMENT_SPEC`: add `hod` field (`ref: "faculty"`, `refCreatable: false`) mirroring the institutes `dean` field, with import setting `hodId` and promoting the user's role.
