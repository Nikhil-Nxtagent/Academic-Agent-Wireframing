# Focus mode: slimmer top bar + side-by-side AI Tutor

## What changes for the student

**1. A calmer top bar in focus mode**

In focus mode the current chunky progress card is replaced by a slim, single-line bar pinned to the top of the reading view:

- Left: small progress ring with the percentage and the lesson title.
- Middle: a thin progress line that fills as sections are read.
- Right: sections / checkpoints counts, the Tutor button, reset, and "Exit focus".
- It shrinks further once you start scrolling (title stays, chips fade out) so it stops competing with the text, and it uses a soft translucent background instead of a heavy bordered card.
- Outside focus mode the header stays exactly as it is today.

**2. AI Tutor side by side, not on top**

In focus mode, tapping the tutor (header button or any section's tutor icon) no longer covers the lesson. Instead:

- The tutor slides in from the **left** as a docked column (about 25rem wide) and the lesson content shifts right, so reading and chatting happen at the same time.
- The tutor column has its own header with **collapse** and **close** controls.
- Collapsed, it becomes a narrow rail on the left edge with the tutor icon and an unread-ish dot; clicking the rail expands it back to full width. The lesson re-expands to full width while collapsed.
- On narrow screens (below ~1024px) the tutor falls back to the existing overlay panel, since there is no room for two columns.
- Outside focus mode the tutor keeps its current right-side overlay behaviour everywhere in the app.

Everything else — checkpoint answers, progress, "Ask tutor" prompts with section context, chat history — works the same.

## Technical notes

- **`tutor-provider.tsx`**: add dock support to the context value — `registerDock(el: HTMLElement | null)`, `docked: boolean`, `dockCollapsed`, `setDockCollapsed`. When a dock target is registered and open is called, the provider renders `TutorDrawer` in docked variant via `createPortal` into that element instead of the `Sheet`. Dock registration is cleared on unmount so normal pages are unaffected.
- **`tutor-drawer.tsx`**: extract the existing body into a shared inner component and add `variant?: "sheet" | "docked"`. Docked variant renders the same header/messages/composer inside a plain flex column (`h-full w-full`), with collapse + close buttons in the header instead of the sheet close. No changes to chat logic, history, modes, or mock-tutor.
- **`lesson-panel.tsx`** (focus overlay only): the portal overlay becomes a flex row — a left dock container (`w-[25rem]`, animated width, `w-14` rail when collapsed, hidden below `lg`) whose inner div is passed to `registerDock`, plus the scrollable reading column that keeps its `max-w-3xl` centering in the remaining space. Below `lg`, dock is not registered so `open()` falls back to the sheet.
- **New `lesson-focus-header.tsx`** (or an inline branch in `lesson-panel.tsx`): the slim focus header, with a scroll-position hook (`useState` + scroll listener on the overlay container) driving the condensed state. Same props/handlers as today (donePct, counts, reset, exit, tutor open) — no progress-logic changes.
- Semantic tokens only; no hardcoded colors. Verify with a Playwright pass: enter focus mode, open tutor, check both columns visible and non-overlapping, collapse/expand the dock, and confirm progress and Esc-to-exit still work.
