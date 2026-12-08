# Fix: "New batch" dialog crashes the page

## What's happening

Clicking **New batch** on `/ops/batches` crashes the page into the "This page didn't load" screen. Confirmed from the runtime error log:

> A `<Select.Item />` must have a value prop that is not an empty string.

The batch form's Section dropdown offers a "No section" choice with an empty value, which the dropdown component forbids. The same pattern exists in one more place, so it gets fixed too.

## Fix

1. `src/routes/ops.batches.index.tsx` — replace the empty-valued "No section" option with a `__none` sentinel (the same convention already used for "no dean" / "no HoD"), and translate `__none` back to `undefined` when saving on both create and edit; map an existing batch with no section to `__none` when opening the edit dialog.
2. `src/routes/ops.subjects.$subjectId.tsx` — same treatment for the "Chapter level (no topic)" option.

No other behaviour changes.

## Verify

Open `/ops/batches`, click New batch, confirm the dialog renders, create a batch with and without a section, edit it, and confirm the subject page's topic selector still works.
