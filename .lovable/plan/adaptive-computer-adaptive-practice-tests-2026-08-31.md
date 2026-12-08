# Adaptive (computer-adaptive) practice tests

Add an "Adaptive test" toggle when creating or editing a practice set in Operations Admin → Subject → Practice → Practice sets. When it is on, the student's practice test picks each next question live from the subject question bank based on how they are performing, instead of serving a fixed pre-built list.

## What the admin sees

In the practice set dialog, a new section appears (only meaningful for the "Auto — pull from the practice question bank" mode):

- Adaptive test — on/off toggle
- Start difficulty: Easy / Medium (default) / Hard
- Length: fixed number of questions (default 12), plus optional "stop early once mastery is confident" (default on)
- Minimum questions before an early stop (default 6)
- Topic coverage: "Spread across topics in scope" (default) or "Follow the weakest topic"

Hand-picked and custom sets stay non-adaptive; the toggle is disabled there with a short hint, since adaptive testing requires a live pool.

## What the student sees

- The intro card labels the test as Adaptive and explains that questions adjust to their answers and that they cannot go back.
- One question at a time, no jump palette and no Previous button (an adaptive item depends on prior answers). Flagging and the timer stay.
- A slim "difficulty ladder" indicator showing whether the test is currently probing easier or harder material.
- On submit, the existing results page is reused, plus an adaptive summary block: estimated mastery level (0–100 with a RAG band), the difficulty path taken, and per-topic mastery from the questions actually served.

## The algorithm

An Elo-style ability estimate with difficulty-matched selection — simple, deterministic enough to demo, and standard practice for CAT-lite systems.

1. Ability θ starts from the configured start difficulty (easy 0.3, medium 0.5, hard 0.7 on a 0–1 scale).
2. Every bank question gets a difficulty value b: easy 0.3, medium 0.55, hard 0.8, nudged by Bloom level (remember/understand lower, evaluate/create higher) so higher-order items count as harder.
3. Expected score for the next item: `p = 1 / (1 + exp(-k * (θ - b)))` with k = 6.
4. After each answer, update: `θ = clamp(θ + K * (score - p), 0.02, 0.98)`, where score is 1 correct, 0 wrong, and partial credit for multi-select (fraction of correct options chosen, minus wrong picks). K decays with question number (0.18 → 0.06) so the estimate settles.
5. Item selection: from the remaining unseen, published, in-scope pool, score each candidate by
   `|b - θ|` (information: closest to current ability wins), minus a bonus for topics with the fewest items served so far (coverage), minus a small bonus for unseen Bloom levels, plus a deterministic tie-break hash so repeat attempts are stable but not identical.
6. Confidence: standard-error proxy `SE = 1 / sqrt(sum of p*(1-p))`. When early stopping is on and `SE < 0.22` after the minimum question count, the test ends and reports mastery.
7. Final mastery score = `round(θ * 100)`, reported alongside raw accuracy so the student sees both "how many you got right" and "where you stand".
8. Guardrails: if the pool has fewer questions than the requested length, the test runs the pool it has; if fewer than 4 usable bank questions exist, the set falls back to the current non-adaptive behaviour so nothing breaks.

Topic mastery per topic uses the same θ update restricted to that topic's items, so the report can say "strong on normalisation, weak on keys" from as few as two items each.

## Technical notes

- `OpsPracticeSet` gains `adaptive?: boolean`, `adaptiveStart?: "easy" | "medium" | "hard"`, `adaptiveLength?: number`, `adaptiveMinQuestions?: number`, `adaptiveEarlyStop?: boolean`, `adaptiveCoverage?: "spread" | "weakest"` in `src/data/mockStore.tsx` (all optional, existing sets unaffected).
- New `src/components/academic/practice/adaptive-engine.ts`: pure functions `itemDifficulty`, `expectedScore`, `updateAbility`, `selectNextQuestion`, `standardError`, `shouldStop`, `masteryReport` — no React, unit-testable.
- `practice-engine.ts` gains an adaptive branch in `buildPracticeSession`: instead of a fixed `questions` array it returns the full eligible pool plus an `adaptive` config block on `PracticeSession` (`PracticeSession.adaptive?: AdaptiveConfig & { pool: PracticeQuestion[] }`). Non-adaptive sessions are unchanged.
- `practice-player.tsx` branches on `session.adaptive`: serves questions from a growing `served` list, hides the palette and Previous, and appends the next selected item after each submit/answer. Progress saving in `attempt-store.ts` records the served sequence so a resumed attempt continues the same path.
- `practice-result.tsx` adds an adaptive summary card (mastery gauge, difficulty path sparkline, topic mastery list) rendered only when the attempt was adaptive; all existing tabs, filters and reviews stay.
- Ops UI change is confined to `SubjectPracticeTab.tsx`.
- Assessment test-taking remains out of scope.
