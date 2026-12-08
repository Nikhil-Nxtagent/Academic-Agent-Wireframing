# Make highlight / Ask Tutor / Save as note work in focus mode

In focus mode, selecting text in the lesson does nothing — the floating bar with "Ask Tutor", "Explain simply" and "Save as note" never appears. It works in the normal Learn view.

## Cause

When focus mode turns on, the whole lesson is re-rendered into a full-screen overlay. The code that watches for text selection is attached once when the lesson first loads, so after the switch it is still listening to the old, discarded copy of the page. Nothing listens to what is actually on screen.

## Fix

- Re-attach the selection watcher whenever the lesson container changes (entering or leaving focus mode), instead of only once at first load.
- Keep the floating bar positioned correctly inside the full-screen overlay so it appears right above the selected text, above the reading column.
- Saved notes continue to go to the same per-lesson list, so notes saved in focus mode show in the Notes button in both views.

## Verification

Enter focus mode on a DBMS lesson, drag-select a sentence, confirm the bar appears, then check: Ask Tutor sends the quoted snippet into the docked tutor, and Save as note increments the Notes count and lists the note.

## Technical notes

- `src/components/academic/study/learn/lesson-selection.tsx`: replace the `useRef` host + `useEffect(..., [])` with a callback-ref/state node so the `mouseup`/`mousedown` listeners bind to the current DOM node; depend on that node.
- Ensure the floating bar's z-index sits above the focus overlay's sticky bar (`z-50` inside the host).
