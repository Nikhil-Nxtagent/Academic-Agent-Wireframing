# Recent activity per module + a fuller Audit Log page

Every change made in the operations portal is already recorded (who, when, what, and which kind of
record). Today that history is only visible on the Audit Log page. This adds a quick view of it
inside each module, and makes the main log properly searchable.

## Recent activity button

A "Recent activity" button sits at the top of each module's list page, next to the existing
actions. Clicking it opens a dialog showing only that module's history, newest first:

- Each entry: what happened, who did it, when, and a tag for the kind of change
  (created / updated / deleted / assigned).
- A small search box inside the dialog to narrow the list.
- Shows the 50 most recent matches, with a "View full audit log" link at the bottom.
- Empty state: "No recorded activity for this module yet."

Modules getting the button and what each one includes:

| Module | Activity included |
| --- | --- |
| Institutes | Institute |
| Departments | Department, Section |
| Programs | Program, Term |
| Subjects | Subject, Chapter, Topic, Material, Lesson, Question, Practice set, Flashcard, Content access, AI Tutor |
| Faculty | User, Assignments |
| Batches | Batch, Content access, Assessment schedule |
| Students | Student, Student import, Bulk setup |

The same button also appears on the detail pages for a subject, batch, department, faculty member
and student, filtered to that module.

## Audit Log page

The full page keeps every entry and gains:

- Search across the description, the person, and the record type.
- Filter by module (same groupings as above), by kind of change, and by time window
  (last 24 hours / 7 days / 30 days / all time).
- Sort by newest or oldest first.
- A count of what's showing, a "Clear filters" button, and the existing pagination.

## Technical notes

- New `src/components/ops/ActivityDialog.tsx` exporting `AUDIT_MODULES` (module key -> entity-name
  list + label) and a `<RecentActivityButton module="subjects" />` component; it reads
  `useStore().data.auditLog` and filters on `entity`.
- Entity strings come from the existing `withAudit(...)` calls in `src/data/mockStore.tsx`; no store
  changes are needed. `formatWhen` is reused (moved into the shared component and re-exported from
  `ops.audit.tsx` to avoid breaking imports).
- Button is passed through each page's existing `PageHeader action` slot, wrapped with the current
  New/Import buttons where those exist.
- `src/routes/ops.audit.tsx` gains local state for query, module, action, range and sort order,
  built on the existing `usePagination` helper.
