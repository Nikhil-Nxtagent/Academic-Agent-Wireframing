# Setup becomes the knowledge hub of the Operations portal

Turn `/ops/setup` from a single checklist into a four-tab hub. The first tab keeps (and updates) the step-by-step onboarding flow; the other three make every part of the portal searchable and explainable, so anyone with a question comes here first.

## Tab 1 — Get started (default)

The existing checklist, refreshed to match everything the portal does today. Updated step order with live counts and a done/not-done state:

1. Institution identity — brand, contact, grading thresholds
2. Academic calendar — terms, active term
3. Institutes — with deans
4. Programs
5. Departments — with HoDs
6. Subjects — credits, type, outcomes, Bloom targets
7. Chapters, topics and materials
8. Flashcards, practice sets and assessments (including Viva Voce)
9. Batches — batch type, content release rules
10. Faculty and staff — multi-institute / multi-department
11. Assignments — teaching teams per subject and per batch
12. Students — multi-batch enrolment
13. AI Tutor configuration
14. Academic Agent linkage — subjects published to students

Each step gains: the count, a primary "Set up" button, a "Bulk import" shortcut where a per-module importer exists, and a one-line "why this matters" note. The progress card and bulk shortcuts stay at the top.

## Tab 2 — Explore the portal

A searchable directory of every screen in the portal. One card per module (Institution, Institutes, Programs, Calendar, Departments, Subjects, Assignments, AI Tutor, Faculty, Batches, Students, Structure, Reports, Audit Log, Settings, and each bulk importer) with: what it is for, what you can do there, what it depends on, what depends on it, the current record count, and a direct link. A single search box filters cards by title, description, keywords and capabilities.

## Tab 3 — How things work

The concept explainers — the answers to "how does X actually behave?". Each entry is an expandable article, searchable by the same box:

- Hierarchy: institution → institutes → departments → programs → batches → subjects → students
- Teaching teams: subject-wide teams vs per-batch teachers, and what "No teacher assigned" means
- Staff across multiple institutes and departments
- Students in multiple batches: unioned subjects, most-generous content release, department-based Programs
- Batch types (Core / Elective / Remedial / Other) and content release modes (Open / Sequential / Scheduled)
- Subject content model: chapters → topics → materials → flashcards → practice → assessments
- Practice adaptivity and Viva Voce assessments
- What publishing to the Academic Agent does for students
- Bulk import: templates with current data, dropdown validation, how matching and dedupe work
- Safe deletes: dependency checks, blockers, cascades and unlinking
- Roles and portals: Operations, Dean, HoD, Faculty, Student
- Audit log and per-module recent activity

## Tab 4 — FAQ & troubleshooting

Question-and-answer entries for the problems people actually hit, each linking to the screen that fixes it: "Why can't a student see a subject?", "Why does a batch show no teacher?", "Why was my delete blocked?", "Why did my import row fail?", "Why is a subject missing from the student app?", "How do I move a student between batches?", "How do I reset the demo data?", and similar.

## Search that spans everything

One search field sits above the tabs and searches all content in tabs 2–4 at once. Typing shows a combined result list grouped by source tab; clearing returns to the normal tabbed view. Results highlight matched terms and each result links either to the relevant screen or expands the matching article.

## Technical notes

- Keep the route at `src/routes/ops.setup.tsx`; add tab state via a typed search param (`?tab=start|explore|how|faq`) so links and refreshes are stable, using shadcn `Tabs`.
- New content module `src/components/ops/setup/knowledge.ts`: typed arrays `moduleGuides`, `conceptArticles`, `faqEntries` with `id`, `title`, `summary`, `body`, `keywords`, `links` — plain data, no backend.
- New components under `src/components/ops/setup/`: `SetupChecklist.tsx` (extracted from the current page, extended step list), `ExploreTab.tsx`, `ConceptsTab.tsx`, `FaqTab.tsx`, `KnowledgeSearch.tsx`, plus a shared `useKnowledgeSearch` filter (case-insensitive match over title/summary/body/keywords).
- Module cards read live counts from `useStore()` and reuse `opsNavGroups` from `OpsSidebar` so the directory can never drift from the real navigation.
- Existing route metadata and the bulk-import shortcut links stay; `head()` description updated to mention the knowledge hub.
