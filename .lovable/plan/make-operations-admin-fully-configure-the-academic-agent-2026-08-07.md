# Make Operations Admin fully configure the Academic Agent

## What I found

The Operations Admin portal already manages institutes, departments, faculty, subjects, batches, students, assignments, chapters/topics/materials, reports and audit — all in the shared store (`src/data/mockStore.tsx`).

But the student-facing Academic Agent does **not** read that store. Every Academic Agent screen is powered by standalone hardcoded files:

- `src/components/academic/mock-data.ts` — student profile, terms, subject list, scores, assessments
- `src/components/academic/subject-detail.ts` — chapters, topics, practice sets, assessments, materials
- `src/components/academic/bloom-data.ts` — Bloom axes, targets, descriptions
- `src/components/academic/dashboard/flashcards-data.ts` — flashcards
- `src/components/academic/dashboard/communication-data.ts`, `weekly-insights`
- `src/components/academic/study/lessons/*` — interactive Learn lessons

So today, setting up a new university client in the ops portal would leave the student app showing the same demo DBMS content. This plan closes that gap.

## Goal

An operations admin can onboard a brand-new university client end to end from `/ops`, and the Academic Agent reflects it with zero code edits.

## Part 1 — Make the Academic Agent read from the store

Introduce a single resolver layer (`src/data/academicResolver.ts`) that builds the Academic Agent view models from store data, falling back to the current demo content only when the store has nothing for a subject. Rewire `mock-data.ts`, `subject-detail.ts`, `bloom-data.ts`, `flashcards-data.ts` and the lesson registry to source from it, keeping their exported shapes so no UI component changes.

## Part 2 — New setup surfaces in the ops portal

**Institution / tenant setup** (new "Institution" screen, replaces the thin Settings page)
- University name, short name, logo, brand accent, contact
- Grading scheme, RAG score thresholds (red/amber/green cut-offs), pass mark
- Weak-topic threshold used across the student app

**Academic calendar**
- Create/edit academic years and terms/semesters with start/end dates, set the active term
- Term is what the student's term switcher shows

**Programs**
- Program (B.Tech CSE etc.) with duration, degree type, department, credit rules
- Students map to a program + batch + section, so the Academic Agent header stops being hardcoded

**Subject setup — extended**
- Add credits, semester, type (core/elective), description, syllabus outcomes
- Per-subject Bloom targets (replaces the global `BLOOM_TARGETS` constant)

**Subject content — extended per topic**
- Existing chapters/topics/materials stay; add per-topic difficulty, Bloom level, estimated minutes, published flag
- **Flashcards authoring** per topic: question, options, correct option, explanation
- **Practice sets**: name, topic, difficulty, question count, Bloom mix
- **Assessments**: name, chapters covered, duration, window (opens/closes), attempts allowed
- **Interactive lessons**: attach a lesson to a topic by picking from the registered lesson library and marking it published (authoring new interactive widgets stays a code task; ops controls which topics show a Learn tab)

**Enrollment**
- Existing batch→subject enrollment drives what subjects each student sees in the Academic Agent

**Readiness / setup checklist** (extends the Reports screen)
- A "New client setup" checklist: institution details, term, institutes, departments, programs, faculty, subjects, batches, students, chapter/topic coverage, materials, flashcards, practice, assessments
- Each row shows done/missing with a deep link to the screen that fixes it

## Part 3 — Nothing is lost: today's content becomes a partner client

All current Academic Agent content (DBMS subject, Foundations chapters, topics, materials, the Data vs Information PDF, flashcards, practice sets, assessments, and the three interactive Learn lessons with their SQL exercises) is migrated **as-is** into the store as a fully configured tenant.

- Tenant 1 — **"Partner University"** (the existing demo): pre-loaded with everything visible today, plus the existing institutes, departments, faculty, batches and students. Opening the Academic Agent looks exactly as it does now.
- Tenant 2 — **"New University"**: an empty client used to demo onboarding from scratch.
- An institution switcher in the ops header (and on the Institution screen) picks the active tenant; the Academic Agent follows it.

This makes the demo story explicit: switch to Partner University and the Academic Agent is fully populated from ops-managed data, proving the two modules are integrated.

## Part 4 — Verification

A "Preview as student" action on a batch or student opens the Academic Agent scoped to that student, so the admin can confirm the setup before go-live.

## Technical notes

- No backend. All state stays in the client-side `StoreProvider` mock store, so the frontend is ready to swap onto a real API later.
- Every new screen reads and writes through store actions only — when the backend arrives, only the store implementation changes, not the screens.
- New store entities: `Institution`, `AcademicYear`, `Program`, `FlashcardItem`, `LessonBinding`; extensions to `Subject`, `Topic`, `Student`, `PracticeSet`, `Assessment`. Records carry an `institutionId` so tenants stay separated.
- New store actions for each, all routed through the existing audit-logging wrapper.
- New routes: `ops.institution`, `ops.calendar`, `ops.programs`, plus new tabs inside `ops.subjects.$subjectId` for flashcards, practice, assessments and lessons.
- `src/components/academic/*` keeps its current export signatures; only their internals switch to the resolver, so the student UI is untouched.
- The interactive lesson widgets stay in code and are registered by id; the Partner University seed binds them to their current topics, so the Learn tab keeps working unchanged.


## Suggested build order

1. Store model + resolver layer, with all of today's content seeded as the "Partner University" tenant — verify the Academic Agent is unchanged before anything else
2. Institution/tenant switcher, calendar, programs screens
3. Subject extensions: credits, Bloom targets, topic metadata
4. Flashcards, practice sets, assessments authoring
5. Lesson binding + setup checklist + preview-as-student
