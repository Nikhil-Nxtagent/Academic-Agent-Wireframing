# Make the published site show the latest features

## What is happening

Two separate things keep the live site looking old:

1. **The published site is running an older build.** Everything built since the last publish (partner codes, the campus layer, per-campus terms, the top-right term summary, the faculty designation change) only exists in the preview until the project is published again.
2. **Your browser remembers the old demo data.** The portal saves the whole demo dataset in your browser the first time you open it and reuses that copy forever. New screens arrive with a publish, but new *data* — partner codes, campuses, per-campus term dates, faculty designations — does not, because your saved copy has no such fields. This is why the top-right controls can still look wrong even right after a publish.

## What I will do

**1. Self-healing demo data**
Stamp the demo dataset with a version. When the site loads a saved copy made before the current version, it tops up only the demo records that ship with the app — partner codes and names, campuses and campus codes, per-campus term dates, staff designations — and leaves everything you created or edited untouched. Records you added (your partners, campuses, staff, batches, imports) are never overwritten or removed.

**2. Full pass over the platform**
Walk every screen of the Operations admin and the other portals and confirm each one works from a *pre-existing* saved copy, not just from fresh data: top-right partner/campus/term controls, Partner, Campuses, Institutes, Departments, Programs, Batches, Subjects, Assignments, Faculty, Students, Calendar, Settings, Structure, Reports, Audit log, Setup, plus the faculty/HoD/dean/student views. Anything that only renders correctly with brand-new data gets fixed.

**3. A visible way out**
Keep the existing "Reset demo data" action in Settings, and make it clearly labelled as the way to return to the shipped demo dataset if a saved copy ever looks wrong.

**4. Verify, then publish**
Test in a browser both ways — with an old saved copy loaded, and with nothing saved — confirm the top-right controls and the rest of the platform show the current features, then publish so the live site carries them.

## Technical notes

- Add `SEED_VERSION` alongside `STORE_KEY` in `src/data/mockStore.tsx`, persisted as `seedVersion` on the snapshot.
- Extend `loadPersistedStore()` with a `reconcileSeed(parsed)` step that runs when `parsed.seedVersion !== SEED_VERSION`: reconcile built-in records **by id only** (institutions, campuses, campusTerms for seeded campuses, seeded users' `designation`), filling missing fields and refreshing untouched built-in labels, in the same spirit as the existing `migrateLegacyInstitutionNames` / `migrateCampusLayer` helpers. Never delete unknown ids.
- Keep the existing key-presence shape check, but let it repair a missing key from the seed instead of discarding the whole snapshot where the key is additive (as `campusTerms` already does).
- Verification with Playwright at `localhost:8080`: one run seeding an old-shaped snapshot into `localStorage["ops.store.v2"]` before load, one run with storage cleared; screenshot the top-right controls and walk the `/ops/*` routes checking for console errors.
- Publish at the end via the publish tool.
