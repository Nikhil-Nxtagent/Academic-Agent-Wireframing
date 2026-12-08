# SQLBolt-style exercises in the Learn tab

Add a real "type a query, the table below changes, tasks tick off" exercise to all three DBMS Foundations lessons — plus a topic-appropriate twist for each, so the exercises teach that lesson's idea rather than repeating the same SQL drill.

## The core exercise widget

A two-pane hands-on block, styled like the existing Try it zones:

- Left: the live data table (headers + rows) and, under it, an editable query editor pre-filled with a starter query (`SELECT * FROM students;`) with a Reset link.
- Right: a numbered task list ("Find the name of each student", "Find students with score below 60 ordered by score"). Each task turns green with a check when the learner's current query returns the expected result. A "Solution" link per task reveals the answer. A "Stuck? Show hint" line above it.
- The table redraws on every run: only selected columns, only matching rows, in the chosen order — so manipulating the query visibly manipulates the table.
- Once every task is solved, a full-width success bar appears ("All tasks solved") and the widget marks itself understood, feeding lesson progress like today's widgets.

A small in-browser SQL subset interpreter powers this: `SELECT cols | *`, `FROM <table>`, `WHERE` with `= != > < >= <=`, `AND`/`OR`, `LIKE`, `IN`, plus `ORDER BY col [ASC|DESC]` and `LIMIT`. Anything unsupported returns a friendly parse error under the editor ("I can only handle SELECT … FROM … WHERE … ORDER BY … LIMIT here"). Task checking compares the returned rows/columns to the expected result, not the query text, so any correct phrasing passes.

## Per-topic exercises

**1. Data vs information**
- Exercise A — *From rows to answers*: the students table. Tasks walk from raw retrieval to derived meaning: list all columns → just names → students at risk (`score < 60`) → risk list ordered worst-first → the single lowest scorer (`LIMIT 1`). A line above the tasks frames it: each query turns the same data into a different piece of information.
- Exercise B — *Same data, different question*: two saved queries side by side over identical rows, showing that "information" depends on the question asked, not the data.

**2. DBMS vs file systems**
- Exercise — *Break the file, then fix it with the database*: same query editor, but the learner first edits a duplicated "address" value in a flat-file pane and sees the two copies disagree; then runs the same update through the DBMS pane where a constraint and a single source of truth keep it consistent. Tasks: cause a redundancy conflict → write the query that exposes the inconsistency → apply the DBMS fix and re-run the same query to see it resolve.
- A second short task set uses the query editor to enforce integrity thinking: find rows that violate a stated rule (fee `Due` but enrolled, score outside 0–100 in a seeded bad-data table).

**3. Database architecture**
- Exercise — *Watch the engine work*: the same editor, but running a query also shows the execution trace next to the result — parser output, chosen plan (index seek vs full scan), pages read counter, and rows returned. Tasks are performance-flavoured: write a query the engine can answer with the index (`WHERE student_id = 'S104'`) → one that forces a full scan (`WHERE city LIKE '%pur'`) → compare the pages-read numbers and answer a one-click question about why.

Each exercise carries a short "Try this" prompt and the existing Ask AI Tutor shortcut.

## Technical notes

- New block kind `exercise` in `src/components/academic/study/lessons/lesson-types.ts`, carrying `table`, `starterQuery`, `tasks[] { prompt, solution, hint }`, and an optional `mode: "plain" | "integrity" | "engine"`.
- New files under `src/components/academic/study/learn/interactive/`: `sql-engine.ts` (tokenizer + evaluator + result comparison), `sql-exercise.tsx` (the widget), and small mode panels for the integrity and engine variants. Datasets extend the existing deterministic `data.ts` — no random values or dates, so SSR and hydration stay clean.
- Rendered via a new case in the `BlockRenderer` switch in `lesson-blocks.tsx`, wrapped in the existing `WidgetShell` so the Try it styling, reset and progress acknowledgement are shared.
- Task completion state is local React state; the "all solved" event calls the existing `onAck` so it counts toward lesson progress exactly like current widgets.
- Content additions confined to `src/components/academic/study/lessons/dbms-foundations.ts`; existing widgets and lesson text stay as they are.
- Styling uses existing semantic tokens only (`bg-card`, `border-border`, `text-primary`, emerald for solved states).
