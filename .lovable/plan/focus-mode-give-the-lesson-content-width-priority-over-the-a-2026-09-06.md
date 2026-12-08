# Focus mode: give the lesson content width priority over the AI Tutor

## Problem
In focus mode the reading column is capped at `max-w-3xl` (768px) while the docked tutor takes up to 544px, so the interactive lesson content feels cramped on larger screens.

## Change (one file: `src/components/academic/study/learn/lesson-panel.tsx`)

### 1. Wider reading column
- Inner content wrapper changes from `max-w-3xl` to a responsive cap: `max-w-4xl xl:max-w-5xl 2xl:max-w-6xl` (896 → 1024 → 1152px).
- Horizontal padding stays `px-4 sm:px-8`.

### 2. Tutor stays comfortable but secondary
- Docked tutor widths adjusted from `w-[25rem] xl:w-[30rem] 2xl:w-[34rem]` to `w-[24rem] xl:w-[26rem] 2xl:w-[28rem]` — still wide enough for full chat controls, no longer growing aggressively on big screens.
- Applied identically to the `<aside>` and the inner `dockRef` container (they share the width).
- Collapsed rail (`w-14`) unchanged.

### 3. Result per breakpoint
- lg (1024–1280): content gets the full remaining width (~640px + tutor 384px)
- xl (1280–1536): content ~896–1024px, tutor 416px
- 2xl (1536+): content up to 1152px, tutor 448px
- Below lg: tutor hidden, content full width (unchanged)

## Out of scope
- No changes to the tutor header/body, collapse rail, focus bar, or non-focus layout.
- No changes to `lesson-blocks.tsx` typography (the existing focus-mode 15px prose stays).

## Verify
- Playwright: enter focus mode at 1280 and 1700px widths, open tutor, confirm the reading column is visibly wider and the tutor is flush right with no overflow; collapse/expand still works; Esc exits.
- `bunx tsgo --noEmit` clean, build OK.
