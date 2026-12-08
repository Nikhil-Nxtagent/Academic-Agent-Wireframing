# Split the question banks: Practice vs Assessment

Today a subject page has separate tabs for **Question bank**, **Practice** and **Assessments**, all sharing one bank. This reorganises them into two self-contained areas, each with its own independent bank, and adds on-the-fly question authoring for practice tests.

## New tab structure on `/ops/subjects/:id`

The standalone "Question bank" tab is removed. Two tabs each get inner sub-tabs:

```text
Practice
  ├─ Practice sets        (list + create/edit)
  └─ Question bank        (practice-only questions)

Assessments
  ├─ Assessments          (list + batch schedules)
  └─ Question bank        (assessment-only questions)
```

Both banks reuse the existing question-bank UI (filters, search, CSV/JSON import-export, bulk publish/delete, pagination) — the only difference is which bank they read and write. Questions never cross over: a practice question is not offered when composing an assessment, and vice versa.

Existing questions in a subject stay where the students already see them — they all become **practice** bank questions. The assessment bank starts empty, with the same import/template tools to fill it.

## Creating a practice test — three ways

The practice-set dialog's "Question selection" becomes three options:

1. **Auto from the bank** — set scope (subject/chapter/topic), difficulty, Bloom mix and count; questions are drawn at attempt time. (Today's behaviour.)
2. **Pick from the bank** — hand-pick specific practice-bank questions.
3. **Custom test** — author each question inside the practice set itself.

The custom mode gives the set its own question list, edited inline with the same full editor used in the bank (stem, type MCQ / multi / true-false / short, options, correct answers, explanation, Bloom, difficulty, marks, and stem/option media incl. image, video, YouTube and audio). Questions can be reordered, duplicated and deleted, and a "Copy into question bank" action promotes any of them into the shared practice bank if the admin wants to reuse it later.

Custom questions belong to that set only — they do not appear in the bank list and are not drawn by other sets.

Assessments keep their existing manual/auto selection, now sourced from the assessment bank.

## Student side

No change in behaviour beyond correctness: the Academic Agent keeps receiving each published practice set with its questions (auto-drawn, hand-picked or custom), so the full-screen player and results page work exactly as they do now.

## Technical notes

- `QuestionItem` gains `bank?: "practice" | "assessment"` (absent = practice, so seeded data keeps working) and `ownerSetId?: string` for questions authored inside a practice set. Both are additive; no breaking change.
- `OpsPracticeSet.mode` extends to `"auto" | "manual" | "custom"`. In `practice-engine.ts`, `custom` resolves the set's `questionIds` in order, identical to `manual`, so the player needs no change.
- `SubjectQuestionsTab` takes a `bank` prop and filters/creates against it; store helpers (`saveQuestion`, `deleteQuestions`, `setQuestionsPublished`, `importQuestions`) carry the bank through. `QuestionPicker` receives an already-filtered list.
- `academic-bridge.ts` publishes practice-bank questions (including owner-scoped custom ones) so sets resolve; assessment-bank questions are published separately for future assessment delivery.
- The question editor form is extracted from `SubjectQuestionsTab` into a shared `QuestionEditor` component so the bank and the custom-test builder use one implementation.
- Subject KPI "Questions" splits into practice/assessment counts.

## Build order

1. Add `bank` / `ownerSetId` fields and thread them through store actions and CSV import-export.
2. Extract `QuestionEditor`; make `SubjectQuestionsTab` bank-aware.
3. Rebuild Practice tab with sub-tabs (sets + practice bank).
4. Rebuild Assessments tab with sub-tabs (assessments + assessment bank); remove the top-level bank tab.
5. Add the custom-test builder to the practice-set dialog and the `custom` mode in the practice engine.
6. Update the bridge and KPI counts; verify a custom set end to end in the student player.
