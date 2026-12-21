# Tasks

## 1. Failing tests

- [x] 1.1 Add stubs so the tests fail at their THEN step and not on a 404 or a missing class: `TeacherVocabularyController` with the five endpoints under `/api/teacher/students/{studentId}/vocabulary` that return 501 marked `STUB`, and the empty request records (the response is the existing `VocabularyEntryResponse`); verify by compiling and running one test
- [x] 1.2 Write tests for vocabulary R4-S1 to R4-S6 with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; create teachers, students, courses, assignments, entries and sessions directly in GIVEN (the `ApiTest` helpers); entries with another `teacher_id` are inserted directly; R4-S5 uses the existing remove-student endpoint
- [x] 1.3 Write tests for vocabulary R5-S1 to R5-S14 the same way; R5-S7 and R5-S14 use `Parallel`; R5-S13 uses a deactivated student created directly; R5-S6 and R5-S7 set `teachdash.vocabulary.max-per-student` with `@TestPropertySource`; R5-S12 uses the student endpoints
- [x] 1.4 Write tests for vocabulary R9-S1 to R9-S3 the same way
- [x] 1.5 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step (not in setup), every other test passes, and the coverage script passes. Report any new test that passes anyway

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 Persistence: teacher-scoped variants in `VocabularyRepository` (list with the `teacher_id` filter, find, update and delete by `id`, `student_id` and `teacher_id`, the create with `added_by`) and the courses query with the `und-x-icu` order (design D-3, D-5); verify by compiling and the repository tests that exist; the API scenarios are verified at 3.3
- [ ] 3.2 Domain: teacher-scoped methods in `VocabularyService`, the shared create path with the lock order teacher then student, the re-check of the student link, `active` and the assignment under the locks and no `findActiveByIdForUpdate` (design D-4), edit and delete (design D-3); verify by compiling; the API scenarios are verified at 3.3
- [ ] 3.3 API: `TeacherVocabularyController` (remove the stub marker) with `no-store`, the student check through `EnrolmentQueryService.studentOfTeacher` before validation, the paging validation of R2 and the request records hiding texts in `toString` (design D-2); verify that every scenario of R4, R5 and R9 passes (R4-S1 to R4-S6, R5-S1 to R5-S14, R9-S1 to R9-S3)
- [ ] 3.4 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green, the approved tests are unchanged, and no log, span or metric in the new code carries entry texts

## Workflow follow-up

- Code review gate: the review runs, then the engineer approves the code in the PR.
- Archive in the same PR after code approval, after confirming every scenario ID has a matching test.
- [ ] Archive sync: edit the Purpose of `openspec/specs/vocabulary/spec.md` so the teacher of the student also lists, searches, edits and deletes (design D-7), correct the R1-S8 sentence "no endpoint on main changes a student's native language" (D13, design D-7), and run `openspec validate --strict`.
- Mark the PR ready for the final code owner review.
