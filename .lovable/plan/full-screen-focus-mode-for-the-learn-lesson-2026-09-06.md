# Full-screen focus mode for the Learn lesson

## What changes for the student

- A **"Focus mode"** button (expand icon) appears in the lesson's sticky progress header on the Learn tab.
- Clicking it (or pressing **F**) opens the entire lesson in a full-screen, distraction-free overlay: the topic strip, tab switcher, topic tree, sidebar — everything — is hidden behind it. Only the lesson remains: progress header, sections, checkpoints, widgets, and the completion card.
- Exit anytime via an **Exit focus** button (minimize icon), the **Esc** key, or pressing **F** again.
- Progress, checkpoint answers, and "Ask tutor" buttons work exactly the same in focus mode — nothing is lost when toggling in or out.

## How it looks in focus mode

- Full-viewport overlay with a calm backdrop, its own scroll, and a centered reading column (about 45rem wide) so long text stays comfortable instead of stretching edge to edge.
- Slightly larger body text and block spacing in focus mode for readability.
- Tables and diagrams get a horizontal-scroll guard so wide comparison tables never overflow the reading column.
- The sticky progress header stays pinned at the top of the focus view with the progress ring, counts, and the Exit focus button.
- Wide "Try it" interactive widgets (SQL playground etc.) stay full-width within the reading column and keep working.

## Technical notes

- **`src/components/academic/study/learn/lesson-panel.tsx`** — add a `focusMode` state; render the lesson content inside a `createPortal` fixed overlay (`fixed inset-0 z-50 overflow-y-auto bg-background`) when active. Move the lesson body into an inner component so the same JSX renders in both modes (progress is shared state, so answers/read-sections carry over seamlessly).
- Keyboard: `Esc` and `F` handled via `useEffect` keydown listener active only in focus mode; body scroll is locked (`document.body.style.overflow = "hidden"`) while open, restored on close. All browser-only work happens inside `useEffect` (SSR-safe).
- **Focus-mode styling** — a `LessonFocusContext` (boolean) read by `lesson-blocks.tsx` block renderers to bump prose size (`text-[15px] leading-7`), widen section padding (`p-6 sm:p-8`), and wrap `table` blocks in `overflow-x-auto max-w-full`. No hardcoded colors — existing semantic tokens only.
- **Verify** with a Playwright pass: enter focus mode, scroll through sections, answer a checkpoint, confirm progress persists after exiting, and screenshot both modes.
- Uses a portal overlay rather than the browser Fullscreen API so it works reliably in the preview iframe; it still covers the entire viewport.
