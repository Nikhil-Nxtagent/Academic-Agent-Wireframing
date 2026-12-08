-- =====================================================================
-- Demo seed (DRAFT — not applied). Mirrors the partner institution the
-- frontend demo store ships with, so a fresh backend boots with data the
-- team already recognises. Run after schema.sql.
-- Idempotent: safe to re-run.
-- =====================================================================

-- 1. Institution -------------------------------------------------------
insert into public.institutions (name, short_name, slug, logo_text, brand_accent,
                                 contact_email, website, grading_scheme, pass_mark,
                                 rag_red, rag_green, weak_topic_threshold, is_demo)
values ('Demo Partner University','Demo Partner','demo-partner','DPU','#6d28d9',
        'ops@demo.edu','https://demo.edu','percentage',40,45,75,45,true)
on conflict (slug) do nothing;

-- Reusable handle for the rest of the script.
create temporary view inst as
  select id from public.institutions where slug = 'demo-partner';

-- 2. Structure ---------------------------------------------------------
insert into public.schools (institution_id, name, name_key)
select (select id from inst), v.name, lower(trim(v.name))
from (values ('School of Engineering'), ('School of Sciences')) as v(name)
on conflict (institution_id, name_key) do nothing;

insert into public.departments (institution_id, school_id, name, name_key)
select (select id from inst), s.id, v.name, lower(trim(v.name))
from (values ('Computer Science','School of Engineering'),
             ('Electronics & Communication','School of Engineering'),
             ('Mathematics','School of Sciences')) as v(name, school)
join public.schools s on s.name_key = lower(trim(v.school))
                     and s.institution_id = (select id from inst)
on conflict (institution_id, name_key) do nothing;

insert into public.programs (institution_id, department_id, name, code, degree_type,
                             duration_years, total_credits)
select (select id from inst), d.id, 'B.Tech Computer Science', 'BTCSE', 'UG', 4, 160
from public.departments d
where d.institution_id = (select id from inst) and d.name_key = 'computer science'
on conflict (institution_id, code) do nothing;

insert into public.semesters (institution_id, code, label, start_date, end_date, is_current)
values ((select id from inst),'2025-ODD','Semester 3 (2025-26)','2025-07-01','2025-12-15',true)
on conflict (institution_id, code) do nothing;

insert into public.batches (institution_id, department_id, program_id, name, name_key, intake_year)
select (select id from inst), d.id, p.id, v.name, lower(trim(v.name)), 2025
from (values ('CSE-A — 2025 intake'), ('CSE-B — 2025 intake')) as v(name)
join public.departments d on d.name_key = 'computer science'
                         and d.institution_id = (select id from inst)
left join public.programs p on p.code = 'BTCSE' and p.institution_id = (select id from inst)
on conflict (institution_id, name_key) do nothing;

-- 3. Subject: Database Management Systems ------------------------------
insert into public.subjects (institution_id, department_id, code, name, semester_no,
                             credits, type, description, outcomes, bloom_targets, academic_key)
select (select id from inst), d.id, 'CS201', 'Database Management Systems', 3, 4, 'core',
       'Foundations of data storage, relational modelling and SQL.',
       array['Explain why databases replace file systems',
             'Model data with the relational model',
             'Write correct SQL queries'],
       '{"remember":80,"understand":75,"apply":70,"analyze":60,"evaluate":55}'::jsonb,
       'dbms'
from public.departments d
where d.institution_id = (select id from inst) and d.name_key = 'computer science'
on conflict (institution_id, code) do nothing;

insert into public.chapters (institution_id, subject_id, name, sort_order)
select (select id from inst), s.id, v.name, v.ord
from (values ('DBMS Foundations',1), ('Relational Model',2), ('SQL Basics',3)) as v(name, ord)
join public.subjects s on s.code = 'CS201' and s.institution_id = (select id from inst);

insert into public.topics (institution_id, chapter_id, name, sort_order, difficulty,
                           bloom_level, estimated_minutes, published, assessed)
select (select id from inst), c.id, v.name, v.ord, v.diff::public.difficulty,
       v.bloom::public.bloom_level, v.mins, true, v.assessed
from (values
  ('DBMS Foundations','Data vs Information',            1,'easy',  'understand',15,true),
  ('DBMS Foundations','DBMS vs File Systems',           2,'easy',  'understand',20,true),
  ('DBMS Foundations','Three-Schema Architecture',      3,'medium','analyze',   25,true),
  ('SQL Basics',      'SELECT, WHERE and ORDER BY',     1,'easy',  'apply',     20,true)
) as v(chapter, name, ord, diff, bloom, mins, assessed)
join public.chapters c on c.name = v.chapter
join public.subjects s on s.id = c.subject_id and s.code = 'CS201'
                      and s.institution_id = (select id from inst);

-- 4. Staff -------------------------------------------------------------
-- profiles.id references auth.users, so real staff are created through the
-- auth API first. Placeholder shown for reference:
--
--   insert into public.profiles (id, institution_id, full_name, email, employee_id)
--   values ('<auth-user-uuid>', (select id from inst),
--           'Dr. Asha Rao', 'asha@demo.edu', 'EMP1001');
--   insert into public.user_roles (user_id, institution_id, role)
--   values ('<auth-user-uuid>', (select id from inst), 'faculty');
--   update public.departments set hod_id = '<auth-user-uuid>'
--   where institution_id = (select id from inst) and name_key = 'computer science';

-- 5. Students ----------------------------------------------------------
insert into public.students (institution_id, full_name, email, email_key, roll_no, roll_key,
                             department_id, batch_id)
