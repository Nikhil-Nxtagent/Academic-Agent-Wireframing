# Highlighter marks and a proper Notes dialog in Learn focus mode

Saving a note in a lesson currently stores the text but leaves the page untouched, and the Notes button opens a small popover with thick amber left-bars.

## What changes for the student

**Saving a note leaves a real highlight**
- The selected sentence stays marked in soft yellow on the lesson page, like a highlighter pen.
- The mark survives entering and leaving focus mode and coming back to the lesson later.
- Deleting a note removes its mark from the page.

**Notes open in a large dialog, like PDF materials**
- The Notes button (both normal and focus mode) opens a wide dialog listing every saved note for that lesson.
- Each note has **Ask Tutor**, **Explain simply**, **Jump to it** (scrolls the lesson to the highlight and flashes it), and delete.
- Selecting text inside the dialog also raises the same Ask Tutor / Explain / Save bar, matching the PDF notes dialog.
- Empty state explains how to save a first note.

**New note card style**
- No thick left border. Each note is a soft rounded card on a very light surface with a hairline border, the quoted text in comfortable reading size, a small highlighter dot and a relative timestamp, with actions revealed as quiet icon buttons in the card's footer row.

## Technical notes

- `viewer/highlights.ts`: unchanged storage shape; lesson notes keep using `lesson:<subjectId>:<topicId>`.
- New `learn/lesson-highlight-paint.ts`: after render (and whenever the highlight list or focus mode changes), walk the text nodes inside the lesson host and wrap the first unmarked occurrence of each saved note's text in a `<mark data-hl-id>` styled `bg-amber-200/50` with rounded corners; unwrap marks whose ids are gone. Normalise whitespace when matching, and skip if the text spans nodes that cannot be split cleanly.
- `LessonSelectionHost` runs the paint effect against its host node (it already re-binds on node change, so focus mode is covered) and exposes a `scrollToHighlight(id)` via context for the dialog's "Jump to it".
- `LessonNotesButton`: swap `Popover` for shadcn `Dialog` (max-w-2xl), reuse `SelectionBar` inside for in-dialog selection, keep the existing tutor context builder for Ask Tutor / Explain prompts.
- Highlight mark styling added as a small rule in `src/styles.css` so it themes with tokens.
