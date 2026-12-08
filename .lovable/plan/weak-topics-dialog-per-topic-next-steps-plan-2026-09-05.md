# Weak Topics dialog — per-topic "Next steps" plan

Today the Weak Topics dialog (opened from the dashboard KPI card) lists each weak topic with AI Tutor shortcuts and raw learning materials. We'll add the same structured, step-by-step remediation plan students get on the practice results page — right inside the dialog, with working links — so each weak topic tells the student exactly what to do next.

## What changes

**1. A topic-level plan builder (`src/components/academic/practice/next-steps.ts`)**
- Add a new exported helper `buildTopicNextSteps(topic, ctx)` that reuses the existing step model (`NextStep`, `BuildNextStepsContext`) instead of duplicating logic.
- For a given weak topic it produces the same step pattern as the results page:
  1. **Revise** — the interactive Study → Learn lesson for that topic if one exists, else the best reading material.
  2. **Reinforce** — one supporting material of a different medium (video/PDF/slides).
  3. **Ask Tutor** — a doubt-mode tutor turn pre-seeded with "I'm weak on X (score N%)" context (reusing the dialog's existing `buildWhyWeak` prompt).
  4. **Prove it** — a final Custom Practice test deep link scoped to that topic (`topics=<id>`, difficulty Easy/Mixed by score), matching the results-page terminal step.

**2. Weak Topics dialog UI (`src/components/academic/dashboard/weak-topics-dialog.tsx`)**
- Replace the entire selected-topic body (the "Fix this with the AI Tutor" card and the separate "Learning materials" grid) with a single "Your next steps" section — the same condensed, numbered step list used on the results page.
- Each step carries an icon, title, one-line reason, est. minutes, and an action button:
  - **Revise (lesson)** → `Link` to Study (`?view=learn`), closes the dialog.
  - **Read material / Watch material** → opens the material in the Study split-pane preview (closes the dialog), with an inline "Ask tutor" affordance on the same step.
  - **Ask Tutor** → opens the tutor with topic context and the weak-topic prompt (covers Explain / Ask a doubt / Walk-through via the tutor's own mode controls, so no separate mode grid is needed).
  - **Prove it (final)** → `Link` to Custom Practice scoped to that topic with autostart.
- No standalone AI Tutor card or materials grid remains; everything the student needs to do is a step in the plan.

**3. Threshold behavior (already in place — verified, will keep)**
- The dialog only lists topics with a score below 45%, sorted weakest first. Topic scores update from practice/assessment activity, so once a topic crosses 45% it automatically drops out of the list on the next visit; when none remain the dialog shows the existing "All clear" state. The plan text will mention the 45% goal on the final practice step ("score above 45% to clear this topic").

## Technical notes
- No new data sources: `detail.chapters`, `detail.learningItems`, and the existing `hasLesson` check (from the subject index route) feed the builder.
- The dialog's parent (`academic.dashboard.$subjectId.index.tsx`) will pass `hasLesson` down so lesson links are accurate.
- Fully deterministic — no LLM calls; identical structure to the results-page plan for consistency.
- Verify with typecheck + build, and open the dialog in the browser to confirm steps render with working links.
