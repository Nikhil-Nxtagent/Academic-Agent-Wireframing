# Create a new partner university

Right now there is no way to create one. The top dropdown only switches between the two universities that ship with the product ("Partner University" demo and "New University"), and the Institution setup page can only edit the one you are currently in.

## What you will get

**In the top dropdown**
- A new "Add a new university" item at the bottom of the switcher list.
- It opens a short form: university name, short name, logo initials, brand colour, contact email, website.
- On create, the portal switches to the new university straight away and confirms with a toast.

**On the Institution setup page**
- A "New university" button next to "Save changes" that opens the same form.

**What the new university starts with**
- Completely empty: no institutes, departments, programs, subjects, staff, batches or students. Nothing is carried over from the demo university.
- Grading defaults are pre-filled (percentage, pass mark 40, red below 50, green from 75, weak topic 45) and can be changed any time on the Institution setup page.
- Straight after creating it, you land on the Setup tab's step-by-step checklist, which will show every step at zero so you know exactly what to fill in first — either by hand or with the bulk import templates.

**Everything else stays scoped**
- Each record already belongs to one university, so the new one stays clean and the demo data is untouched.
- Creating a university is recorded in the activity and audit log like any other change.

## Technical notes

- `src/data/mockStore.tsx`: add `createInstitution(input)` to the store context — generates `uid("inst")`, merges the passed fields over the grading defaults, appends to `institutions`, writes a `create` / `Institution` audit entry, then sets it active. Existing `saveInstitution` is unchanged (update only).
- Scoping already works for a fresh tenant: `scopeToInstitution` treats unowned records as belonging to `PARTNER_INSTITUTION_ID`, and every create path stamps `ownership[id] = activeInstitutionId`, so a new institution id resolves to empty lists across the portal with no extra work.
- New shared component `src/components/ops/NewInstitutionDialog.tsx` — controlled `open`/`onOpenChange`, the identity fields, brand colour input, simple required-name validation, calls `createInstitution` then navigates to `/ops/setup?tab=start`.
- `src/components/ops/InstitutionSwitcher.tsx`: add a `DropdownMenuItem` with a Plus icon above the footer note, wired to local dialog state.
- `src/routes/ops.institution.tsx`: add the "New university" button in the `PageHeader` action row using the same dialog.
- `src/components/ops/setup/knowledge.ts`: extend the Institution module guide and add an FAQ entry ("How do I onboard a new partner university?") so the Setup search answers it.
- Verify with type check, build, and a Playwright pass: create a university from the dropdown, confirm the switch, confirm Setup shows all-zero counts, confirm departments/subjects/students lists are empty, then switch back and confirm the demo data is intact.
