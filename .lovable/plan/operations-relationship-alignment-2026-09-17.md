# Operations relationship alignment

## Goal
Bring the Operations admin, creation flows, imports, and Setup guide into one consistent relationship model based on the uploaded matrix and the decisions made during review.

## Confirmed relationship rules

- A Partner has many Campuses; Campus replaces the matrix term “Sub Partner.”
- A Campus has many Institutes.
- An Institute has many Departments and stores a direct relationship to its Programs.
- A Department has many Programs, Subjects, and Batches.
- A Program stores both its Institute and Department; the interface validates that the Department belongs to the selected Institute.
- A Batch belongs to one Department, may optionally belong to one Program, and can span multiple academic terms.
- A Student has one home Department, may optionally belong to one Program, and may belong to multiple Batches.
- A Subject may be assigned to multiple Batches and multiple Faculty members, including batch-specific teaching teams.
- Faculty may span multiple Campuses, Institutes, and Departments. These scopes remain explicit, but the interface and imports validate their hierarchy.
- Sections will be removed; Batches become the only student grouping concept.
- Academic terms remain defined in the Partner catalogue. Campus dates remain the default, with optional Institute-specific date and active-term overrides.
- Dean and HoD remain assignments, not selectable staff roles.

## Implementation

### 1. Align the shared data model
- Add direct Institute ownership to Programs while retaining Department ownership.
- Add optional Program assignment to Batches and Students.
- Replace the single-term Batch field with multi-term membership while preserving term history and past-term access.
- Add Institute term overrides that fall back to Campus dates when no override exists.
- Remove Section records and references from Students, Batches, forms, filters, sample data, reports, and dependency handling.
- Add safe reconciliation for existing saved browser data so prior users retain records and receive inferred defaults where possible.

### 2. Update all creation and editing flows
- Programs: require Campus → Institute → Department selection and persist both Institute and Department.
- Batches: add optional Program and multi-term selection, constrained by Campus, Institute, and Department.
- Students: add optional Program and multi-batch assignment during creation/editing; preserve one home Department.
- Faculty: keep multi-campus, multi-institute, and multi-department controls, but block or explain hierarchy mismatches.
- Academic Calendar: add Institute override controls beneath each Campus schedule, including clear fallback status.
- Remove every Section selector and replace any remaining grouping workflow with Batch selection.

### 3. Update downstream views and behavior
- Show Program assignment on Batch and Student lists/details where present, with a clear “No program assigned” state.
- Make Batch access and history term-aware across all selected terms, including current and past-term views.
- Resolve Student subjects and Faculty access from the union of applicable Batch, Subject, and teaching-team assignments without double-counting.
- Update dashboards, filters, reports, assignments, structure views, deletion dependency checks, activity records, and audit details for the new links.
- Preserve many-to-many Student–Batch and Faculty–Subject/Batch behavior even where the uploaded matrix shows one-to-many.

### 4. Make bulk download/upload match the interface
- Programs: include and enforce Partner, Campus, Institute, Department, and Program identifiers.
- Batches: include optional Program and multiple Academic Terms; remove Section.
- Students: include Partner/Campus names and codes, Institute, Department, optional Program, and multiple Batches; validate every hierarchy level and persist Program.
- Faculty: validate that Departments belong to selected Institutes and Campuses; remove the unused Employee ID field unless it is added as a real stored field.
- Calendar: support Campus defaults and optional Institute overrides while preventing conflicting active terms at the same scope.
- Ensure exported current-data templates round-trip without losing assignments.

### 5. Correct and expand the Setup guide
- Update Get started and Explore the portal to show the confirmed hierarchy, direct versus inherited links, and cardinalities.
- Add a searchable relationship reference for every module pair, using “Campus” instead of “Sub Partner.”
- Explain intentional differences from the uploaded matrix: multi-batch Students, multi-term Batches, multi-teacher Subjects/Batches, optional Program links, and Institute calendar overrides.
- Document all-campus term summaries, codes/identifiers, multi-campus Faculty, hierarchy validation, and identifier-based import matching.
- Remove obsolete Section guidance and clarify Campus-date fallback versus Institute overrides.

## Validation
- Test new and existing saved-data states.
- Verify single-create and bulk-import paths produce equivalent relationships.
- Check hierarchy errors, optional Program behavior, multi-batch Students, multi-term Batches, and Institute term fallback/override behavior.
- Review key Operations pages at desktop and narrow widths for readable selectors, chips, filters, and empty states.
- Verify the Setup guide search and relationship reference match the implemented behavior.
- Confirm the preview has no build, runtime, console, or navigation errors.
