# Hybrid IRT + Elo scoring for adaptive practice tests

Today the adaptive test uses a pure Elo update: ability moves a little after every answer, and the final mastery is just the last Elo value. That is fast and stable, but it is order-dependent (the same answers in a different order give a different score), it treats every item as equally informative, and item difficulty is a fixed guess from the Easy/Medium/Hard tag plus a Bloom nudge.

The upgrade keeps Elo where it is genuinely better (live, provisional, works from question one) and adds IRT where it is genuinely better (final scoring, item selection, confidence). Nothing changes for non-adaptive practice sets.

## How the hybrid works

1. **During the test — Elo drives the next question.**
   Elo stays as the provisional ability estimate because it needs no iteration and behaves sensibly with only 1-2 answers. It seeds the IRT estimate rather than replacing it.

2. **From question 3 onward — IRT takes over the estimate.**
   Once there are at least three answered items with a mix of outcomes, ability is re-estimated by fitting a 2PL/3PL model over *all* answers so far (maximum-likelihood with a mild normal prior, i.e. EAP-style, so all-correct or all-wrong runs still produce a finite score). This is order-independent and weights each item by how much it actually tells us.
   Blend during the warm-up: `theta = w * theta_IRT + (1 - w) * theta_Elo`, with `w` ramping 0 → 1 across the first 5 items so the ladder never jumps.

3. **Item selection uses Fisher information, not raw difficulty distance.**
   Instead of "pick the item whose difficulty is nearest to theta", pick the item with the highest information at the current theta: `I(theta) = a^2 * p * (1 - p)` for 2PL (guessing-corrected for 3PL). This naturally prefers well-discriminating items and is the standard CAT rule. The existing topic-coverage bonus, unseen-Bloom bonus and deterministic tie-break hash are kept, applied as multipliers on information so the test still spreads across topics.
   A small randomesque wrapper (choose from the top 3 informative items) prevents every student seeing the identical item sequence.

4. **Stopping rule uses real IRT standard error.**
   `SE = 1 / sqrt(sum of item information at theta)` replaces the current proxy. Stop when SE < 0.30 on the logit scale after the configured minimum, or at max length, or when the pool runs out — whichever comes first. Confidence reported to the student is derived from this SE.

5. **Item parameters: seeded by tag, refined by Elo.**
   Each bank item gets `a` (discrimination), `b` (difficulty), `c` (guessing) seeded from its Easy/Medium/Hard tag, Bloom level, option count (`c = 1/options`, so a 4-option MCQ starts at 0.25) and multi-select flag. Item `b` then drifts over time with an Elo-style update on the item side: an item that strong students keep missing gets harder, an item everyone gets right gets easier. Learning rate for items is small and decays with exposure count, so parameters converge instead of oscillating.
   Calibration lives in localStorage alongside attempts (no backend yet), keyed by question id, with exposure counts.

6. **Final score.**
   Reported mastery = the IRT theta mapped to 0-100 via the logistic scale, shown with a confidence band from SE (e.g. "68, ±7"). Raw accuracy is still shown next to it. Per-topic mastery uses the same IRT fit restricted to that topic's items, falling back to Elo when a topic has fewer than 3 items.

## What the student and admin see

- Student: same flow, plus the mastery figure now carries a confidence range, and the results page adds an "information curve" line showing how confidence tightened question by question.
- Admin: the practice-set dialog keeps the existing adaptive toggle and options. One added control: **Precision target** (Standard / High) which sets the SE stopping threshold (0.30 / 0.22). Existing sets keep Standard.

## Technical notes

- `src/components/academic/practice/adaptive-engine.ts` is extended, not replaced. Exported Elo helpers (`updateAbility`, `answerScore`, `learningRate`, `startingAbility`) stay so nothing else breaks.
- New pure functions in the same file (or a sibling `irt.ts`): `itemParams(q)` → `{a,b,c}`, `probability3PL`, `itemInformation`, `estimateThetaEAP(items, responses)` (Newton-Raphson with a N(0,1) prior, capped iterations), `seStandardError`, `blendTheta`.
- `selectNextQuestion` switches its cost function to information-maximising with the existing coverage/Bloom/tie-break terms retained.
- New `src/components/academic/practice/item-calibration.ts`: localStorage-backed `getCalibration(id)` / `recordExposure(id, correct, theta)`, applied on top of the tag-seeded parameters.
- `masteryReport` returns the extra fields `se`, `masteryLow`, `masteryHigh`, `infoCurve`; `practice-result.tsx` renders the band and the curve. Existing fields keep their shape so stored attempts still render.
- `AdaptiveConfig` gains `precision?: "standard" | "high"` (optional, defaults to standard) in `mockStore.tsx` and `attempt-store.ts`.
- Theta is handled internally on the logit scale (-3..+3) and converted at the boundaries, so existing 0-1 call sites keep working.
- Guardrails unchanged: fewer than 4 usable bank items → non-adaptive fallback; pool smaller than requested length → run the pool.
