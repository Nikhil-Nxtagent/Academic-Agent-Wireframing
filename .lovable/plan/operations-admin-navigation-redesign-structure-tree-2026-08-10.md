# Operations Admin: navigation redesign + Structure tree

Same features, better shell. Today all 16 destinations sit in one horizontal strip that overflows and wraps awkwardly.

## 1. Replace the tab strip with a grouped sidebar

The Operations Admin gets its own collapsible left rail (icon-only when collapsed), with destinations grouped by what they do:

- **Overview** — Dashboard, Setup checklist
- **Institution** — Institution, Institutes, Programs, Calendar
- **Academics** — Departments, Subjects, Assignments, AI Tutor
- **People** — Faculty, Batches, Students
- **Insights** — Structure (new), Reports, Audit Log
- Settings pinned at the bottom

Header keeps the Operations Admin brand, institution switcher, and semester selector, and gains a breadcrumb for the current section so deep pages (subject detail, batch detail) read clearly. On mobile the rail becomes a slide-over.

No route changes, no page rewrites — every existing screen stays exactly where it is.

## 2. New "Structure" tab (`/ops/structure`)

A visual org tree of the current partner, built from the live store so it re-renders the moment anything is added or reassigned.

```text
Institution
└── Institute (School)
    └── Department  — HoD chip
        ├── Faculty — subject count chip
        │   └── Subject — code, batch chips
        └── Batch — year/section, student count
```

Behaviour:
- Expand/collapse any node; expand-all / collapse-all controls.
- Two grouping modes: **by Department** (default, as above) and **by Batch** (batch → enrolled subjects → assigned faculty).
- Search box filters the tree and auto-expands matches.
- Coverage warnings inline: subject with no faculty, department with no HoD, batch with no students, faculty with no subjects.
- Clicking a node deep-links to that entity's existing edit page.
- Counts and a small legend at the top.

Dynamic because it reads `useStore()` directly — adding a batch on `/ops/batches` or assigning faculty on `/ops/assignments` updates the tree instantly.

## Technical notes

- New `src/components/ops/OpsSidebar.tsx` using the existing shadcn `Sidebar` primitives; `OpsShell.tsx` wraps content in `SidebarProvider` and renders it beside `<Outlet />`. `opsTabs` array becomes a grouped nav config.
- New `src/routes/ops.structure.tsx` plus `src/components/ops/StructureTree.tsx` (recursive node component) and a `useOpsStructure()` selector that derives the tree from `data.schools/departments/users/subjects/batches/students` — pure derivation, no new store state.
- Styling uses existing semantic tokens and the ops indigo/purple accents; no color literals.
