# Tasks

## 1. Failing tests

- [x] 1.1 Add stubs returning 501, marked `STUB`, for `POST /api/admin/teachers/{id}/email` and `POST /api/teacher/students/{id}/email` with their request records (design D1), so the tests fail at their THEN step and not on a 404
- [x] 1.2 Write tests for accounts R22-S1 to R22-S13 in new classes next to `AdminMailedLinksTest` (extending `SmtpModeTest`; R22-S10 as `AdminMailedLinksUndeliverableTest`; R22-S3 in `response` mode as `ResponseModeLinksTest`; R22-S12 as the 403/401/CSRF tests of `AccessControlTest`), with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; create accounts, links and sessions directly in GIVEN (the `ApiTest` helpers); R22-S1 reads the application log as the other no-address-in-log tests do
- [x] 1.3 Write tests for accounts R23-S1 to R23-S15 in new classes next to `TeacherResetLinkSmtpModeTest` and `TeacherResetLinkTest` (R23-S2 as `StudentLanguageTest` does, R23-S3 in `response` mode, R23-S13 and R23-S14 with a teacher budget of 2 set by `@TestPropertySource` as the student-enrolment R16 tests do); R23-S5 creates the inactive student by fixture
- [x] 1.4 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step (not in setup), every other test passes, and the coverage script passes. Report any new test that passes anyway

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 Add the repository query that updates a user's email, and `AccountEmailService` with the checks, the voids, the link and the mail in one transaction (design D2); verify R22-S1 to R22-S11 and R22-S13 pass
- [ ] 3.2 Implement the admin endpoint in `AdminController` (remove the stub marker): teacher-only lookup, delivery mode answer (design D3); verify R22-S12 passes
- [ ] 3.3 Implement the teacher endpoint in the enrolment controller (remove the stub marker): assignment check, the 409 checks, the teacher budget in `smtp` mode, then the service (design D2); verify R23-S1 to R23-S15 pass
- [ ] 3.4 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the review runs, then the engineer approves the code in the PR.
- Archive in the same PR after code approval, after confirming every scenario ID has a matching test.
- Mark the PR ready for the final code owner review.
