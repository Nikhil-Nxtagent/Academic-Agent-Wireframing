# Make the Operations sidebar follow the setup journey

## Goal
Reorder the Operations Admin navigation so a new administrator can work from top to bottom in the same sequence taught in **Setup → Get started**, while experienced users can still scan by task.

## New sidebar structure

1. **Start**
   - Dashboard
   - Setup guide
   - Bulk Structure Import

2. **Partner setup**
   - Partner
   - Academic calendar
   - Campuses
   - Institutes
   - Programs
   - Departments

3. **Learning setup**
   - Subjects
   - Batches
   - Faculty
   - Assignments
   - Students
   - AI Tutor

4. **Review & control**
   - Structure
   - Reports
   - Audit Log

5. **Settings** remains pinned at the bottom.

This preserves the established Setup sequence rather than introducing a second mental model in the sidebar.

## Reduce navigation clutter
- Retain **Bulk Structure Import** in the primary sidebar under Start.
- Remove only the generic **Bulk import** item that currently points directly to the student import screen.
- Keep every module-specific import screen and template available from Setup and from its relevant module page, where users have the context to choose the correct file.
- Rename the sidebar item **Setup** to **Setup guide** so its purpose is immediately clear.

## Keep the experience consistent
- Use the same reordered source for desktop, collapsed, and mobile navigation.
- Keep active-page highlighting, tooltips, collapse/expand behavior, breadcrumbs, and all existing destinations intact.
- Update the Setup guide’s module ordering only where needed so its “Explore the portal” list and sidebar tell the same story.
- Check every Operations route, including import and detail pages, to ensure the correct parent sidebar item and breadcrumb remain highlighted.

## Validation
- Verify the full sidebar in expanded and collapsed desktop views and the horizontal mobile menu.
- Open every main Operations module plus representative detail/import pages and confirm navigation, active states, and breadcrumbs.
- Confirm no route or import capability was removed—only the primary menu arrangement changed.
