# Make highlighting reliable in Learn focus mode

In focus mode, selecting a sentence and choosing "Save as note" does nothing for you — sometimes the little bar doesn't show at all. On my test run the bar did appear and saving worked, so this is a timing-sensitive problem rather than a missing feature: the bar is being dismissed in the fraction of a second between pressing and releasing the mouse on it, and the selection watcher only reacts to a few specific gestures.

## What will change

- Make the action bar act the moment you press a button, instead of waiting for a full click that can be cancelled when the selection clears.
- Keep the bar on screen while your pointer is on it, so pressing "Save as note", "Ask Tutor" or "Explain simply" always registers.
- Detect the selection itself rather than only mouse-release, so double-click, triple-click, keyboard selection and touch drags all raise the bar.
- Keep the bar above the focus-mode top bar and inside the reading column, and nudge it down when the selection sits near the top edge so it is never tucked behind the header.
- After saving, the sentence stays highlighted in yellow and the Notes counter goes up, in both normal and focus mode.

## Verification

In focus mode: drag-select a sentence, double-click a word, and select text inside an activity box; each should raise the bar. Press "Save as note" in each case and confirm the yellow highlight appears and the Notes count increases; press "Ask Tutor" and confirm the quoted text lands in the tutor panel.

## Technical notes

- `src/components/academic/study/viewer/selection-bar.tsx`: trigger actions on `onPointerDown` with `e.preventDefault()` (keep the `onClick` as a fallback), so losing the DOM selection can't cancel the action; bump to `z-50`.
- `src/components/academic/study/learn/lesson-selection.tsx`: add a `document`-level `selectionchange` listener (debounced via `requestAnimationFrame`/short timeout) alongside the existing `mouseup`/`keyup`, guarded by `host.contains(range.commonAncestorContainer)`; do not clear `sel` while a pointer is down on `[data-selection-bar]`; clamp the computed `y` so the bar can flip below the selection when it would overlap the sticky focus header.
- No change to the notes store or `lesson-highlight-paint.ts`.
