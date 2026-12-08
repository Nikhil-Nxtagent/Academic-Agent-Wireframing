# Your Next Steps — a guided plan on the practice result page

## The question you asked: tags or LLM?

Use both, with tags doing the heavy lifting.

- Every practice question already carries a topic, Bloom level, difficulty and (in the Ops question bank) a `topicId`. Study materials and interactive lessons are already tagged to the same topics. So the mapping "you missed these questions -> these are the exact topics -> here are the materials/lessons for those topics" is a deterministic lookup, not a guess. It is instant, free, always correct, and never invents a link that does not exist.
- An LLM is the wrong tool for choosing *what* to link, but the right tool for *how it reads*. The AI Tutor should narrate the plan ("your weakest area is Keys — you're recalling definitions fine but slipping when you have to apply them"), and generate the tailored final practice test. That is already how the Tutor's Custom Practice works.

Recommendation: a rule-based planner builds the ordered step list from existing tags; the AI Tutor adds the coaching voice and the closing custom test. No new tagging burden for admins beyond one small gap noted below.

## What gets added

A new **Your next steps** block on the practice result page, directly under the score summary (before the per-question review), rendered as a numbered vertical stepper.

The plan is built from the attempt itself:

1. Group every incorrect/skipped question by topic, then rank topics by damage (misses weighted by marks, ties broken by lowest accuracy).
2. Take the top 2-3 weak topics. Anything above ~80% accuracy is treated as solid and skipped.
3. For each weak topic, emit steps in learning order:
   - **Revise** — the interactive Learn lesson for that exact topic. This is the same authored lesson that powers the Study workspace's Learn tab (resolved via the `${academicSubjectId}::${topicId}` lesson binding from the academic bridge), and the step deep-links straight to `/academic/dashboard/$subjectId/study/$topicId?view=learn`. When no lesson is published for the topic, it falls back to the best available material (notes PDF > slides > video > diagram).
   - **Watch/read** — one supporting material of a different type, when available.
   - **Ask the Tutor** — opens the AI Tutor pre-scoped to that topic in Explain mode, seeded with the actual questions the student missed.
4. If a Bloom band is clearly weaker than the rest (e.g. Apply well below Remember), insert one skill-level step calling that out with the Tutor's "Practice this skill" action.
5. Final step, always: **Take a fresh practice test** — a Custom Practice generated over exactly the weak topics found above, at the appropriate difficulty. On an adaptive attempt, the mastery bands already computed feed the difficulty choice.

Each step shows: order number, an icon for its kind (lesson / material / tutor / test), the topic chip, an estimated minutes value, and a single primary action button that deep-links to the right place. Steps can be ticked off; completion is remembered locally per attempt so returning to the report shows progress.

If the learner scored well and there are no weak topics, the block collapses into a short "you're clear on this set" state with one stretch step: a harder practice test on the same topics.

## Closing the one tagging gap

Questions in the Ops bank have `topicId`, but the practice session type (`PracticeQuestion`) only keeps `topicName`. Name matching is brittle. Fix: carry `topicId` (and `chapterId`) through to `PracticeQuestion` so material and lesson resolution is by id. Demo-generated questions keep deriving it from their topic. No admin-facing change.

Materials are resolved from what already exists — the subject's learning items plus any materials uploaded in Ops for that topic/chapter, and published lesson bindings. No new "attach material to question" field is needed; topic-level tagging is the right granularity and admins already fill it.

## Technical notes

- New `src/components/academic/practice/next-steps.ts` — pure function `buildNextSteps(attempt, detail, override)` returning a typed `NextStep[]`. No React, easily unit-testable, and directly portable to a server endpoint later.
- New `src/components/academic/practice/next-steps.tsx` — the stepper UI, using existing card/button/badge primitives and the current result-page visual language.
- `practice-result.tsx` renders it between the summary and the question review.
- `practice-types.ts` / `practice-engine.ts` — add `topicId` / `chapterId` to `PracticeQuestion` and populate them in both the configured and demo paths.
- Step completion stored in localStorage keyed by attempt id, alongside the existing attempt store.
- Deep links reuse existing routes: study topic page, material viewer, custom practice, and the Tutor drawer scope API.
- The same planner is reusable on the assessment result page later; it is written against a minimal attempt shape rather than the practice type only.
