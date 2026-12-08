# Interactive learning components for the three DBMS Foundations lessons

Right now the Learn tab renders static blocks (prose, tables, diagrams, callouts, checkpoints). This plan adds hands-on widgets students can click, edit and experiment with, and drops them into all three lessons: Data vs information, DBMS vs file systems, and Database architecture.

## New interactive block types

1. **Data table explorer** — a live student/enrollment table the learner can sort, filter and select rows in. Row selection shows the "information" derived from raw rows (counts, averages, a one-line insight), making the data-to-information jump visible.
2. **Query builder / result playground** — pick SELECT columns, a WHERE condition and an ORDER BY from dropdowns; the matching rows highlight and the result table updates instantly, with the equivalent SQL shown above. No real engine: filtering runs in the browser over the sample rows.
3. **File system vs DBMS simulator** — two side-by-side panes over the same records. The learner triggers actions (update an address, delete a student, run two edits at once, crash mid-transaction). The file pane shows redundancy, inconsistency and lost updates; the DBMS pane shows constraints, atomic rollback and consistency. A reset button replays it.
4. **Storage / page anatomy viewer** — a visual of a table split into pages and rows, plus an index. Clicking a row shows how the engine locates it: with an index (few pages touched) vs a full scan (all pages touched), with a "pages read" counter.
5. **Architecture pipeline walkthrough** — a clickable query path (Client → Query parser → Optimizer → Execution engine → Buffer manager → Disk). Clicking a stage highlights it and shows what happens to the query at that stage; a Play button steps through the whole path.
6. **Tier switcher** — toggle 1-tier / 2-tier / 3-tier and see the boxes and arrows rearrange, with trade-offs for each.

Each widget carries a short prompt ("Try this: …") and a "Got it" toggle so it counts toward lesson progress like checkpoints do, and an Ask-tutor shortcut using the existing tutor context.

## Placement

- **Data vs information**: data table explorer (early), query builder (after the SQL section).
- **DBMS vs file systems**: file-vs-DBMS simulator (core), plus the query builder reused for the constraint/consistency section.
- **Database architecture**: tier switcher, architecture pipeline walkthrough, and the storage/page anatomy viewer.

## Technical notes

- Extend `LessonBlock` in `src/components/academic/study/lessons/lesson-types.ts` with new kinds: `dataExplorer`, `queryPlayground`, `fsVsDbms`, `storageViewer`, `pipeline`, `tierSwitcher`. Each carries its dataset/config as plain data so lessons stay declarative.
- Implement widgets as separate files under `src/components/academic/study/learn/interactive/` and wire them into the `BlockRenderer` switch in `lesson-blocks.tsx`; the existing file stays a dispatcher.
- All state is local React state, deterministic (no random data, no dates) so SSR and hydration stay clean. The "Got it" acknowledgement reuses the existing `useLessonProgress` answers map, and `countCheckpoints` is extended to include acknowledged widgets so the progress percentage stays accurate.
- Styling uses existing semantic tokens (`bg-card`, `border-border`, `text-primary`) — no hardcoded colors — and matches the current lesson card look.
- Content edits are confined to `src/components/academic/study/lessons/dbms-foundations.ts`.
