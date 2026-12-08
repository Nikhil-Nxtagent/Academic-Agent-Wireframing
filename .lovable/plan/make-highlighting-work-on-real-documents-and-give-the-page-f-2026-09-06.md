# Make highlighting work on real documents, and give the page full space

Today the PDF is shown through the browser's own built-in viewer, which is a sealed box: text you select inside it can't be seen by the page, so no "Ask Tutor / Explain / Save as note" bar appears. The workaround was a separate "Reading notes" panel underneath, which eats half the screen and still isn't the document.

## What changes for the student

**The PDF becomes a real, selectable document**
- Pages render directly in the viewer (crisp, zoomable, page by page or continuous scroll), filling the whole area.
- Selecting any words on the page raises the floating bar: **Ask Tutor**, **Explain simply**, **Save as note** — exactly like the notes pane does today.
- Saved highlights are painted back onto the page in soft amber; clicking one in the Highlights list jumps to that page and flashes it.
- Page controls, zoom, fit-to-width, and "Ask about an area" stay where they are.

**Notes move out of the way**
- "Reading notes" is no longer stacked under the document. A **Notes** button in the toolbar opens them in a dialog over the viewer.
- Text inside that dialog is still selectable with the same three actions.
- Slides, images and scanned pages that have no selectable text keep the drag-a-box "Ask about an area" flow, plus "Ask about this diagram" for images.

**Video keeps the transcript below the player** — unchanged, including click-to-seek and select-to-ask.

**Every material type behaves consistently**
- PDF: real pages + text selection + region select.
- Slides / PowerPoint: page-style stage + region select + notes dialog.
- Images/diagrams: zoom, region select, "Ask about this diagram".
- Video / YouTube: player + synced transcript.
- Anything that fails to load falls back to the current placeholder with a clear message and an "Open original" link, so nothing ever shows a blank box.

## Technical notes

- Add `pdfjs-dist` and render PDFs with its canvas + text layer inside `viewer/pdf-pane.tsx`. Load it lazily behind a client-only boundary (SSR must not import it) and point the worker at `new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url)` so Vite bundles it — no CDN.
- The text layer is real DOM, so the existing `SelectionBar` logic in `doc-pane.tsx` works against it unchanged; selection payload gains the true page number from the rendered page under the selection.
- Highlight painting: store `{ page, rects[] }` (percentages of page size) alongside the existing `Highlight` record in `viewer/highlights.ts`; render absolutely-positioned amber divs over each page. Existing stored highlights without rects still list fine.
- `doc-pane.tsx` is refactored: document stage becomes full-height; the reading-notes block moves into a `notes-dialog.tsx` using the existing shadcn `Dialog`, opened from a toolbar button; `readerNotes()` moves with it.
- `video-pane.tsx` untouched.
- No backend or data-model changes; `summary`, `transcript`, `transcriptCues` fields stay as they are.
