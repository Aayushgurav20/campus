Phase 2 seed/fixture notes (non-doc, operational):

- 0001_catalog_seed.sql: idempotent seed for programs and academic terms (BSc CS/BSc IT, Sem 1-6).
- Syllabus/subject/topic seeds are intentionally not fabricated here because syllabus is the canonical master and must come from official/curated sources. Add reviewed seed files (e.g. 0002_syllabus_<program>_sem<N>.sql) once source and granularity are confirmed.
- Apply seeds only after migrations in a configured Supabase/Postgres environment.
- src/data/fixtures/*.js provides schema-aligned sample records for local logic/tests without requiring a live database.
- Discovery/analysis outputs, user plans/tasks/progress, and personal notes are runtime/session data and must not be committed as static seeds except anonymized fixtures for tests.
