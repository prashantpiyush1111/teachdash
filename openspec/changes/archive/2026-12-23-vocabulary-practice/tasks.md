# Tasks

Scenario IDs below are of `specs/vocabulary/spec.md`. Spec first: a behaviour that differs from a scenario changes the spec before the code.

## 1. Failing tests

- [x] 1.1 Add the migration `V38__vocabulary_practice.sql` (design D-1); verify the existing test suite still starts and passes
- [x] 1.2 Add `GET /api/student/vocabulary/practice` and `POST /api/student/vocabulary/{id}/practice` as stubs that return 501, marked `STUB`, without reading parameters or body; verify by compiling and calling one of them
- [x] 1.3 Write tests for vocabulary R6-S1 to R6-S10, one per scenario with the ID in `@DisplayName` and `// given`, `// when`, `// then`; data, sessions and states are created directly
- [x] 1.4 Write tests for vocabulary R7-S1 to R7-S11 and R8-S1 to R8-S4 the same way; states and time ties are inserted rows, except where a scenario says "by answers" (design D-7)
- [x] 1.5 Update the two test methods of R2-S1 and R4-S1 with `LIST_ITEM_PROPERTIES` and `practice` null (design D-7); R5-S1's test stays
- [x] 1.6 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new and changed test fails at its THEN step (not in setup), every other test passes and the coverage script passes; report any new test that passes anyway

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Answer check (backend)

- [x] 3.1 Add the practice repository (entry lock, pair translations, upsert), the service and the result endpoint in place of its stub, with the request and response records (design D-2, D-3); verify R6-S1 to R6-S9 pass

## 4. Batch (backend)

- [x] 4.1 Add the ordered read, the pair choice and the distractor class (design D-4, D-5); verify by compiling
- [x] 4.2 Replace the batch stub with the endpoint, its parameter checks and records (design D-2); verify R7-S1 to R7-S11 and R6-S10 pass

## 5. Lists (backend)

- [x] 5.1 Add the left join to `findPage`, the list-item type and the list-only response record for both lists (design D-6); verify R8-S1 to R8-S4, R2-S1 and R4-S1 pass and the other list tests are unchanged
- [x] 5.2 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged except for D18 (proposal.md)
- [x] 5.3 Before the merge, check that V38 is still free on `main`; if it is taken, renumber the migration and run the backend tests and CI again

## Workflow follow-up

- Code review gate: the review runs, then the code is approved in the PR.
- Archive in the same PR after code approval, after confirming every scenario ID has a matching test.
- Mark the PR ready for the final code owner review.
