# Access control

Roles: `student`, `faculty`, `hod`, `dean`, `ops_admin`. Roles live in `user_roles`,
never on `profiles`. A user may hold several roles in one institution.

Two rules apply to every request before anything else:

1. **Tenant fence** — `institution_id = current_institution()`. Nothing crosses tenants.
2. **Scope fence** — within the tenant, a staff member sees only their scope:
   - faculty → subjects/batches in `teaching_assignments` where they are the faculty
   - hod → departments in `staff_scopes` (plus everything under them)
   - dean → schools in `staff_scopes` (plus everything under them)
   - ops_admin → the whole tenant

## Matrix

`R` read · `W` write · `own` own rows only · `scope` within their scope · `—` no access

| Table | student | faculty | hod | dean | ops_admin |
|---|---|---|---|---|---|
| institutions | R | R | R | R | RW |
| profiles | R own | R own | R scope | R scope | RW |
| user_roles | — | — | R scope | R scope | RW |
| schools / departments / programs | R | R | R scope / W scope | R scope | RW |
| batches | R own batch | R scope | RW scope | R scope | RW |
| subjects / chapters / topics | R published | RW scope | RW scope | R scope | RW |
| students | R own | R scope | R scope | R scope | RW |
| student_subjects / batch_subjects | R own | R scope | RW scope | R scope | RW |
| teaching_assignments | — | R own | RW scope | R scope | RW |
| staff_scopes | — | R own | R scope | R scope | RW |
| materials | R published | RW scope | RW scope | R scope | RW |
| flashcards | R published (no key) | RW scope | RW scope | R scope | RW |
| lessons | R published | RW scope | RW scope | R scope | RW |
| questions | **— (RPC only)** | RW scope | RW scope | R scope | RW |
| practice_sets / assessments | R published | RW scope | RW scope | R scope | RW |
| assessment_schedules | R own batch | RW scope | RW scope | R scope | RW |
| attempts / attempt_responses | RW own | R scope | R scope | R scope | R |
| flashcard_reviews / lesson_progress | RW own | R scope | R scope | R scope | R |
| topic_mastery / subject_progress | R own | R scope | R scope | R scope | R |
| tutor_configs | R merged | R | R | R | RW |
| tutor_conversations / tutor_messages | RW own | — | — | — | — |
| import_jobs / import_row_errors | — | — | — | — | RW |
| audit_log | — | R scope | R scope | R scope | R |

## Non-negotiables

**Answer keys never reach a student session.** `questions.correct_indexes`,
`questions.answer_text`, `questions.explanation` and `flashcards.correct_index` are
staff-only at the table level. Students receive questions through
`POST /practice/start` and `POST /assessments/:id/start`, which project a
key-stripped shape. Explanations are released only after the answer is recorded.

**Grading is server-side.** `attempts.score`, `attempt_responses.is_correct` and
`marks_awarded` are written by the submit RPC, never by the client. Students may write
`selected` / `answer_text` / `time_spent_sec` and nothing else.

**Assessment windows are enforced on the server.** The start RPC checks
`assessment_schedules` for the student's batch and the remaining `attempts_allowed`.
The UI countdown is cosmetic.

**Role changes are privileged.** Only `ops_admin` writes `user_roles`, and never for
their own row. Appointing an HoD or dean goes through `PUT /departments/:id/hod` /
`PUT /schools/:id/dean`, which grants the role, writes the `staff_scopes` row and the
audit entry as one transaction.

**Tutor conversations are private to the student.** No staff read path in phase 1. If
review is required later, add an explicit, audited moderation view rather than widening
the policy.

**Client-side validation is not a boundary.** The import wizard's checks in
`src/lib/studentImport.ts` and `src/lib/bulkImport/engine.ts` are re-run server-side.

## Auth to replace

`src/lib/auth-gate.ts` is a shared access code (`Nxtagent1`) in `localStorage`. It is a
demo gate with no identity, no roles and no tenant. It is removed entirely when real
auth lands — see `migration-notes.md`.
