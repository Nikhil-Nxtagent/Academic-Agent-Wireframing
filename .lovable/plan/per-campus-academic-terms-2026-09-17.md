# Per-campus academic terms

Today the academic calendar is one list of terms for the whole partner university, with a single
active term. With campuses in place, each campus runs the same term (say 2025-ODD) on its own
dates, and may still be finishing an older term while another campus has already moved on.

## What changes

1. **The term list stays shared per partner.** Terms are still created once on the Academic
   calendar page, so batches, reports and cross-campus comparisons keep talking about the same
   semesters.
2. **Each campus sets its own dates and its own active term.** On the Academic calendar page each
   term row expands into a per-campus list: for every campus you enter start and end dates and can
   mark that term active for that campus.
3. **Nothing is assumed.** A campus with no dates set for a term shows "Not set up for this campus"
   and that term simply doesn't appear as an option there. A campus with no active term shows a
   clear prompt on the calendar and Settings pages with a link to set it up.
4. **Settings shows the campus's term.** The "Active academic term" card follows the campus picker:
   with one campus selected it shows that campus's active term and dates, with "All campuses" it
   lists every campus and its own active term (and flags any campus still missing one).
5. **Screens follow the selected campus.** Anywhere the current term drives what is shown —
   dashboards, batches and their term badges, analytics, reports, the student Academic Agent — the
   term resolves from the selected campus. Under "All campuses", rows carry their own campus's term
   label, and archived-term read-only behaviour is decided per campus.
6. **Creating a batch** defaults to the term active at the batch's campus, and the term dropdown
   only offers terms that campus has set up.
7. **Activity log** records per-campus date edits and active-term changes, naming the campus.

## Bulk import

The Terms/Calendar template becomes one row per term per campus: Term label, Term code, Campus
name, Campus code, Start date, End date, Active. Uploads validate the campus against the target
partner and reject two active terms for the same campus.

## Technical notes

- `Semester` keeps `label`/`code` and loses its partner-wide `startDate`/`endDate`/`isCurrent` as the
  source of truth; a new `campusTerms: { id, campusId, semesterId, startDate, endDate, isCurrent }[]`
  in `src/data/mockStore.tsx` holds the per-campus schedule, with a one-time migration copying each
  existing term's dates and active flag onto every campus of the partner so current data is unchanged.
- Store helpers gain `saveCampusTerm`, `setCampusCurrentTerm`, `campusTermsFor(campusId)`,
  `currentTermFor(campusId)`, `isTermArchivedForCampus(campusId, semesterId)`; existing
  `currentSemesterId`, `termLabel`, `isArchivedTerm` resolve through the active campus and are kept
  as thin wrappers so call sites keep working.
- `src/components/academic/term-context.tsx` reads terms from the store for the selected campus
  rather than the static mock terms, and `isArchived` comes from the campus's active term.
- `SemesterSelector` lists only terms set up for the selected campus; under "All campuses" it is
  replaced by a per-campus summary list.
- Deleting a campus removes its campus-term rows; deleting a term removes all its campus rows and is
  still blocked while batches reference it.
- Backend docs: `campus_terms` table (unique `(campus_id, semester_id)`, partial unique index on
  `is_current` per campus), `semesters` loses its date/active columns, ERD and data-model updated.
- Setup knowledge: the calendar article and FAQ explain per-campus dates and how to activate a term
  for a campus.

## Verify

Set different dates for one term on two campuses, make each campus active on a different term,
confirm Settings and the batch dialogs follow the campus picker, and confirm "All campuses" lists
both terms side by side.
