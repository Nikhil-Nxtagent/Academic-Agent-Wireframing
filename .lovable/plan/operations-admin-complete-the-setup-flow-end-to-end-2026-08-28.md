# Operations Admin — complete the setup flow end to end

Staying on the demo store (no database). The goal is that one person can sit down, walk the whole setup from a blank institution to a working Academic Agent, and never hit a dead end or lose their work.

## The real blocker first: nothing survives a refresh

Today the Operations data lives only in React state. Every institute, department, subject, batch and student you create disappears on page reload, while the Academic Agent keeps showing the last snapshot that was published before the refresh — so the two sides drift apart and the system looks broken.

Fix: persist the whole Operations dataset to the browser, keyed per institution, and rehydrate it on load. Add an explicit **Reset to demo data** control in Settings so a clean slate is still one click away. Once this lands, everything below actually holds together end to end.

## Missing create/edit that you hit in practice

- **Institutes** — the page can create and rename, but nothing else. Add a proper institute form: name, code, description, and dean assignment directly on the card (today a dean can only be attached from Assignments). Add a delete confirmation that tells you how many departments would be orphaned.
- **Department detail** — currently read-only. Add Edit and Delete for the department itself, plus inline HoD assignment.
- **Faculty detail** — currently only edits teaching assignments. Add Edit (name, email, role, department) and Delete.
- **Batch detail** — currently only manages students and subjects. Add Edit (year, section, department, program) and Delete.
- **Delete safety everywhere** — every destructive action gets a confirmation dialog naming what depends on the record (e.g. "3 subjects and 120 students reference this department"), and blocks or cascades explicitly rather than silently leaving orphans.

## Making the setup path obvious

- Rework `/ops/setup` into a live checklist that reads real counts and drives the order: Institution → Institutes → Programs → Departments → Batches → Subjects → Faculty → Assignments → Students → Content → AI Tutor. Each step shows done/not-done, the current count, a "Add now" button, and a "Bulk import" shortcut where one exists.
- Every list page gets a real empty state with a primary create button and a link to the relevant bulk import, instead of a bare "None yet" line.
- Add "create inline" to every entity picker: if you're adding a subject and its department doesn't exist yet, you can create the department from that dropdown instead of navigating away.

## Cross-links so nothing is a dead end

- Institutes and Programs get detail pages (`/ops/institutes/$instituteId`, `/ops/programs/$programId`) showing their departments, batches, subjects and people, matching the pattern the other entities already use.
- Every entity name shown anywhere — in Structure, Reports, Assignments, detail rollups — becomes a link to that entity's page.
- Structure tree nodes link through to the matching detail page.

## End-to-end verification

Reports gets a **Readiness** panel that checks the chain the Academic Agent actually needs and links straight to whatever is missing: institution configured, ≥1 department with an HoD, ≥1 batch with students, ≥1 subject with chapters, topics and materials, subject assigned to a faculty and a batch, AI Tutor configured. Green means a student logging in will see a working subject.

I'll also walk the full flow in a browser after building it — create an institution from scratch, run every step, confirm the student side shows the result, and reload to confirm nothing is lost.

## Technical notes

- Persistence: serialise the `data` object plus `institution` from `src/data/mockStore.tsx` into `localStorage` under a versioned key per institution, with a schema version so stale shapes are discarded rather than crashing. Rehydrate in the `StoreProvider` initialiser; keep the existing `publishAcademicOverrides` effect unchanged.
- No new store types needed — `saveSchool/deleteSchool`, `saveDepartment/deleteDepartment`, `saveFaculty/deleteFaculty`, `saveBatch/deleteBatch`, `setDepartmentHod`, `setSchoolDean` already exist; the work is exposing them in the detail routes.
- Add a shared `ConfirmDelete` component and a `useDependents(entity)` helper in `src/components/ops/ops-ui.tsx` so every delete counts its references the same way.
- New routes: `ops.institutes.index.tsx` + `ops.institutes.$instituteId.tsx`, `ops.programs.index.tsx` + `ops.programs.$programId.tsx` (splitting the current flat files, following the departments/batches pattern).
- Cohorts and Library stay where they are (Faculty/Admin portal) — out of scope for Ops.
