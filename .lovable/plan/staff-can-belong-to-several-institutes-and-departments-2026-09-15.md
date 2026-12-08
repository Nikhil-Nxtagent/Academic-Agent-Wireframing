# Staff can belong to several institutes and departments

Today a staff member is saved with one institute and one department, and the department list in the dialog shows every department in the system regardless of the institute picked.

## What changes

**Add / Edit staff dialog (Faculty tab)**
- "Institute" becomes a multi-pick field — choose any number of institutes, each shown as a removable chip.
- "Department" also becomes a multi-pick field, and it only lists departments that belong to the selected institutes. With no institute selected the field is disabled with the hint "Select an institute first".
- If an institute is removed, any of its departments that were ticked are dropped automatically.
- The same dialog is used on the staff detail page's Edit button (today that one has no institute or department fields at all).

**Staff list rows**
- Institutes and departments both render as full lists: one or two names spelled out, "3 institutes" / "4 departments" beyond that, and "No institute" / "No department" when empty. Hovering shows the full names.

**Staff detail page**
- A new "Institutes" card with tick boxes, above the existing Departments card.
- The Departments card is grouped under each selected institute's name, and only shows departments inside the staff member's institutes; a plain hint appears if no institute is set yet.
- The top figures gain an "Institutes" count next to the existing "Departments" count.

**Everywhere else in the ops portal**
- Department pages, institute pages, the structure tree, assignments grid, dean/HoD screens and analytics already read these as lists, so a person in several departments now correctly appears under each one. These screens get checked in the preview rather than rewritten.
- Institute detail page: its faculty list also includes staff attached directly to the institute, not only those reachable through a department.
- Workbook import: the staff rows accept several institutes and several departments separated by `;`, matching how the faculty column already works for subjects.
- The activity log entry for a staff save mentions how many institutes and departments they are in.

## Technical notes

- `Assignments` in `src/data/mockStore.tsx` already stores `schoolIds[]` and `departmentIds[]`, so no data model change is needed — only the writers stop truncating to one id.
- `EntityDialog` only supports string values, so the staff form moves into a dedicated `StaffDialog` component (`src/components/ops/StaffDialog.tsx`) built from the existing `MultiSelect` in `src/components/ops/ops-ui.tsx`; both `ops.faculty.index.tsx` and `ops.faculty.$facultyId.tsx` use it.
- Department options derive from `data.departments.filter(d => selectedSchoolIds.includes(d.schoolId))`; pruning happens in the dialog's institute `onChange`.
- Build and a Playwright pass over Faculty list, staff detail, department detail and institute detail to confirm nothing regressed.
