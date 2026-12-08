# Assessment results visual and analysis upgrade

## Goal
Make assessment reports easier to scan and more impressive in client demos, while giving students clear, question-specific explanations of what their performance means.

## Changes

### 1. Match the Practice report’s topic and Bloom visuals
- Replace the Assessment report’s two plain progress-bar panels with the Practice report’s visual language:
  - an interactive topic donut with the overall assessment accuracy in the centre, topic contribution, marks earned, and percentage labels;
  - a Bloom’s-level stepped chart ordered from Remember through Create, with score bands and the weakest level clearly marked.
- Add the same concise “focus next” callout used in Practice so the weakest topic and thinking level are immediately actionable.
- Keep assessment scoring marks-based, so partial-credit written, code, and spoken answers remain represented correctly.

### 2. Upgrade the spoken-answer depth sunburst
- Restyle the existing five-part spoken-answer wheel using the referenced AI Interview report’s sunburst treatment:
  - score-band colour gradients for each segment;
  - soft tracks, glow and outline for the selected segment;
  - a polished centre score and performance band;
  - clearer external labels with each dimension’s score;
  - stronger hover, click, keyboard-focus, and selected states.
- Increase the chart and its surrounding analysis area, especially on desktop, while keeping it readable and non-overlapping on smaller screens.
- Reuse the Academic Agent’s semantic colour tokens, adding equivalent interview-style score-band tokens only where needed so light and dark themes remain coherent.

### 3. Add richer per-question analysis for Foundations reports
- Apply the expanded analysis only when the assessment belongs to the **Foundations** chapter; reports for other chapters retain their current concise review.
- Give every Foundations question, including MCQs, a structured explanation with:
  - **Performance verdict** — correct, partially correct, incorrect, or skipped, plus marks earned;
  - **What your answer shows** — interpretation tied to the selected response or submitted text;
  - **Expected concept** — the correct reasoning using the authored explanation/model answer;
  - **Gap identified** — the specific missed concept or rubric point;
  - **How to improve** — a concrete next action for a stronger answer;
  - the existing detailed rubric coverage and spoken-depth analysis where applicable.
- For MCQs and multi-select questions, explicitly compare selected choices with the expected choices and explain both correct selections and distractors/missed selections.
- For written, code, and spoken answers, use existing rubric points, coverage, depth, structure, notes, and model answers to produce deterministic, demo-stable insights without adding AI calls or backend work.

## Technical notes
- Refactor the reusable Practice topic donut and Bloom steps into shared result-visual components, then consume them from both Practice and Assessment reports rather than duplicating their implementations.
- Extend the assessment question review with small focused analysis helpers/components; preserve current attempt data and scoring behavior.
- Update the depth wheel’s SVG gradients and sizing based on the referenced project’s `TechSunburst`, adapted to this project’s design tokens and accessibility patterns.
- Verify a Foundations objective report, mixed report, and Viva report on desktop and mobile; confirm MCQ, multi-select, written, code, and spoken review states render correctly and that non-Foundations reports remain concise.
