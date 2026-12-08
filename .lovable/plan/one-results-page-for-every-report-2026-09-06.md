# One results page for every report

Right now two different result screens exist. The newer, richer one (score breakdown, topic and Bloom analysis, per-question review, proctoring/integrity for assessments, and "Your next steps") is only shown for tests you actually sat in the app. Older demo reports fall back to a plain summary page — that is what opens from the Area of Improvements assessment cards.

The fix: make the new results page the only report screen, and give the older demo assessments real attempt data behind them so it has something to show.

## What changes for the student

- Clicking **View report** on any assessment card — in Area of Improvements, in a subject's Assessments tab, or from the Communication section — always opens the new assessment result page: score, objective vs written breakdown, mastery/adaptive detail where relevant, integrity report, per-question review and the guided "Your next steps" plan.
- The same for every practice report: always the new practice result page.
- Old report links still work; they simply land on the new page.

## Technical plan

**1. Seed attempts for demo assessments** — new `ensureAssessmentDemoAttempts(detail, override)` in `src/components/academic/assessment/demo-attempts.ts`, mirroring `ensureDemoAttempts` in `practice/demo-attempts.ts`:
- For each `detail.assessmentItems` entry with `attemptedAt`, skip if already seeded (reuse the `academic.assessment.demoSeeded.v1` key list) or if stored attempts exist.
- Build the paper with `buildAssessmentSession(detail, item.id, override)`; generate 1–3 attempts converging on `item.lastScore` with deterministic per-key RNG (`hashStr(key)`), spaced days apart.
- Grade objective questions by picking correct/incorrect to hit the target score; written/voice answers get model-ish text scored through `gradeWritten`; camera events via `simulateCameraEvents` + `integrityScore`, matching the existing Viva demo attempt shape.
- Keep `ensureVivaDemoAttempt` behaviour intact (call both from one entry point).

**2. Call the seeder where reports are read**
- `src/routes/academic.dashboard.$subjectId.assessments.$assessmentId.result.tsx` — call it in the load effect before `loadAssessmentAttempts` (same pattern the practice result route uses).
- `src/components/academic/improvements/academic-improvements.tsx` — call it for all subjects (plus the existing practice seeding) before `buildReports`, so the Improvements cards show real scores/attempt history rather than synthetic ones. `syntheticHistory` stays as a fallback for anything still unseeded.

**3. Point every link at `/result`**
- `src/components/academic/improvements/report-card.tsx` — `ViewReportLink` assessment branch → `/academic/dashboard/$subjectId/assessments/$assessmentId/result`.
- `src/components/academic/dashboard/communication-data.ts` (lines ~536, ~554) → `/result` for both assessment and practice.
- `src/components/academic/report/question-review.tsx` and `report/report-summary.tsx` only matter for the legacy page, which becomes unreachable.

**4. Retire the legacy report routes without breaking URLs**
- `academic.dashboard.$subjectId.assessments.$assessmentId.report.tsx`, `...report.q.$qIndex.tsx`, `academic.dashboard.$subjectId.practice.$practiceId.report.tsx`, `...report.q.$qIndex.tsx`: replace their components with a `beforeLoad` permanent `redirect` to the matching `/result` route (dropping `q/$qIndex`, since the new page has its own question navigator).
- Leave `src/components/academic/report/*` in place, unused, so nothing else breaks.

**Verification** — typecheck and build; then in the browser open Area of Improvements → Assessments, click **View report** on a seeded (non-viva) card and confirm the new result page renders with score, breakdowns, question review and next steps; repeat for a practice card; and hit an old `/report` URL directly to confirm it redirects.
