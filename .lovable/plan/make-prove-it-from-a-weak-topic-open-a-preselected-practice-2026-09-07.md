# Make "Prove it" from a weak topic open a preselected practice test

Clicking the last plan step ("Prove it: take a practice test on Database architecture") currently lands on the generic Custom Practice setup. The topic and difficulty are carried in the URL, but there are three demo-breaking problems:

1. **Start test ignores the selection** — it always launches the subject's first practice set, not one on the weak topic.
2. **No guided state** — the "pre-filled for you" banner and pulsing Start button only appear for tutor/Bloom flows, not for `source=weak-topic`.
3. **Default length** — 15 questions is long for a live demo.

## Changes

1. **Start test honours the selected topic**
   - When topics are selected, Start launches a practice set that belongs to that topic (e.g. a Database architecture set) instead of always the subject's first set.
   - With one topic picked (the weak-topic flow), it resolves that topic's set directly; with several, it picks the first matching set; with none, today's behaviour stays.

2. **Guided weak-topic state on the setup screen**
   - Arriving from the plan (`source=weak-topic`) shows a banner: "Fixing your weak topic — Database architecture. Everything below is pre-selected; just hit Start test."
   - The Start button pulses and the page auto-scrolls to the summary card, same treatment the tutor flow already gets.

3. **Tight preselection**
   - Only the Foundations chapter checked, only "Database architecture" checked under topics, difficulty pre-set from the plan step (Mixed at 38%), "Prioritize weak topics" on.
   - Question count defaults to **10** for this flow so the demo test is quick.

## Verification

Weakest Areas → Database architecture → "Prove it" step → setup screen shows the banner, only that topic selected, Start pulses → Start test opens the practice runner on a Database architecture set.

## Technical notes

- `src/routes/academic.dashboard.$subjectId.custom-practice.tsx`:
  - Resolve start target: `const startItem = selectedTopics.length ? detail.practiceItems.find(p => selectedTopics.includes(p.topicId)) ?? detail.practiceItems[0] : detail.practiceItems[0]` and use `startItem.id` in the Start link.
  - Add `showWeakBanner = initial.source === "weak-topic"`; reuse the existing banner block with weak-topic copy; include it in the pulse/scroll effect condition (rename of the existing `showAutostartBanner` gate to cover both).
  - `useState(initial.btl ? 10 : initial.source === "weak-topic" ? 10 : 15)` for count.
- The weak-topic link already passes `topics`, `difficulty`, `source`, `autostart` from `next-steps.ts` — no planner change needed.
