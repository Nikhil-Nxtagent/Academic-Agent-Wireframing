# Polish the Learn tab UI and make "Try it" zones unmistakable

Purely visual work on the Learn tab. All behaviour — progress tracking, checkpoints, widget interactions, tutor hooks, reset — stays exactly as it is.

## Reading experience (lesson panel)

- Give the sticky progress bar a stronger identity: brand-tinted glass background, a circular percent indicator instead of the plain number, and section/checkpoint counts as small pill chips.
- Number each section with a brand-gradient step badge in the card header, and add a subtle left accent bar on the section currently in view so the reader always knows where they are.
- Read sections get a quiet "Read" tick chip rather than a full colour change, so the page doesn't get noisy.
- Warm up the typography rhythm: slightly larger body text and looser line height for prose, tighter spacing between related blocks.
- Refresh supporting blocks with theme colours: key-point lists get a primary-tinted card with check markers, diagrams get gradient node chips and brand arrows, tables get a tinted header row and zebra striping.

## Making interactive zones obvious

The interactive widgets currently look close to a normal content card. They get a distinctly different treatment so students can tell at a glance "this one I touch":

- A visibly separated interactive card: brand gradient border ring, faint dot/grid texture on the surface, and a soft outer glow — clearly lifted off the page compared to reading cards.
- A bolder header bar: a filled primary "TRY IT" badge with a pointer icon (not a pale outline pill), the widget title, and a hint line styled as a call to action.
- Idle-state affordance: until the student interacts, the card carries a gentle pulsing ring and an "Interactive — click around" cue. The pulse stops on first interaction.
- Clear done-state: once marked understood, the ring turns emerald-tinted and the badge switches to a completed state.
- Interactive controls inside the widgets (rows, stage buttons, toggles, dropdowns) get consistent hover/active affordances using primary tokens so clickable things read as clickable.
- Checkpoints get a matching but distinct treatment (quiz-style header badge) so students can tell a question apart from a playground.

## Technical notes

- Main edits: `src/components/academic/study/learn/interactive/shell.tsx` (the `WidgetShell` and `Segmented` used by all six widgets — one change covers every try-it zone), `src/components/academic/study/learn/lesson-blocks.tsx` (callout/table/diagram/keyPoints/checkpoint styling), and `src/components/academic/study/learn/lesson-panel.tsx` (header, section chrome, intro card).
- Light per-widget passes in `interactive/*.tsx` only for hover/selected states on clickable elements; no logic or state changes.
- All colours come from existing semantic tokens (`primary`, `primary-glow`, `card`, `muted`, `border`) — no hardcoded hex or `text-white`/`bg-black`.
- Any pulse/glow animation is defined as a keyframe utility in `src/styles.css` and respects reduced motion.
