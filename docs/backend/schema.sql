-- =====================================================================
-- Academic Agent — backend schema draft (PostgreSQL / Supabase-compatible)
--
-- STATUS: DRAFT. This file is NOT an applied migration. It is a
-- ready-to-run starting point for the backend engineer. Review, adjust,
-- then split into ordered migrations before executing on a real project.
--
-- Conventions used throughout:
--   * uuid primary keys, default gen_random_uuid()
--   * every tenant-scoped table carries institution_id
--   * created_at / updated_at timestamptz on every table
--   * deleted_at timestamptz for soft delete where content must survive
--   * natural-key unique indexes so bulk imports are idempotent upserts
--   * GRANTs immediately after CREATE TABLE, then RLS, then policies
--
-- Roles assumed: anon, authenticated, service_role.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- 0. Enums
-- ---------------------------------------------------------------------
create type public.app_role       as enum ('student','faculty','hod','dean','ops_admin');
create type public.degree_type    as enum ('UG','PG','Diploma','PhD');
create type public.grading_scheme as enum ('percentage','gpa10','gpa4');
create type public.subject_type   as enum ('core','elective','lab');
create type public.bloom_level    as enum ('remember','understand','apply','analyze','evaluate');
create type public.difficulty     as enum ('easy','medium','hard');
create type public.question_type  as enum ('mcq','multi','truefalse','short');
create type public.material_kind  as enum ('notes','pdf','video','slides','reading','link');
create type public.set_mode       as enum ('manual','auto');
create type public.reveal_mode    as enum ('immediate','end');
create type public.schedule_state as enum ('scheduled','live','closed');
create type public.attempt_state  as enum ('in_progress','submitted','graded','abandoned');
create type public.activity_kind  as enum ('assessment','practice','flashcard','lesson','tutor');
create type public.tutor_scope    as enum ('institution','subject');
create type public.audit_action   as enum ('create','update','delete','assign','import');

-- ---------------------------------------------------------------------
-- 1. Tenancy & identity
-- ---------------------------------------------------------------------

