# Tasks

## 1. Failing tests

- [x] 1.1 Add the stub: `MailOrigin`, `Throttle.teacherMax` (default 3) and `MailService.enqueue(..., origin)` that still ignores the origin, so the tests fail at their THEN step and not on compilation; verify by compiling and running one test
- [x] 1.2 Write tests for mail R3-S9 to R3-S12 (the clock fixed and moved as in R3-S4 and R3-S5), with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`
- [x] 1.3 Write the tests for R3-S13 (teacher reset-link endpoint, then admin reset-link endpoint, `smtp` mode), R3-S14 (teacher register endpoint, then admin create teacher) and R3-S15 (teacher assigns an existing student, the `issueMailedLink` path)
- [x] 1.4 Update the fixtures that fill an address (the shared `SmtpModeTest.useUpTheThrottle` and its users: student-enrolment R1-S24, R12-S13, accounts R16-S9 to S11, the admin correction R22 scenarios, R23-S9, and R16 of student-enrolment; R18-S21 is unchanged, design D-4) to use admin-origin mails and, where one teacher mails one address more than 3 times an hour, other addresses; scenario texts stay (design D-4)
- [x] 1.5 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step, every other test passes, and report any new test that passes anyway

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [x] 3.1 `MailThrottle`: window with total and teacher counters in the one synchronized check (design D-1); verify R3-S4, S5 and S9 to S12 pass
- [x] 3.2 `MailProperties.Throttle.teacherMax`, `MailService.enqueue` with the origin, `PasswordLinkService` deriving it from the issuer's role in `originOf` for `issueMailedLink` and for `queueLinkMail` (new issuer id parameter), and the callers of `queueLinkMail` (`TeacherAdminService.createTeacherMailed`, `StudentRegistrationService.registerNew`) passing the issuer id; the other callers (`TeacherAdminService`, `AccountEmailService`, `StudentRegistrationService` assign, `StudentResetLinkService`) already pass it and `PasswordResetService` stays unthrottled (design D-2, D-3); verify R3-S13 to R3-S15 and the student-enrolment and accounts scenarios in design D-4 pass
- [x] 3.3 Docs: no file mentions the throttle (checked); if one does by then, update it with the new property
- [x] 3.4 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the review runs, then the engineer approves the code in the PR.
- Archive in the same PR after code approval, after confirming every scenario ID has a matching test.
- Mark the PR ready for the final code owner review.
