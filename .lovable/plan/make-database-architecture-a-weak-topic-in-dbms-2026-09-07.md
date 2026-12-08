# Make "Database Architecture" a weak topic in DBMS

Today, every Foundations topic in DBMS scores 63–97 — there are no weak topics, so the Weakest Areas dialog on the dashboard and Improvements page has nothing to show for DBMS. "Database Architecture" (the 3rd topic in Foundations, `dbms-c0-t2`) currently sits at 79%.

## What changes

1. **Force a weak score for Database Architecture**
   - In the DBMS subject data, pin `dbms-c0-t2` to a weak score of **38%** (attempted, below the 45% weak threshold) instead of the generated 79%.
   - Everything downstream updates automatically:
     - The subject dashboard's Weak Topics KPI counts it.
     - The Improvements page "Weakest Areas" card shows it with the score chip.
     - "Fix this" / "View all" open the dialog with Database Architecture listed and selectable.

2. **Remediation plan points at the interactive lesson (already wired)**
   - The dialog's per-topic "Next steps" plan detects the existing interactive lesson for this topic (the DBMS Foundations lessons already cover it) and leads with a **"Revise the lesson"** step linking straight into the Learn interactive module — this is the demo path.
   - Followed by the standard Reinforce (practice set), Ask the Tutor (topic in context), and "Prove it" (re-test) steps. Ask the Tutor opens the live tutor with the topic pre-loaded.
   - No changes needed to the dialog or plan components — they already render this flow once the topic is weak.

3. **Consistency check**
   - The topic's 38% also flows into the chapter average and the Bloom/radar visuals, so the dashboard tells a coherent story (one weak topic dragging Foundations).
   - Scores are generated deterministically from the subject id, so this pinned value is stable across reloads and machines.

## Verification

Open the DBMS dashboard and the Improvements page, confirm "Database Architecture · 38%" appears under Weakest Areas, click "Fix this", and walk the plan: lesson link opens the interactive Learn module, Ask the Tutor opens with the topic context, practice link opens a set for that topic.

## Technical notes

- Single special-case in `src/components/academic/subject-detail.ts` in the topic-generation loop: when `subject.id === "dbms" && i === 0 && j === 2`, set `score = 38` and count it as attempted/weak (it is already attempted since 24/26 topics are attempted).
- No changes to `weak-areas-dialog.tsx`, `next-steps-plan.tsx`, or lesson bindings — the `hasLesson` check (`overrides.lessons["dbms::dbms-c0-t2"]` / `getLesson`) already resolves the existing interactive lesson.