create table public.institutions (
  id                  uuid primary key default gen_random_uuid(),
  name                text not null,
  short_name          text not null,
  slug                text not null unique,           -- natural key for imports
  code                text not null,                  -- short partner code, e.g. KLU; prefixes campus codes
  logo_text           text,
  brand_accent        text,
  contact_email       text,
  website             text,
  grading_scheme      public.grading_scheme not null default 'percentage',
  pass_mark           int  not null default 40,
  rag_red             int  not null default 45,
  rag_green           int  not null default 75,
  weak_topic_threshold int not null default 45,
  is_demo             boolean not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
grant select on public.institutions to authenticated;
grant all    on public.institutions to service_role;
alter table public.institutions enable row level security;

-- Application-level profile for every human. One row per auth.users row.
create table public.profiles (
  id             uuid primary key references auth.users(id) on delete cascade,
  institution_id uuid not null references public.institutions(id) on delete cascade,
  full_name      text not null,
  email          text not null,
  employee_id    text,
  avatar_url     text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (institution_id, email)
);
grant select, update on public.profiles to authenticated;
grant all            on public.profiles to service_role;
alter table public.profiles enable row level security;

-- Roles live in their own table (never on profiles) to prevent privilege escalation.
create table public.user_roles (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  institution_id uuid not null references public.institutions(id) on delete cascade,
  role           public.app_role not null,
  created_at     timestamptz not null default now(),
  unique (user_id, institution_id, role)
);
grant select on public.user_roles to authenticated;
grant all    on public.user_roles to service_role;
alter table public.user_roles enable row level security;

-- Security-definer helpers. RLS policies call these; they never recurse.
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.current_institution()
returns uuid language sql stable security definer set search_path = public as $$
  select institution_id from public.profiles where id = auth.uid()
$$;

-- ---------------------------------------------------------------------
-- 2. Institution structure
-- ---------------------------------------------------------------------

-- A partner can run several campuses. campuses.code always extends
-- institutions.code (KLU -> KLU-MAIN), which is what the UI enforces.
create table public.campuses (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  name           text not null,
  name_key       text not null,                        -- normalised: lower(trim(name))
  code           text not null,
  city           text,
  contact_email  text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz,
  unique (institution_id, name_key),
  unique (institution_id, code)
);
grant select on public.campuses to authenticated;
grant all    on public.campuses to service_role;
alter table public.campuses enable row level security;

create table public.schools (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  campus_id      uuid references public.campuses(id) on delete restrict,
  name           text not null,
  name_key       text not null,                        -- normalised: lower(trim(name))
  dean_id        uuid references public.profiles(id) on delete set null,  -- primary dean only
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz,
  unique (institution_id, name_key)
);
grant select on public.schools to authenticated;
grant all    on public.schools to service_role;
alter table public.schools enable row level security;

-- A school can have several deans. schools.dean_id stays as the primary one.
create table public.school_deans (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  school_id      uuid not null references public.schools(id) on delete cascade,
  profile_id     uuid not null references public.profiles(id) on delete cascade,
  is_primary     boolean not null default false,
  created_at     timestamptz not null default now(),
  unique (school_id, profile_id)
);
grant select on public.school_deans to authenticated;
grant all    on public.school_deans to service_role;
alter table public.school_deans enable row level security;
create index on public.school_deans (institution_id, school_id);

create table public.departments (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  school_id      uuid references public.schools(id) on delete set null,
  name           text not null,
  name_key       text not null,
  hod_id         uuid references public.profiles(id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz,
  unique (institution_id, name_key)                    -- import upsert key
);
grant select on public.departments to authenticated;
grant all    on public.departments to service_role;
alter table public.departments enable row level security;
create index on public.departments (institution_id);

create table public.programs (
  id              uuid primary key default gen_random_uuid(),
  institution_id  uuid not null references public.institutions(id) on delete cascade,
  department_id   uuid not null references public.departments(id) on delete cascade,
  name            text not null,
  code            text not null,
  degree_type     public.degree_type not null default 'UG',
  duration_years  int,
  total_credits   int,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  deleted_at      timestamptz,
  unique (institution_id, code)
);
grant select on public.programs to authenticated;
grant all    on public.programs to service_role;
alter table public.programs enable row level security;

create table public.semesters (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  code           text not null,
  label          text not null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (institution_id, code)
);
grant select on public.semesters to authenticated;
grant all    on public.semesters to service_role;
alter table public.semesters enable row level security;

-- A term is shared across the university, but every campus keeps its own dates
-- and decides on its own which term is currently running.
create table public.campus_terms (
  id          uuid primary key default gen_random_uuid(),
  campus_id   uuid not null references public.campuses(id) on delete cascade,
  semester_id uuid not null references public.semesters(id) on delete cascade,
  start_date  date not null,
  end_date    date not null,
  is_current  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (campus_id, semester_id),
  check (end_date >= start_date)
);
-- At most one running term per campus.
create unique index campus_terms_one_current
  on public.campus_terms (campus_id) where is_current;
grant select on public.campus_terms to authenticated;
grant all    on public.campus_terms to service_role;
alter table public.campus_terms enable row level security;

-- Batch and section are the same entity in this product.
create table public.batches (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  department_id  uuid not null references public.departments(id) on delete cascade,
  program_id     uuid references public.programs(id) on delete set null,
  name           text not null,
  name_key       text not null,
  intake_year    int,
  -- The academic term the batch runs in. A batch lives in exactly one term;
  -- rolling it forward creates a new row in the next term with the same members.
  semester_id    uuid not null references public.semesters(id) on delete restrict,
  rolled_from_id uuid references public.batches(id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz,
  unique (institution_id, semester_id, name_key)       -- same name may repeat in a later term
);
grant select on public.batches to authenticated;
grant all    on public.batches to service_role;
alter table public.batches enable row level security;
create index on public.batches (institution_id, department_id);
create index on public.batches (institution_id, semester_id);

create table public.subjects (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  department_id  uuid not null references public.departments(id) on delete cascade,
  code           text not null,
  name           text not null,
  semester_no    int,
  credits        int,
  type           public.subject_type not null default 'core',
  description    text,
  outcomes       text[] not null default '{}',
  bloom_targets  jsonb  not null default '{}'::jsonb,  -- {remember:..,understand:..,..}
  academic_key   text,                                  -- links to a built-in Academic Agent subject
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz,
  unique (institution_id, code)                        -- import upsert key
);
grant select on public.subjects to authenticated;
grant all    on public.subjects to service_role;
alter table public.subjects enable row level security;
create index on public.subjects (institution_id, department_id);

create table public.chapters (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  subject_id     uuid not null references public.subjects(id) on delete cascade,
  name           text not null,
  sort_order     int  not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz
);
grant select on public.chapters to authenticated;
grant all    on public.chapters to service_role;
alter table public.chapters enable row level security;
create index on public.chapters (subject_id, sort_order);

create table public.topics (
  id                uuid primary key default gen_random_uuid(),
  institution_id    uuid not null references public.institutions(id) on delete cascade,
  chapter_id        uuid not null references public.chapters(id) on delete cascade,
  name              text not null,
  sort_order        int  not null default 0,
  difficulty        public.difficulty  not null default 'medium',
  bloom_level       public.bloom_level not null default 'understand',
  estimated_minutes int  not null default 15,
  published         boolean not null default false,
  assessed          boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz
);
grant select on public.topics to authenticated;
grant all    on public.topics to service_role;
alter table public.topics enable row level security;
create index on public.topics (chapter_id, sort_order);

-- ---------------------------------------------------------------------
-- 3. People, enrolment and teaching assignments
-- ---------------------------------------------------------------------

create table public.students (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  user_id        uuid references auth.users(id) on delete set null,  -- null until they log in
  full_name      text not null,
  email          text not null,
  email_key      text not null,                        -- lower(trim(email))
  roll_no        text,
  roll_key       text,                                 -- normalised roll number
  department_id  uuid references public.departments(id) on delete set null,
  batch_id       uuid references public.batches(id) on delete set null,
  program_id     uuid references public.programs(id) on delete set null,
  status         text not null default 'active',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz,
  unique (institution_id, email_key)
);
create unique index students_roll_key_uidx
  on public.students (institution_id, roll_key) where roll_key is not null;
grant select on public.students to authenticated;
grant all    on public.students to service_role;
alter table public.students enable row level security;
create index on public.students (institution_id, batch_id);

-- Explicit subject enrolment. Rows inherited from a batch are marked source='batch'
-- so a batch re-sync can replace them without touching manual additions.
create table public.student_subjects (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  student_id     uuid not null references public.students(id) on delete cascade,
  subject_id     uuid not null references public.subjects(id) on delete cascade,
  source         text not null default 'batch',        -- 'batch' | 'manual' | 'import'
  created_at     timestamptz not null default now(),
  unique (student_id, subject_id)
);
grant select on public.student_subjects to authenticated;
grant all    on public.student_subjects to service_role;
alter table public.student_subjects enable row level security;
create index on public.student_subjects (subject_id);

-- Which subjects a batch studies.
create table public.batch_subjects (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  batch_id       uuid not null references public.batches(id) on delete cascade,
  subject_id     uuid not null references public.subjects(id) on delete cascade,
  created_at     timestamptz not null default now(),
  unique (batch_id, subject_id)
);
grant select on public.batch_subjects to authenticated;
grant all    on public.batch_subjects to service_role;
alter table public.batch_subjects enable row level security;

-- Who teaches what, to whom. batch_id null = subject owner / coordinator.
create table public.teaching_assignments (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  subject_id     uuid not null references public.subjects(id) on delete cascade,
  faculty_id     uuid not null references public.profiles(id) on delete cascade,
  batch_id       uuid references public.batches(id) on delete cascade,
  semester_id    uuid references public.semesters(id) on delete set null,
  created_at     timestamptz not null default now(),
  unique (subject_id, faculty_id, batch_id)
);
grant select on public.teaching_assignments to authenticated;
grant all    on public.teaching_assignments to service_role;
alter table public.teaching_assignments enable row level security;
create index on public.teaching_assignments (faculty_id);

-- Faculty scope beyond direct teaching (HoD over departments, dean over schools).
create table public.staff_scopes (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  user_id        uuid not null references public.profiles(id) on delete cascade,
  school_id      uuid references public.schools(id) on delete cascade,
  department_id  uuid references public.departments(id) on delete cascade,
  created_at     timestamptz not null default now()
);
grant select on public.staff_scopes to authenticated;
grant all    on public.staff_scopes to service_role;
alter table public.staff_scopes enable row level security;

-- ---------------------------------------------------------------------
-- 4. Content authoring
-- ---------------------------------------------------------------------

create table public.materials (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  subject_id     uuid not null references public.subjects(id) on delete cascade,
  chapter_id     uuid references public.chapters(id) on delete set null,
  topic_id       uuid references public.topics(id) on delete set null,
  title          text not null,
  kind           public.material_kind not null default 'notes',
  url            text,
  storage_path   text,                                 -- object-storage key when uploaded
  published      boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz
);
grant select on public.materials to authenticated;
grant all    on public.materials to service_role;
alter table public.materials enable row level security;
create index on public.materials (subject_id, chapter_id, topic_id);

create table public.questions (
  id              uuid primary key default gen_random_uuid(),
  institution_id  uuid not null references public.institutions(id) on delete cascade,
  subject_id      uuid not null references public.subjects(id) on delete cascade,
  chapter_id      uuid references public.chapters(id) on delete set null,
  topic_id        uuid references public.topics(id) on delete set null,
  type            public.question_type not null default 'mcq',
  stem            text not null,
  options         jsonb not null default '[]'::jsonb,  -- string[]
  correct_indexes int[] not null default '{}',
  answer_text     text,
  explanation     text,
  bloom_level     public.bloom_level not null default 'understand',
  difficulty      public.difficulty  not null default 'medium',
  marks           int not null default 1,
  tags            text[] not null default '{}',
  published       boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  deleted_at      timestamptz
);
grant select on public.questions to authenticated;
grant all    on public.questions to service_role;
alter table public.questions enable row level security;
create index on public.questions (subject_id, topic_id, published);
-- NOTE: correct_indexes / answer_text must never reach a student before grading.
-- Expose student-facing questions through a view or an RPC that strips them.

create table public.flashcards (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  subject_id     uuid not null references public.subjects(id) on delete cascade,
  topic_id       uuid references public.topics(id) on delete set null,
  question       text not null,
  options        jsonb not null default '[]'::jsonb,
  correct_index  int  not null default 0,
  explanation    text,
  published      boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
grant select on public.flashcards to authenticated;
grant all    on public.flashcards to service_role;
alter table public.flashcards enable row level security;
create index on public.flashcards (subject_id, topic_id, published);

-- Interactive Learn-tab lessons authored as JSON in Operations Admin.
create table public.lessons (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  subject_id     uuid not null references public.subjects(id) on delete cascade,
  topic_id       uuid references public.topics(id) on delete cascade,
  lesson_key     text,                                 -- built-in lesson key when bound, not authored
  body           jsonb,                                -- Lesson JSON (see lesson-types.ts)
  published      boolean not null default false,
  version        int not null default 1,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (topic_id)
);
grant select on public.lessons to authenticated;
grant all    on public.lessons to service_role;
alter table public.lessons enable row level security;

-- ---------------------------------------------------------------------
-- 5. Practice & assessment definitions
-- ---------------------------------------------------------------------

create table public.practice_sets (
  id                uuid primary key default gen_random_uuid(),
  institution_id    uuid not null references public.institutions(id) on delete cascade,
  subject_id        uuid not null references public.subjects(id) on delete cascade,
  chapter_id        uuid references public.chapters(id) on delete set null,
  topic_id          uuid references public.topics(id) on delete set null,
  title             text not null,
  difficulty        text not null default 'Mixed',     -- Easy | Mixed | Hard
  question_count    int  not null default 10,
  bloom_mix         public.bloom_level[] not null default '{}',
  mode              public.set_mode not null default 'auto',
  shuffle_questions boolean not null default true,
  shuffle_options   boolean not null default true,
  reveal            public.reveal_mode not null default 'immediate',
  time_limit_minutes int,
  retakes           int,
  published         boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
grant select on public.practice_sets to authenticated;
grant all    on public.practice_sets to service_role;
alter table public.practice_sets enable row level security;

create table public.practice_set_questions (
  practice_set_id uuid not null references public.practice_sets(id) on delete cascade,
  question_id     uuid not null references public.questions(id) on delete cascade,
  sort_order      int  not null default 0,
  primary key (practice_set_id, question_id)
);
grant select on public.practice_set_questions to authenticated;
grant all    on public.practice_set_questions to service_role;
alter table public.practice_set_questions enable row level security;

create table public.assessments (
  id                uuid primary key default gen_random_uuid(),
  institution_id    uuid not null references public.institutions(id) on delete cascade,
  subject_id        uuid not null references public.subjects(id) on delete cascade,
  semester_id       uuid references public.semesters(id) on delete set null,
  title             text not null,
  instructions      text,
  chapter_ids       uuid[] not null default '{}',
  mode              public.set_mode not null default 'manual',
  question_count    int,
  duration_minutes  int not null default 60,
  total_marks       int,
  pass_mark         int,
  negative_marking  numeric(4,2) not null default 0,
  attempts_allowed  int not null default 1,
  shuffle_questions boolean not null default true,
  proctored         boolean not null default false,
  published         boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz
);
grant select on public.assessments to authenticated;
grant all    on public.assessments to service_role;
alter table public.assessments enable row level security;
create index on public.assessments (subject_id, published);

create table public.assessment_questions (
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  question_id   uuid not null references public.questions(id) on delete cascade,
  sort_order    int  not null default 0,
  marks         int,
  primary key (assessment_id, question_id)
);
grant select on public.assessment_questions to authenticated;
grant all    on public.assessment_questions to service_role;
alter table public.assessment_questions enable row level security;

-- Batch-wise windows: the same assessment opens at different times per batch.
create table public.assessment_schedules (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  assessment_id  uuid not null references public.assessments(id) on delete cascade,
  batch_id       uuid not null references public.batches(id) on delete cascade,
  opens_at       timestamptz not null,
  closes_at      timestamptz not null,
  status         public.schedule_state not null default 'scheduled',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (assessment_id, batch_id),
  check (closes_at > opens_at)
);
grant select on public.assessment_schedules to authenticated;
grant all    on public.assessment_schedules to service_role;
alter table public.assessment_schedules enable row level security;
create index on public.assessment_schedules (batch_id, opens_at);

-- ---------------------------------------------------------------------
-- 6. Student activity (high volume — index and partition-ready)
-- ---------------------------------------------------------------------

create table public.attempts (
  id              uuid primary key default gen_random_uuid(),
  institution_id  uuid not null references public.institutions(id) on delete cascade,
  student_id      uuid not null references public.students(id) on delete cascade,
  subject_id      uuid not null references public.subjects(id) on delete cascade,
  kind            public.activity_kind not null,       -- 'assessment' | 'practice'
  assessment_id   uuid references public.assessments(id)   on delete set null,
  practice_set_id uuid references public.practice_sets(id) on delete set null,
  state           public.attempt_state not null default 'in_progress',
  score           numeric(6,2),                        -- null until graded
  max_score       numeric(6,2),
  percent         numeric(5,2),
  time_spent_sec  int not null default 0,
  started_at      timestamptz not null default now(),
  submitted_at    timestamptz,
  graded_at       timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
grant select, insert, update on public.attempts to authenticated;
grant all                    on public.attempts to service_role;
alter table public.attempts enable row level security;
create index on public.attempts (student_id, subject_id, started_at desc);
create index on public.attempts (assessment_id) where assessment_id is not null;

create table public.attempt_responses (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  attempt_id     uuid not null references public.attempts(id) on delete cascade,
  question_id    uuid not null references public.questions(id) on delete cascade,
  selected       int[] not null default '{}',
  answer_text    text,
  is_correct     boolean,
  marks_awarded  numeric(6,2),
  time_spent_sec int not null default 0,
  answered_at    timestamptz not null default now(),
  unique (attempt_id, question_id)
);
grant select, insert, update on public.attempt_responses to authenticated;
grant all                    on public.attempt_responses to service_role;
alter table public.attempt_responses enable row level security;
create index on public.attempt_responses (question_id);

create table public.flashcard_reviews (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  student_id     uuid not null references public.students(id) on delete cascade,
  flashcard_id   uuid not null references public.flashcards(id) on delete cascade,
  selected_index int,
  is_correct     boolean,
  reviewed_at    timestamptz not null default now()
);
grant select, insert on public.flashcard_reviews to authenticated;
grant all            on public.flashcard_reviews to service_role;
alter table public.flashcard_reviews enable row level security;
create index on public.flashcard_reviews (student_id, reviewed_at desc);

create table public.lesson_progress (
  id              uuid primary key default gen_random_uuid(),
  institution_id  uuid not null references public.institutions(id) on delete cascade,
  student_id      uuid not null references public.students(id) on delete cascade,
  topic_id        uuid not null references public.topics(id) on delete cascade,
  checkpoints_done int not null default 0,
  checkpoints_total int not null default 0,
  completed       boolean not null default false,
  last_block_id   text,
  updated_at      timestamptz not null default now(),
  unique (student_id, topic_id)
);
grant select, insert, update on public.lesson_progress to authenticated;
grant all                    on public.lesson_progress to service_role;
alter table public.lesson_progress enable row level security;

-- Rolled-up mastery per student per topic. Written by a job or trigger from
-- attempt_responses; read by every heat-map, weak-topic and RAG surface.
create table public.topic_mastery (
  id                uuid primary key default gen_random_uuid(),
  institution_id    uuid not null references public.institutions(id) on delete cascade,
  student_id        uuid not null references public.students(id) on delete cascade,
  topic_id          uuid not null references public.topics(id) on delete cascade,
  subject_id        uuid not null references public.subjects(id) on delete cascade,
  score_percent     numeric(5,2) not null default 0,
  attempts_count    int not null default 0,
  questions_seen    int not null default 0,
  questions_correct int not null default 0,
  last_activity_at  timestamptz,
  updated_at        timestamptz not null default now(),
  unique (student_id, topic_id)
);
grant select on public.topic_mastery to authenticated;
grant all    on public.topic_mastery to service_role;
alter table public.topic_mastery enable row level security;
create index on public.topic_mastery (subject_id, score_percent);

create table public.subject_progress (
  id                uuid primary key default gen_random_uuid(),
  institution_id    uuid not null references public.institutions(id) on delete cascade,
  student_id        uuid not null references public.students(id) on delete cascade,
  subject_id        uuid not null references public.subjects(id) on delete cascade,
  semester_id       uuid references public.semesters(id) on delete set null,
  completion_percent numeric(5,2) not null default 0,
  avg_score_percent  numeric(5,2) not null default 0,
  practice_minutes   int not null default 0,
  last_active_at     timestamptz,
  updated_at         timestamptz not null default now(),
  unique (student_id, subject_id, semester_id)
);
grant select on public.subject_progress to authenticated;
grant all    on public.subject_progress to service_role;
alter table public.subject_progress enable row level security;

-- ---------------------------------------------------------------------
-- 7. AI Tutor
-- ---------------------------------------------------------------------

-- One row per institution (subject_id null) plus per-subject overrides.
create table public.tutor_configs (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  scope          public.tutor_scope not null default 'institution',
  subject_id     uuid references public.subjects(id) on delete cascade,
  config         jsonb not null default '{}'::jsonb,   -- partial TutorConfig; merged at read time
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create unique index tutor_configs_inst_uidx
  on public.tutor_configs (institution_id) where subject_id is null;
create unique index tutor_configs_subject_uidx
  on public.tutor_configs (subject_id) where subject_id is not null;
grant select on public.tutor_configs to authenticated;
grant all    on public.tutor_configs to service_role;
alter table public.tutor_configs enable row level security;

create table public.tutor_conversations (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  student_id     uuid not null references public.students(id) on delete cascade,
  subject_id     uuid references public.subjects(id) on delete set null,
  chapter_id     uuid references public.chapters(id) on delete set null,
  topic_id       uuid references public.topics(id) on delete set null,
  title          text,
  mode           text,                                 -- learn | doubt | practice | walkthrough
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
grant select, insert, update, delete on public.tutor_conversations to authenticated;
grant all                            on public.tutor_conversations to service_role;
alter table public.tutor_conversations enable row level security;
create index on public.tutor_conversations (student_id, updated_at desc);

create table public.tutor_messages (
  id              uuid primary key default gen_random_uuid(),
  institution_id  uuid not null references public.institutions(id) on delete cascade,
  conversation_id uuid not null references public.tutor_conversations(id) on delete cascade,
  role            text not null,                       -- user | assistant | system
  content         text not null,
  payload         jsonb,                               -- practice cards, citations, chips
  tokens_in       int,
  tokens_out      int,
  created_at      timestamptz not null default now()
);
grant select, insert on public.tutor_messages to authenticated;
grant all            on public.tutor_messages to service_role;
alter table public.tutor_messages enable row level security;
create index on public.tutor_messages (conversation_id, created_at);

-- ---------------------------------------------------------------------
-- 8. Bulk import & audit
-- ---------------------------------------------------------------------

create table public.import_jobs (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  created_by     uuid references public.profiles(id) on delete set null,
  kind           text not null,                        -- students | setup
  file_name      text,
  total_rows     int not null default 0,
  processed_rows int not null default 0,
  created_count  int not null default 0,
  updated_count  int not null default 0,
  skipped_count  int not null default 0,
  status         text not null default 'pending',      -- pending|running|done|failed
  options        jsonb not null default '{}'::jsonb,
  summary        jsonb,
  created_at     timestamptz not null default now(),
  finished_at    timestamptz
);
grant select, insert on public.import_jobs to authenticated;
grant all            on public.import_jobs to service_role;
alter table public.import_jobs enable row level security;

create table public.import_row_errors (
  id            uuid primary key default gen_random_uuid(),
  import_job_id uuid not null references public.import_jobs(id) on delete cascade,
  row_index     int not null,
  level         text not null,                         -- error | warning
  code          text not null,
  field         text,
  message       text not null,
  raw           jsonb
);
grant select on public.import_row_errors to authenticated;
grant all    on public.import_row_errors to service_role;
alter table public.import_row_errors enable row level security;
create index on public.import_row_errors (import_job_id);

create table public.audit_log (
  id             uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  actor_id       uuid references public.profiles(id) on delete set null,
  actor_label    text,
  action         public.audit_action not null,
  entity         text not null,
  entity_id      uuid,
  detail         text,
  meta           jsonb,
  created_at     timestamptz not null default now()
);
grant select on public.audit_log to authenticated;
grant all    on public.audit_log to service_role;
alter table public.audit_log enable row level security;
create index on public.audit_log (institution_id, created_at desc);

-- ---------------------------------------------------------------------
-- 9. RLS policies (starter set — extend per access-control.md)
-- ---------------------------------------------------------------------

-- Everyone reads only their own tenant. Apply this shape to every
-- institution-scoped table listed above.
create policy "tenant read" on public.departments for select to authenticated
  using (institution_id = public.current_institution());

create policy "ops writes" on public.departments for all to authenticated
  using  (institution_id = public.current_institution() and public.has_role(auth.uid(),'ops_admin'))
  with check (institution_id = public.current_institution() and public.has_role(auth.uid(),'ops_admin'));

-- Profiles: read own tenant, update only own row.
create policy "profiles read tenant" on public.profiles for select to authenticated
  using (institution_id = public.current_institution());
create policy "profiles update self" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Roles: readable, never self-writable.
create policy "roles read own tenant" on public.user_roles for select to authenticated
  using (institution_id = public.current_institution());

-- Students see only their own record; staff see their tenant.
create policy "student self or staff" on public.students for select to authenticated
  using (
    institution_id = public.current_institution()
    and (
      user_id = auth.uid()
      or public.has_role(auth.uid(),'faculty')
      or public.has_role(auth.uid(),'hod')
      or public.has_role(auth.uid(),'dean')
      or public.has_role(auth.uid(),'ops_admin')
    )
  );

-- Activity tables: a student may read and write only their own rows.
create policy "own attempts" on public.attempts for all to authenticated
  using (student_id in (select id from public.students where user_id = auth.uid()))
  with check (student_id in (select id from public.students where user_id = auth.uid()));

create policy "staff read attempts" on public.attempts for select to authenticated
  using (
    institution_id = public.current_institution()
    and (public.has_role(auth.uid(),'faculty') or public.has_role(auth.uid(),'hod')
         or public.has_role(auth.uid(),'dean') or public.has_role(auth.uid(),'ops_admin'))
  );

create policy "own tutor conversations" on public.tutor_conversations for all to authenticated
  using (student_id in (select id from public.students where user_id = auth.uid()))
  with check (student_id in (select id from public.students where user_id = auth.uid()));

-- Published content is readable by any signed-in member of the tenant.
create policy "read published topics" on public.topics for select to authenticated
  using (institution_id = public.current_institution());

-- Question bank: staff only. Students receive questions through an RPC that
-- strips correct_indexes / answer_text, never by selecting this table.
create policy "staff read questions" on public.questions for select to authenticated
  using (
    institution_id = public.current_institution()
    and (public.has_role(auth.uid(),'faculty') or public.has_role(auth.uid(),'hod')
         or public.has_role(auth.uid(),'dean') or public.has_role(auth.uid(),'ops_admin'))
  );

-- ---------------------------------------------------------------------
-- 10. updated_at trigger
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- Attach to every table with updated_at, e.g.:
-- create trigger touch before update on public.subjects
--   for each row execute function public.touch_updated_at();
