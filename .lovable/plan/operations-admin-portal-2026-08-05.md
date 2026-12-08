# Operations Admin Portal

Add a fourth admin portal — **Operations Admin** — that sets up all the data the Academic Agent and the Faculty / HoD / Dean portals consume.

## Sidebar

Under **Admin Portals**, add a fourth entry: "Operations Admin" (`/ops`), alongside Faculty, HoD, Dean.

## What's brought over from TDIP Test

Its Operations Administrator portal has these screens, which will be re-implemented in this project's design language (purple accents, existing card/table components) and wired to this project's data:

- Operations Dashboard — institution-wide counts and recent activity
- Institutes — create/edit schools, assign deans and departments
- Departments (+ department detail) — CRUD, HoD assignment, faculty roster
- Faculty (+ faculty detail) — CRUD, department mapping, activate/deactivate
- Subjects — CRUD, code/name/credits/department, faculty-batch assignments
- Batches — CRUD by year + section
- Assign Subjects — faculty ↔ subject ↔ batch mapping grid
- Syllabus Management — unit/topic plan per subject
- Operational Reports — entity counts, assignment coverage gaps
- Audit Log — chronological record of every admin action
- Settings

## New features added on top

**Students → Batches**
- A Students screen: create/edit students, bulk-select, and assign or move them between batches/sections.
- A Batch detail view showing enrolled students, with add/remove and "move to batch".
- Enrollment of a batch into subjects (so a whole batch inherits subject enrollment).

**Deep academic content authoring per subject**
A subject detail page with a content tree the Academic Agent reads from:
- Chapters (ordered) → Topics (ordered) under each chapter
- Materials attached at chapter or topic level (notes / PDF / video / slides / reading), with title, kind, URL, and a "published to students" flag
- Per-topic metadata used by the student app: difficulty, Bloom level, and whether it's flagged as an assessed topic
- Practice/assessment linkage: attach practice sets and assessments to a subject/chapter

**Coverage checks**
The Reports screen flags gaps that would break the student experience: subjects with no faculty, batches with no students, chapters with no topics, topics with no materials, students not in any batch.

## Data model

Everything lands in the existing `src/data/mockStore.tsx` so the Faculty/HoD/Dean portals and the Academic Agent stay in sync with edits made here.

- Extend existing entities: `School`, `Department`, `Subject`, `Section`, `Student`, `AdminUser`, `Chapter`, `Topic`.
- Add: `Batch` (year + section + department, students), `Material` (subjectId, chapterId?, topicId?, kind, url, published), `SyllabusUnit`, `AuditEntry`.
- Add store actions for full CRUD on each of the above, plus `assignStudentsToBatch`, `enrollBatchInSubject`, `addChapter/addTopic/reorder`, `addMaterial`, and an audit-logging wrapper so every mutation writes an entry.

## Technical notes

- New route tree `src/routes/ops.tsx` (layout with its own top tabs, mirroring `AdminShell`) plus leaf routes: `ops.index`, `ops.institutes`, `ops.departments`, `ops.departments.$id`, `ops.faculty`, `ops.faculty.$id`, `ops.subjects`, `ops.subjects.$id` (content tree), `ops.batches`, `ops.batches.$id`, `ops.students`, `ops.assignments`, `ops.syllabus`, `ops.reports`, `ops.audit`, `ops.settings`.
- Reuses the existing `StoreProvider` from `src/data/mockStore.tsx` so ops edits are visible in `/admin` within the same session; state stays client-side mock data (no backend), consistent with the rest of the app.
- Shared UI pulled from `src/components/admin/common.tsx` (`PageHeader`, `SectionCard`, `Kpi`) and `TopTabs`.
- New components under `src/components/ops/`.
