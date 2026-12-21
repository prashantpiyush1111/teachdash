# Tasks

## 1. Failing tests

- [x] 1.1 Add the migration `V34__vocabulary_entries.sql` (design D-1) and a stub controller `StudentVocabularyController` for `POST`, `GET`, `PATCH` and `DELETE` under `/api/student/vocabulary` that returns 501 marked `STUB`, with the request records and the property `teachdash.vocabulary.max-per-student=2000`, so the tests fail at their THEN step and not on a 404 or a missing class; verify by compiling and running one test
- [x] 1.2 Write tests for vocabulary R1-S1 to R1-S12 with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; create students, courses, lessons, items, assignments and sessions directly in GIVEN (the `ApiTest` helpers); R1-S8 changes a student's native language by a direct SQL update (no endpoint on main); R1-S9 and R1-S11 use `Parallel`; R1-S10 and R1-S11 set `teachdash.vocabulary.max-per-student` with `@TestPropertySource`
- [x] 1.3 Write tests for vocabulary R2-S1 to R2-S8 the same way; insert entries directly in GIVEN with chosen `created_at` values for R2-S5
- [x] 1.4 Write tests for vocabulary R3-S1 to R3-S9 the same way; R3-S4 uses `Parallel`; R3-S8 deletes the user rows by direct SQL (no endpoint on main deletes a user); R3-S7 uses the existing unassign endpoint for "remove the student"
- [x] 1.5 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step (not in setup), every other test passes, and the coverage script passes. Report any new test that passes anyway

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [x] 3.1 Persistence: `VocabularyRepository` (`JdbcClient`) with insert, find by id and student `FOR UPDATE`, update, delete, count by student, and the list query with the group order, `q`, filters and total (design D-4); verify R2-S1 to R2-S7 pass
- [x] 3.2 Domain: `VocabularyService` with the create flow and check order (design D-2), the inline `TRANSLATION_NOT_APPLICABLE`, the limit under the user-row lock, the duplicate translation of `DuplicateKeyException`, and edit and delete (design D-3); verify R1-S1 to R1-S11 and R3-S1 to R3-S5 pass
- [x] 3.3 API: the controller (remove the stub marker) with `no-store` on every answer, the request and response records hiding texts in `toString`, the `PATCH` handling of absent, null and blank fields (D9, no absent-versus-null mechanism) and the paging validation (design D-3 to D-5); verify R1-S12, R2-S8, R3-S6 and the lifecycle scenarios R3-S7 to R3-S9 pass
- [ ] 3.4 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green, the approved tests are unchanged, and no log, span or metric in the new code carries entry texts

## Workflow follow-up

- Code review gate: the review runs, then the engineer approves the code in the PR.
- Archive in the same PR after code approval, after confirming every scenario ID has a matching test.
- Mark the PR ready for the final code owner review.
