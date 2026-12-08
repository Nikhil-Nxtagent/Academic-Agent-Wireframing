# ERD

Grouped by domain. `1--*` reads "one to many". Dotted links are optional FKs.

## Tenancy & identity

```text
institutions 1--* profiles 1--* user_roles
institutions 1--* students   .... students.user_id -> auth.users (nullable)
profiles     1--1 auth.users
```

## Institution structure

```text
institutions
   |
   +--* campuses ................. code extends institutions.code
   |      |
   |      +--* schools ........... dean_id -> profiles
   |             |
   |             +--* departments  hod_id -> profiles
   |                    |
   |                    +--* programs
   |                    +--* batches ... program_id -> programs
   |                    +--* subjects
   |                           |
   |                           +--* chapters
   |                                  |
   |                                  +--* topics
   |
   +--* semesters
          |
          +--* campus_terms ..... campus_id -> campuses (per-campus dates + is_current)
```

## People, enrolment, teaching

```text
students ---* student_subjects *--- subjects
batches  ---* batch_subjects   *--- subjects
students  *--1 batches
profiles ---* teaching_assignments *--- subjects
                     |
                     +--? batches      (null = subject coordinator)
profiles ---* staff_scopes *--- departments / schools
```

## Content authoring

```text
subjects 1--* materials    ..? chapter_id  ..? topic_id
subjects 1--* questions    ..? chapter_id  ..? topic_id
subjects 1--* flashcards   ..? topic_id
subjects 1--* lessons       -- unique per topic_id
```

## Practice & assessment

```text
subjects 1--* practice_sets *--* questions   (practice_set_questions)
subjects 1--* assessments   *--* questions   (assessment_questions)
assessments 1--* assessment_schedules *--1 batches
```

## Student activity

```text
students 1--* attempts ..? assessment_id ..? practice_set_id
              |
              +--* attempt_responses *--1 questions

students 1--* flashcard_reviews *--1 flashcards
students 1--* lesson_progress   *--1 topics
students 1--* topic_mastery     *--1 topics     (rollup, unique per pair)
students 1--* subject_progress  *--1 subjects   (rollup, unique per triple)
```

## AI Tutor

```text
institutions 1--1 tutor_configs (subject_id null)
subjects     1--1 tutor_configs (override rows)
students 1--* tutor_conversations 1--* tutor_messages
                     ..? subject_id ..? chapter_id ..? topic_id
```

## Import & audit

```text
institutions 1--* import_jobs 1--* import_row_errors
institutions 1--* audit_log ..? actor_id -> profiles
```

## Read paths that must stay fast

```text
Subject dashboard   : subject_progress + topic_mastery  (student_id, subject_id)
Topic heat map      : topic_mastery                     (student_id, subject_id)
Areas of improvement: attempts + attempt_responses      (student_id, started_at desc)
Admin analytics     : subject_progress aggregated by batch / department / school
Ops structure tree  : schools -> departments -> batches/subjects -> assignments
```
