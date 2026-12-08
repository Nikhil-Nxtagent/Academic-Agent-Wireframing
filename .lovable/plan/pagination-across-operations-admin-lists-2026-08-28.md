# Pagination across Operations Admin lists

Long lists in Ops currently render every row at once (students uses a "Show 200 more" button). Add consistent pagination to every long list.

## Shared component

Add a reusable `Pagination` control in `src/components/ops/ops-ui.tsx`:
- Props: total count, page, page size, and change handlers.
- Renders "Showing X–Y of Z", Previous/Next, numbered pages (with ellipsis for many pages), and a rows-per-page selector.
- Add a small `usePagination` helper that slices an array and auto-resets to page 1 when filters change the total.

## Where it goes

- Students (`/ops/students`) — page size options 100 / 250 / 500, defaulting to **100**. Replaces the "Show 200 more" button. "Select all" keeps selecting the whole filtered set, with a separate "Select page" action so selection is not confusing.
- Batches, Subjects, Faculty, Departments, Programs, Institutes index pages — default 25 per page, only rendered when the list exceeds one page.
- Audit log — default 50 per page.
- Detail pages with long child lists (batch students, department subjects/faculty, subject questions/materials, faculty assignments) — default 25 per page where the list can realistically grow long.
- Assignments page lists — default 25 per page.

## Behaviour rules

- Pagination bar is hidden when everything fits on one page.
- Search/filter changes reset to page 1.
- Deleting the last row on a page moves back a page.
- Counts in section titles keep showing the full filtered total, not the page size.

## Technical notes

Purely frontend: paging is client-side slicing over the existing demo store arrays; no store or data-model changes. Page state is local component state (`useState`), not URL search params, to keep it simple and consistent across pages.
