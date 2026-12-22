# Tasks

## 1. Failing tests

- [x] 1.1 Add a stub returning 501, marked `STUB`, for `POST /api/teacher/students/bulk` in `TeacherStudentController` (design D5); verify the app compiles and the existing suite passes
- [x] 1.2 Write tests for student-enrolment R17-S1 to R17-S15 in new classes `StudentBulkTest` (the line outcomes), `StudentBulkSmtpModeTest` (smtp mode and mail; R17-S15 switches to response mode half-way), `StudentBulkMailLimitTest` (R16 budget, shared with single add and reset link, and R17-S11 throttle and R17-S12 refused address), `StudentBulkFailureTest` (R17-S13 unexpected failure) and `StudentBulkResponseModeTest` (R17-S10 and R18-S9, response mode, budget 2), because one class has one delivery mode and one budget; R17-S14 expects `ALREADY_ENROLLED` for the same teacher and `EMAIL_TAKEN` or `STUDENT_EXISTS` for the other, with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`. Create accounts, assignments, sessions and used budget directly in GIVEN, never through the stubbed endpoint; the WHEN step only captures the response and asserts nothing, so each test fails at its THEN step
- [x] 1.3 Write tests for student-enrolment R18-S1 to R18-S11 in a new class `StudentBulkRequestTest` (body, line shape and size limits, CSRF, roles, deactivated teacher, teacher scoping), same rules as 1.2. Do not change the approved R16 tests
- [x] 1.4 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step (not in setup), every other test passes, and the coverage script passes. Report any new test that passes against the stub (a 403 or 401 before the controller may do so)

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [x] 3.1 Add the DTO records `BulkRegisterRequest`, `BulkStudentLine`, `BulkRegisterResponse` and `BulkLineResult` with `@NotNull @Size(min=1, max=30)` on `students` and the field rules of R1 and R13 on `timeZone` and `nativeLanguage` (design D2, D5); verify the R18-S2, R18-S3 and R18-S11 tests pass (a `null` element of `students` is not rejected by Jackson: the service or controller checks for it, see 3.2)
- [x] 3.2 Add `StudentBulkService` in `enrolment/domain` with a check for a `null` element of `students` before the loop (whole request 400 `VALIDATION_FAILED`, `INVALID_TYPE` at `students[i]`, nothing created), the per-line loop, `Validator` and the error mapping of design D1 to D3, and replace the stub with the endpoint; verify all R17 and R18 tests pass
- [x] 3.3 Check that no address, link or student id appears in a log line or `toString` of the new records (constitution §5); verify R17-S15 passes
- [x] 3.4 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests, including R16-S1 to R16-S10, are unchanged

## 4. Final review (engineer's decisions, proposal items 15 and 16)

- [x] 4.1 Write the test for student-enrolment R17-S16 (a 4xx line error keeps its code, `errors` and `retryAfterSeconds`, a 5xx one is `INTERNAL_ERROR`) and change `StudentBulkService` to pass through the code, `errors` and `retryAfterSeconds` of every 4xx `ApiException` except 401 (design D3); verify R17-S1 to R17-S15 and R18-S9 still pass
- [x] 4.2 Change the cap to 30 lines (`@Size(min=1, max=30)` on `students`) and the tests of R18-S3 (31 lines) and R18-S4 (30 lines, `created` 30, `index` 0 to 29) to match; verify `./gradlew test` and `scripts/check-scenario-coverage.sh` pass

## Workflow follow-up

- Code review gate: the review runs, then the engineer approves the code in the PR. All review findings are fixed in the same PR.
- Archive in the same PR, after confirming every scenario ID has a matching test. At archive, add a sentence about bulk adding to the Purpose of `openspec/specs/student-enrolment/spec.md`.
- Mark the PR ready for the final review by a code owner other than the engineer.
