# Make the DBMS subject findable and complete in Operations Admin

## What's actually there today

The subject exists, but it is named **"Database Systems" (CS307)** — not "Database Management Systems" — which is why it looks missing when you scan the subjects list. Its authored content is also thin and does not mirror what the student Academic Agent shows:

- Ops chapters for it are: Relational Model, Normalization, Transactions, Indexing.
- The student DBMS subject opens on a **Foundations** chapter (Data vs Information, DBMS vs File Systems, Architecture) — that chapter does not exist on the Ops side at all.
- The three interactive lessons are bound to topic ids (`dbms-c0-t0/1/2`) that no Ops topic matches, so the Interactive lessons tab shows nothing bound.
- Question bank has 2–3 starter items, flashcards 2, one practice pair and one assessment.

## What to change

1. **Rename for discoverability**
   - Subject name becomes "Database Management Systems (DBMS)" with code CS307, keeping the same id so all existing links, enrollments and faculty assignments stay intact.

2. **Align the syllabus with the student app**
   - Add a **Foundations** chapter as chapter 1 with topics: Data vs Information, DBMS vs File Systems, DBMS Architecture (3-schema / ANSI-SPARC).
   - Keep the existing four chapters after it, and add SQL Basics (SELECT/WHERE/ORDER BY/LIMIT, aggregates, joins in SQL) so the SQL exercises in the Learn tab have a home.

3. **Bind the interactive lessons correctly**
   - Point the three existing lesson bindings at the real Foundations topic ids so the Interactive lessons tab shows them as bound and published, and the student Learn tab resolves them from the store instead of falling back to hardcoded content.

4. **Fill out the authoring tabs so there is content to inspect**
   - Question bank: ~20 questions spread across Foundations, Relational Model, Normalization, Transactions and SQL Basics, with a mix of Bloom levels, difficulties and explanations.
   - Flashcards: ~10 published cards across the same chapters.
   - Practice: keep the two sets, plus one auto/bank-backed set drawing from the Foundations + SQL tags.
   - Assessments: keep Round 1 and add a mid-term scheduled batch-wise for the CSE sections, so the batch scheduling UI has real rows.

## Technical notes

- All edits are in `src/data/mockStore.tsx` seed data (subject name, `curriculumBySubject.sub_dbms`, `seedLessonBindings`, `seedQuestions`, `seedFlashcards`, `seedOpsPracticeSets`, `seedOpsAssessments`).
- Lesson binding ids must be resolved from the generated chapter/topic ids rather than hardcoded strings, so they stay correct if the curriculum changes.
- No schema or component changes required; the existing Ops subject tabs and the academic bridge already render whatever the store holds.
- The store persists to localStorage, so a one-time seed-version bump is needed for the new content to appear on machines that already have a saved snapshot.
