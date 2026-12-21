# Tasks

## 1. Failing tests

- [ ] 1.1 Add the stub: `MailOrigin`, `Throttle.teacherMax` (default 3) and `MailService.enqueue(..., origin)` that still ignores the origin, so the tests fail at their THEN step and not on compilation; verify by compiling and running one test
- [ ] 1.2 Write tests for mail R3-S9 to R3-S12 (the clock fixed and moved as in R3-S4 and R3-S5), with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`
- [ ] 1.3 Write the test for R3-S13 through the existing teacher reset-link endpoint in `smtp` mode
- [ ] 1.4 Update the fixtures that fill an address (`useUpTheThrottle` and similar, student-enrolment R1-S24, R12-S13, R16, accounts R23) to use admin-origin mails and, where one teacher mails one address more than 3 times an hour, other addresses; scenario texts stay (design D-4)
- [ ] 1.5 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step, every other test passes, and report any new test that passes anyway

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 `MailThrottle`: window with total and teacher counters in the one synchronized check (design D-1); verify R3-S4, S5 and S9 to S12 pass
- [ ] 3.2 `MailProperties.Throttle.teacherMax`, `MailService.enqueue` with the origin, `PasswordLinkService` deriving it from the issuer's role (design D-2, D-3); verify R3-S13 and the student-enrolment and accounts scenarios in design D-4 pass
- [ ] 3.3 Docs: no file mentions the throttle (checked); if one does by then, update it with the new property
- [ ] 3.4 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the review runs, then the engineer approves the code in the PR.
- Archive in the same PR after code approval, after confirming every scenario ID has a matching test.
- Mark the PR ready for the final code owner review.
