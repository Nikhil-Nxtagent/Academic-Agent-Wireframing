# Plan — Collapsible, condensed "Your next steps" on practice results

## Goal
Make the "Your next steps" remediation block on the practice result page collapsible (expand/minimize), and redesign it to be modern, clean, simple, and **condensed + crisp** when expanded. No change to the planner logic (`next-steps.ts`) or to where/when it renders.

## Files touched
- `src/components/academic/practice/next-steps-plan.tsx` — the only file edited. (Render call in `practice-result.tsx` and planner in `next-steps.ts` stay as-is.)

## What changes

### 1. Collapsible behavior
- Wrap the section in the existing shadcn `Collapsible` primitive (`@/components/ui/collapsible`).
- Always-visible **header bar**:
  - Left: small `ListChecks` icon in a primary-tinted chip + title "Your next steps".
  - One-line summary: e.g. `4 steps · ~40 min · 2 weak topics` (computed from the built steps).
  - Right: a `{done}/{n} done` progress chip + a chevron toggle button (minimize/expand).
- When **collapsed**: only the header bar shows, plus a single muted hint line (`Focus next: <top weak topic>`) and the primary action of the first step as a compact link so the section stays useful while hidden.
- Default **expanded**; the open/closed preference persists to localStorage keyed by attempt id (`academic.nextsteps.open.<attemptId>`) alongside the existing completion store.

### 2. Condensed step rows (expanded state)
Replace the current tall card-per-step layout with a tighter, single-row stepper:
- Thin vertical connector with small numbered badges (or check when done).
- One row per step: `[badge] [kind icon] Title ……… [topic chip] [time] [action] [done toggle]`.
  - Title truncated to one line; the long `reason` becomes a single short muted subline (or a tooltip) instead of a paragraph.
  - Topic / chapter / Bloom chips condensed into one or two compact chips.
  - Primary action stays a small button (`Open lesson` / `Open material` / `Ask the Tutor` / `Start practice test`), using existing `Link` for route steps and `runStep` for tutor/material.
  - `Mark done` becomes a compact icon-only toggle button (checkbox/check icon) to save horizontal space; keep persisted completion state unchanged.
- Final Custom Practice step gets a primary-tinted highlight row to anchor the end of the plan.
- Reduce padding (`p-3`/`gap-2`), remove redundant borders, keep hover affordance on rows.

### 3. Visual cleanup
- Use existing semantic tokens only (no hardcoded colors). Reuse `border`, `bg-card`, `bg-muted`, `text-primary`, the emerald accent already used for "done", and the indigo accent already used for Bloom chips.
- Keep the `MaterialViewer` overlay and tutor `open()` calls exactly as today.
- Empty/strong-state (no weak topics) keeps its short "you're clear" collapsed-friendly message with the single stretch-test step.

## Acceptance
- Section can be minimized to a header bar and expanded back; preference persists across reloads for the same attempt.
- Expanded view is visibly more compact than today (shorter, single-line titles, icon toggles) while keeping every action reachable.
- Build/typecheck passes; no new dependencies.
