# Fix activity hover cards across every row

## What will change
- Replace the activity grid’s manually positioned hover card with the existing viewport-aware hover-card control.
- Render the hover card outside the grid’s scrolling area so it cannot be clipped by the top, bottom, left, or right edges.
- Keep the current tile focus ring and all Learning, Practice, intensity, and total details unchanged.
- Configure automatic side flipping, alignment, and collision padding so cards remain fully visible for every subject row and date column.

## Validation
- Check representative tiles in the first, middle, and last rows.
- Check the first, middle, and last date columns.
- Check again after scrolling the activity list and confirm keyboard focus displays the same complete card.
- Verify the dashboard remains error-free.

## Technical details
- Update the shared hover-card wrapper to use its portal layer.
- Refactor the activity cells to use the shared trigger/content primitives instead of absolute positioning and row-index heuristics.