select (select id from inst), v.name, v.email, lower(trim(v.email)),
       v.roll, lower(trim(v.roll)), d.id, b.id
from (values
  ('Ravi Kumar',    'ravi.kumar@demo.edu',    'CSE2025001','CSE-A — 2025 intake'),
  ('Ananya Sharma', 'ananya.sharma@demo.edu', 'CSE2025002','CSE-A — 2025 intake'),
  ('Vatsav Pothuri','vatsav.pothuri@demo.edu','CSE2025003','CSE-B — 2025 intake')
) as v(name, email, roll, batch)
join public.departments d on d.name_key = 'computer science'
                         and d.institution_id = (select id from inst)
join public.batches b on b.name_key = lower(trim(v.batch))
                     and b.institution_id = (select id from inst)
on conflict (institution_id, email_key) do nothing;

insert into public.batch_subjects (institution_id, batch_id, subject_id)
select (select id from inst), b.id, s.id
from public.batches b
join public.subjects s on s.code = 'CS201' and s.institution_id = (select id from inst)
where b.institution_id = (select id from inst)
on conflict (batch_id, subject_id) do nothing;

insert into public.student_subjects (institution_id, student_id, subject_id, source)
select (select id from inst), st.id, bs.subject_id, 'batch'
from public.students st
join public.batch_subjects bs on bs.batch_id = st.batch_id
where st.institution_id = (select id from inst)
on conflict (student_id, subject_id) do nothing;

-- 6. Content -----------------------------------------------------------
insert into public.questions (institution_id, subject_id, topic_id, type, stem, options,
                              correct_indexes, explanation, bloom_level, difficulty, marks,
                              tags, published)
select (select id from inst), s.id, t.id, 'mcq',
       'Which of these is information rather than raw data?',
       '["42","The average marks of CSE-A is 42","CSE2025001","2025-07-01"]'::jsonb,
       '{1}',
       'Information is data placed in a context that answers a question.',
       'understand','easy',1, array['foundations'], true
from public.subjects s
join public.chapters c on c.subject_id = s.id and c.name = 'DBMS Foundations'
join public.topics   t on t.chapter_id = c.id and t.name = 'Data vs Information'
where s.code = 'CS201' and s.institution_id = (select id from inst);

insert into public.flashcards (institution_id, subject_id, topic_id, question, options,
                               correct_index, explanation, published)
select (select id from inst), s.id, t.id,
       'A file system stores data; what does a DBMS add on top?',
       '["Nothing, they are the same","Controlled access, integrity and querying","Only faster disks","Only a GUI"]'::jsonb,
       1,
       'A DBMS adds a query engine, integrity rules, concurrency control and access control.',
       true
from public.subjects s
join public.chapters c on c.subject_id = s.id and c.name = 'DBMS Foundations'
join public.topics   t on t.chapter_id = c.id and t.name = 'DBMS vs File Systems'
where s.code = 'CS201' and s.institution_id = (select id from inst);

insert into public.materials (institution_id, subject_id, chapter_id, topic_id, title, kind, url, published)
select (select id from inst), s.id, c.id, t.id,
       'Chapter notes — Data vs Information', 'pdf',
       '/materials/data-vs-information.pdf', true
from public.subjects s
join public.chapters c on c.subject_id = s.id and c.name = 'DBMS Foundations'
join public.topics   t on t.chapter_id = c.id and t.name = 'Data vs Information'
where s.code = 'CS201' and s.institution_id = (select id from inst);

-- Bind the built-in interactive lesson to its topic.
insert into public.lessons (institution_id, subject_id, topic_id, lesson_key, published)
select (select id from inst), s.id, t.id, 'dbms-data-vs-information', true
from public.subjects s
join public.chapters c on c.subject_id = s.id and c.name = 'DBMS Foundations'
join public.topics   t on t.chapter_id = c.id and t.name = 'Data vs Information'
where s.code = 'CS201' and s.institution_id = (select id from inst)
on conflict (topic_id) do nothing;

-- 7. Assessment + batch-wise windows ------------------------------------
insert into public.assessments (institution_id, subject_id, semester_id, title, chapter_ids,
                                mode, question_count, duration_minutes, total_marks,
                                pass_mark, attempts_allowed, published)
select (select id from inst), s.id, sem.id, 'DBMS Midterm',
       array(select c.id from public.chapters c where c.subject_id = s.id),
       'auto', 25, 60, 25, 10, 1, true
from public.subjects s
join public.semesters sem on sem.code = '2025-ODD' and sem.institution_id = (select id from inst)
where s.code = 'CS201' and s.institution_id = (select id from inst);

insert into public.assessment_schedules (institution_id, assessment_id, batch_id,
                                         opens_at, closes_at, status)
select (select id from inst), a.id, b.id,
       timestamptz '2025-10-10 09:00+05:30', timestamptz '2025-10-10 11:00+05:30', 'scheduled'
from public.assessments a
join public.batches b on b.institution_id = (select id from inst)
where a.title = 'DBMS Midterm' and a.institution_id = (select id from inst)
on conflict (assessment_id, batch_id) do nothing;

-- 8. AI Tutor default ---------------------------------------------------
insert into public.tutor_configs (institution_id, scope, config)
select (select id from inst), 'institution',
       '{"enabled":true,"displayName":"Academic Tutor","tone":"friendly",
         "verbosity":"balanced","answerPolicy":"hints-first","hintsBeforeAnswer":2,
         "strictSyllabus":true,"defaultMode":"learn"}'::jsonb
on conflict do nothing;

drop view inst;
