# Tasks

## 1. Failing tests

- [x] 1.1 Add stubs returning 501, marked `STUB`, for `POST /api/admin/teachers/{id}/email` and `POST /api/teacher/students/{id}/email` with their request records (design D1), so the tests fail at their THEN step and not on a 404
- [x] 1.2 Write tests for accounts R22-S1 to R22-S13 in new classes next to `AdminMailedLinksTest` (extending `SmtpModeTest`; R22-S10 as `AdminMailedLinksUndeliverableTest`; R22-S3 in `response` mode as `ResponseModeLinksTest`; R22-S12 as the 403/401/CSRF tests of `AccessControlTest`), with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; create accounts, links and sessions directly in GIVEN (the `ApiTest` helpers); R22-S1 reads the application log as the other no-address-in-log tests do
- [x] 1.3 Write tests for accounts R23-S1 to R23-S15 in new classes next to `TeacherResetLinkSmtpModeTest` and `TeacherResetLinkTest` (R23-S2 as `StudentLanguageTest` does, R23-S3 in `response` mode, R23-S13 and R23-S14 with a teacher budget of 2 set by `@TestPropertySource` as the student-enrolment R16 tests do); R23-S5 creates the inactive student by fixture
- [x] 1.4 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step (not in setup), every other test passes, and the coverage script passes. Report any new test that passes anyway

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [x] 3.1 Add the repository query that updates a user's email, and `AccountEmailService` with the checks, the voids, the link and the mail in one transaction (design D2); verify R22-S1 to R22-S11 and R22-S13 pass
- [x] 3.2 Implement the admin endpoint in `AdminController` (remove the stub marker): teacher-only lookup, delivery mode answer (design D3); verify R22-S12 passes
- [x] 3.3 Implement the teacher endpoint in the enrolment controller (remove the stub marker): assignment check, the 409 checks, the teacher budget in `smtp` mode, then the service (design D2); verify R23-S1 to R23-S15 pass
- [x] 3.4 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## 4. Final review fixes (2026-12-21)

- [x] 4.1 Spec edits: R22-S14, R23-S11 extended, R23-S16 to R23-S18, R23 text, student-enrolment R16 delta, proposal and design (proposal items 3-5, D15)
- [x] 4.2 Write tests for R22-S14, R23-S11 (extended), R23-S16, R23-S17 and R23-S18, and a unit test of `AccountEmailService` for the duplicate-key race (`DuplicateKeyException` gives 409 `EMAIL_TAKEN`); verify the new ones fail or pass as expected before 4.3
- [x] 4.3 Move the teacher budget check before the `EMAIL_TAKEN` check in the teacher path (design D2, proposal D15); verify R23-S13, R23-S14, R23-S17 and R23-S18 pass
- [x] 4.4 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite and the coverage script are green

## 5. Final review fixes, round 2 (2026-12-21)

- [x] 5.1 Spec edits: R22 and R23 text, R22-S15, R23-S19, proposal D16, design (D2, Context, Risks)
- [x] 5.2 Write failing tests for R22-S15, R22-S16, R23-S19 and R23-S20, and a repository test of the delete (queued deleted, running deleted, other address kept, done job untouched)
- [ ] 5.3 Cancel the pending mails to the old address in `store()`, `MANDATORY` transaction, one INFO log line (design D2, D16, D17)
- [ ] 5.4 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify both are green

## Workflow follow-up

- Code review gate: the review runs, then the engineer approves the code in the PR.
- Archive in the same PR after code approval, after confirming every scenario ID has a matching test.
- Mark the PR ready for the final code owner review.
