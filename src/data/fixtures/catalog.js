// Schema-aligned catalog fixtures for Phase 2 logic/tests (no live DB required).

export const fixturePrograms = Object.freeze([
  Object.freeze({
    id: "11111111-1111-4111-8111-111111111111",
    code: "BSC_CS",
    name: "BSc Computer Science",
    university: "University of Mumbai",
    is_active: true,
  }),
  Object.freeze({
    id: "22222222-2222-4222-8222-222222222222",
    code: "BSC_IT",
    name: "BSc Information Technology",
    university: "University of Mumbai",
    is_active: true,
  }),
]);

export const fixtureAcademicTerms = Object.freeze([
  Object.freeze({
    id: "33333333-3333-4333-8333-333333333331",
    program_id: fixturePrograms[0].id,
    semester_no: 5,
    label: "Semester 5",
    sequence_no: 5,
  }),
  Object.freeze({
    id: "33333333-3333-4333-8333-333333333332",
    program_id: fixturePrograms[1].id,
    semester_no: 5,
    label: "Semester 5",
    sequence_no: 5,
  }),
]);

export const fixtureSubjects = Object.freeze([
  Object.freeze({
    id: "44444444-4444-4444-8444-444444444441",
    program_id: fixturePrograms[0].id,
    academic_term_id: fixtureAcademicTerms[0].id,
    code: "USCS501",
    name: "Artificial Intelligence",
  }),
  Object.freeze({
    id: "44444444-4444-4444-8444-444444444442",
    program_id: fixturePrograms[1].id,
    academic_term_id: fixtureAcademicTerms[1].id,
    code: "USIT501",
    name: "Software Project Management",
  }),
]);
