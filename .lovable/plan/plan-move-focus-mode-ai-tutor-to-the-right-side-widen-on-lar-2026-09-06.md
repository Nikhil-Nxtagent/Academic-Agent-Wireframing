# Plan: Move focus-mode AI Tutor to the right side + widen on large screens

## Goal
In the Learn lesson's focus mode, the docked AI Tutor column currently slides
in from the **left** and is fixed at 25rem. Move it to the **right** so the
reading column stays left and the tutor docks on the right — matching the
default tutor sheet (which already opens on the right side). On larger
screens, widen the docked tutor so all of its header options and body fit
without crowding.

## Changes

### 1. `src/components/academic/study/learn/lesson-panel.tsx`
- Reorder the focus-mode portal layout: move the docked-tutor `<aside>` to
  render **after** the reading scroll column (currently it is the first
  child, making it left).
- Flip the divider border: `border-r border-border` → `border-l border-border`
  (and the `border-r-0` guard → `border-l-0` on the collapsed width).
- Replace the expand-button icon `PanelLeftOpen` with `PanelRightOpen`, and
  update the import from `lucide-react` accordingly. The button's position
  (`absolute inset-0`, full-width rail) stays the same; only the icon/semantics
  change to reflect a right-side dock.
- Widen the dock on large screens (both the `<aside>` and the inner `dockRef`
  container, which must share the same width so the portaled tutor fills it):
  keep the base `w-[25rem]` and add responsive steps on wider breakpoints,
  e.g. `xl:w-[30rem] 2xl:w-[34rem]`. The collapsed rail stays `w-14` on every
  breakpoint. No new fixed pixel overrides inside the tutor body.

### 2. `src/components/academic/tutor/tutor-drawer.tsx`
- Swap the docked minimise button icon from `PanelLeftClose` to
  `PanelRightClose`, updating the import at the top of the file. This keeps
  the minimise affordance consistent with a right-docked column.
- Ensure the docked body uses full width (`w-full`) so it reflows into the
  wider container without internal clipping; the gradient/border styling is
  unchanged.

No other behavior changes: collapse/expand, the scroll-condensing focus bar,
Esc/F exit, body-scroll lock, and the default (non-focus) sheet drawer are
all untouched.

## Verification
- Typecheck: `bunx tsgo --noEmit -p tsconfig.json`
- Playwright (desktop ≥1280, and a wide 2xl pass): open the DBMS study learn
  view, enter focus mode, open the tutor, confirm:
  - tutor column is on the right and the lesson reads on the left, no overlap;
  - on wide screens the tutor header options are all visible (not truncated);
  - collapse → thin right rail → expand; Esc exits.
