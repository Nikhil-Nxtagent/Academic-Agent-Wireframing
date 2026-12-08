# Fix stale partner names on the published portal

## Cause confirmed

The published portal restores its Operations data from browser storage. Existing visitors therefore keep the older built-in names even though the bundled defaults now say **KLU University** and **SRM University**.

## What will change

- Add a small stored-data migration for the two built-in partner records:
  - `Partner University` → `KLU University`, with `KLU` as its short label and initials.
  - `New University` → `SRM University`, with `SRM` as its short label and initials.
- Match the built-in partner IDs and old values so user-created partners and intentionally edited names are not overwritten.
- Keep all existing Operations data, partner switching, and newly created partners intact.

## Verification

- Test an existing saved browser state containing the old names and confirm the top-right dropdown updates automatically.
- Test a fresh browser state and confirm both new names appear.
- Confirm custom partner records remain unchanged and the portal builds successfully.
- Publish the corrected frontend so the migration reaches the public website.
