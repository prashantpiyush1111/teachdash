# Tasks

## 1. Failing tests

- [ ] 1.1 Add the nullable `hasPassword` to `UserSummary` and `UserSummaryResponse` (design D-1) and keep the mappers as they are, so the new tests fail at their THEN step and not on a missing field; verify by compiling and running one test
- [ ] 1.2 Write tests for student-enrolment R2-S14 to R2-S19, R2-S21 and R2-S22 in `StudentListTest` and `StudentLanguageTest` (list, details, `PATCH`; R2-S22 through the join link), with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; the password is set through `POST /api/password-links`, R2-S18 sets `active` by `update users set active = false` through `jdbc` (as the existing tests do); R2-S16 makes the passwordless student without a teacher by registering it with another teacher and removing it (R4)
- [ ] 1.3 Write the test for R2-S20 in `AdminEnrolmentTest` and `AdminStudentLookupTest` (the three admin endpoints have no `hasPassword`)
- [ ] 1.4 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step (not in setup), every other test passes, and the coverage script passes. Report any new test that passes anyway

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 Persistence: the second row mapper in `TeacherStudentRepository` for `findStudentsPage` and `findStudent`, selecting `u.password_hash is not null as has_password` (design D-2); verify R2-S14 to R2-S19, R2-S21 and R2-S22 for the list and the details pass
- [ ] 3.2 Domain: `StudentLanguageService.change` passes the flag into its answer (design D-3); verify the `PATCH` parts of R2-S14, R2-S15, R2-S19 and R2-S21 pass
- [ ] 3.3 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green, the approved tests are unchanged, R2-S20 and R2-S1 to R2-S13 still pass, and nothing logs the flag or the hash

## Workflow follow-up

- Code review gate: the review runs, then the engineer approves the code in the PR.
- Archive in the same PR after code approval, after confirming every scenario ID has a matching test.
- Mark the PR ready for the final code owner review.
