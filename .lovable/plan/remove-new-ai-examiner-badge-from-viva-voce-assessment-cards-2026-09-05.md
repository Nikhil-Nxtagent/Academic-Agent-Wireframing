# Remove "New · AI examiner" badge from Viva Voce assessment cards

## Goal
In the Assessments tab (`src/routes/academic.dashboard.$subjectId.assessments.tsx`), the
Viva Voce assessment cards currently show two badges next to the title:
- **Viva voce** (mic icon, violet) — keep this.
- **New · AI examiner** (gradient sparkle pill) — remove this; it doesn't look good.

## Change
In `ConfiguredCard`, delete the second badge block:

```tsx
<span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-500 px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm">
  <Sparkles className="h-3 w-3" /> New · AI examiner
</span>
```

This leaves the `Viva voce` badge, the violet card styling, and the mic icon intact, so the
Viva assessment remains clearly labelled. The `Sparkles` import becomes unused, so it will
be removed from the lucide-react import on line 3.

## Scope
One file, ~6 lines removed plus one import symbol. No other components or behavior change.
