-- Catalog seed (Phase 2 draft): Mumbai University BSc CS / BSc IT programs and semesters.
-- Safe/idempotent inserts. Subjects/syllabus units/topics to be seeded separately once official data is curated.

insert into programs (code, name, university)
values
  ('BSC_CS', 'BSc Computer Science', 'University of Mumbai'),
  ('BSC_IT', 'BSc Information Technology', 'University of Mumbai')
on conflict (code) do update
set name = excluded.name,
    university = excluded.university;

-- Semesters 1-6 for each program
with prog as (
  select id, code from programs where code in ('BSC_CS', 'BSC_IT')
), sems as (
  select generate_series(1, 6) as semester_no
)
insert into academic_terms (program_id, semester_no, label, sequence_no)
select
  p.id,
  s.semester_no,
  'Semester ' || s.semester_no,
  s.semester_no
from prog p
cross join sems s
on conflict (program_id, semester_no) do update
set label = excluded.label,
    sequence_no = excluded.sequence_no;
