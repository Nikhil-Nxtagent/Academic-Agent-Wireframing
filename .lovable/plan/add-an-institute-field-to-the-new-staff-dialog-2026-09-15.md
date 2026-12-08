# Add an Institute field to the New Staff dialog

## What you'll get

- The **New staff** dialog in Ops → Faculty gains an **Institute** dropdown listing every institute (e.g. the ones managed on the Institutes page).
- The chosen institute is saved on the staff member and shown in the staff list row under their name, next to the department (e.g. `Institute of Engineering · Computer Science`).
- The **Edit staff member** dialog gets the same Institute field, pre-filled with the current value, so institute can be changed later.

## Technical details

- `AdminUser.assignments` already supports `schoolIds?: string[]` (institutes are stored as "schools" in the data layer), so no store/schema changes are needed — only the faculty page UI (`src/routes/ops.faculty.index.tsx`).
- Add `{ key: "schoolId", label: "Institute", type: "select", options: instituteOptions }` to the dialog `fields`, built from `data.schools`.
- On submit (create + edit), save `assignments.schoolIds = [v.schoolId]` when chosen; omit when blank.
- Staff list row: show the institute name alongside the department line, falling back to nothing when unset.
- Institute is optional — a staff member can exist without one, matching how departments behave today.
