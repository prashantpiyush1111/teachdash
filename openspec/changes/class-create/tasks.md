# Tasks

## 1. Failing tests

- [x] 1.1 Write one backend test per scenario of `schedule` R1 (R1-S1 to R1-S10) in `ClassCreateApiTest`, R2 (R2-S1 to R2-S7) in `TeacherClassListApiTest` and R3 (R3-S1 to R3-S5) in `StudentClassListApiTest`, all in `com.teachdash.schedule.api`, JUnit 5 with Testcontainers and RestAssured, `@DisplayName` starting with the scenario ID, `// given`, `// when`, `// then`; set classes up by SQL, never through the create endpoint except where the scenario WHEN is that endpoint (R1-S3 also reads through the list); parallel calls with `com.teachdash.support.Parallel`; stubs only for the new controllers, marked `STUB` and answering 501 (record stubs not needed: the tests speak JSON and compile without them). Done when the tests compile.
- [x] 1.2 Add `V42__classes.sql` (design decision 2) as the pass-1 schema migration; run the new test classes and `scripts/check-scenario-coverage.sh`, confirm each test fails at its THEN step, not in setup (report any that passes, such as a 401 or 403 given by the security chain alone), and list the stubs and the migration in `.agents/reports/class-create/stubs.md`.

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Backend

- [x] 3.1 `CreateClassRequest`, the strict instant parser and its constraint, `ScheduledClassRepository`, `ScheduleService` and the create endpoint (design decisions 3 to 6). Done when the R1 scenarios pass, R1-S3 after 3.2.
- [x] 3.2 The teacher list with the range rules and the student list (design decisions 7 and 8). Done when the R1, R2 and R3 scenarios pass.
- [x] 3.3 Run `./gradlew spotlessApply`, the full backend suite and `scripts/check-scenario-coverage.sh`: all green, approved tests unchanged, no URL or comment in any log call. Recheck that V42 is still free on `origin/main`.
- [x] 3.4 Write one test each for `schedule` R2-S8 and R3-S6 in `ClassListQueryApiTest`, sending the query strings without re-encoding and checking the captured logs; in the same class one test (no scenario ID) that an endpoint outside `schedule`, the teacher's student list, answers an undecodable query with 400 `MALFORMED_REQUEST`, no `errors`, nothing echoed or logged, since the error handler is shared; confirm each fails at its THEN step. Existing tests unchanged. Then request the tests gate again.
- [x] 3.5 Engineer approves these test changes in the PR. HARD STOP
- [x] 3.6 Fix the two review findings (design decision 7): the controllers read `getParameterValues`, and `ApiExceptionHandler` maps `InvalidParameterException`. Done when the full backend suite and `scripts/check-scenario-coverage.sh` are green.
- [x] 3.7 Add two deterministic race tests for `schedule` R1-S9 and R1-S10 to `ClassCreateApiTest` (code review finding F1): the test holds the teacher row with `HeldLock` (R1-S9 `for update`, the lock a removal takes; R1-S10 `for no key update`, the lock a deactivation's plain update takes), removes the enrolment (for R1-S10 also sets the teacher inactive), waits until the create is blocked, commits, and expects 404 or 401 and no class. Existing tests and production code unchanged. Proven by a mutation run, not a red run: with the locking teacher read in `ScheduleService` replaced by a read without a lock, both tests fail at their THEN (500 instead of 404 and 401); with the read weakened to `for key share`, the R1-S10 test fails at its THEN (500 instead of 401) and the R1-S9 test passes; both mutations were then removed.
- [ ] 3.8 Engineer approves these test changes in the PR

## 4. Review

- [ ] 4.1 Slice review and whole-PR review as `openspec/workflow.md` says; fix findings; final run of the full suite

## Workflow follow-up

- Code review gate.
- Archive in the same PR (a new `openspec/specs/schedule/spec.md` from the delta, with a Purpose line).
- Open the follow-up frontend issue for the removal and deactivation texts.
- Mark the PR ready for the final code owner review.
