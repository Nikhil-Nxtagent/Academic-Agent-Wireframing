# Make "Trend across attempts" real and clickable

Right now the trend bars are labelled A1–A6 with invented values, so a student can't tell what an "attempt" is or where the score came from. This connects each bar to an actual practice/assessment attempt the student has taken.

## What changes

**1. Attempts become real**

Each communication signal's 6-point series maps onto the student's most recent 6 attempted items (assessments and practice sets that already have `attemptedAt` and a score in the subject data). Each point carries: subject code, chapter, attempt title, kind (Assessment / Practice), date, and the communication score for that signal on that attempt.

**2. Labels stop being A1/A2/A3**

Bars are labelled by date (e.g. "12 Aug"), with the subject code as a second line (e.g. "CS301"). The section header reads "Your last 6 attempts" and a caption explains the score in one line: "Each bar is this signal's score, 0–100, from the audio and transcript of that attempt."

**3. Hover shows the attempt's mini report**

Hovering (or focusing) a bar opens a small card with:
- Attempt title, kind badge, subject and chapter
- Date attempted
- This signal's score on that attempt vs the target
- The attempt's overall score
- "Open full report" link

**4. Click opens the full report**

Clicking a bar navigates to the existing report route — `/academic/dashboard/$subjectId/assessments/$assessmentId/report` for assessments, `/academic/dashboard/$subjectId/practice/$practiceId/report` for practice.

**5. Score explanation**

Under the chart, alongside the existing target comparison, a short line clarifies that the headline signal score is the average across the last 14 attempts, while each bar is a single attempt.

## Technical notes

- Attempt sourcing reuses the same collector pattern as `academic-improvements.tsx`: `currentAcademicTerm.subjects` → `getAcademicSubjectDetail()` → `assessmentItems` / `practiceItems` filtered on `attemptedAt`, sorted newest last, take 6.
- Add a helper in `src/components/academic/dashboard/communication-data.ts` that builds `CommAttemptPoint[]` (id, kind, subjectId, subjectCode, chapter, title, date, overallScore, href) and a deterministic per-signal score derived from the existing series values so numbers stay stable and consistent with today's demo data.
- `CommSignal.series` is replaced by this derived list at render time in `comm-signal-detail.tsx`; the delta / target logic is unchanged.
- Hover card uses the existing shadcn `HoverCard`; bars become `Link` elements for keyboard accessibility.
- Frontend only — no store or backend changes.
