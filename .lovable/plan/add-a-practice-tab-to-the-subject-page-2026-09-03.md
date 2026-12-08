# Add a Practice tab to the subject page

The Practice page already exists at `/academic/dashboard/{subject}/practice` and the Practice button on the My Dashboard subject card already opens it. What's missing is a visible tab for it in the subject page tab bar.

## Change

Add a "Practice" tab between Study and Assessments in the subject page header nav, pointing at the existing Practice route. It will show the same full Practice page (overview KPIs, chapters, topics, and every practice set) that the subject card's Practice button opens.

Nothing else changes: the Practice list, set cards, take/result screens and the subject card link all stay as they are.

## Technical detail

- `src/routes/academic.dashboard.$subjectId.tsx`: insert `{ to: "/academic/dashboard/$subjectId/practice", label: "Practice", exact: false }` into the `TABS` array between Study and Assessments.
- Existing tab styling and `activeOptions` behaviour handle highlighting; deep routes (`/practice/$practiceId/take`, `/result`) keep the tab active.
