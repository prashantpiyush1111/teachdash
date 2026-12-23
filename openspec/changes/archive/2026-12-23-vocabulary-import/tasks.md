# Tasks

## 1. Failing tests

- [x] 1.1 Add stubs so the tests fail at their THEN step: the two `POST .../vocabulary/import` endpoints in `StudentVocabularyController` and `TeacherVocabularyController` that return 501 marked `STUB`, without reading the body; verify by compiling and calling one of them
- [x] 1.2 Write tests for vocabulary R10-S1 to R10-S12, one per scenario with the ID in `@DisplayName` and `// given`, `// when`, `// then`; data and sessions are created directly (the `ApiTest` helpers), except the R1 add of R10-S6, an existing endpoint; R10-S9 and R10-S10 set the cap to 3 with `@TestPropertySource`; R10-S10 uses `Parallel`; R10-S12 captures the log as item-wordlist R3-S11 does
- [x] 1.3 Write tests for vocabulary R11-S1 to R11-S6 the same way; entries with another `teacher_id` are inserted directly; R11-S4 sets the cap to 3; R11-S6 uses `Parallel`
- [x] 1.4 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step (not in setup), every other test passes and the coverage script passes; report any new test that passes anyway

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Shared code, no behaviour change (backend)

- [x] 3.1 Move the access checks and locks of `VocabularyService.create` and `createByTeacher` into the shared component (design D-5); verify the existing tests of vocabulary R1, R3, R5 and `TeacherCreateServiceTest` pass unchanged
- [x] 3.2 Move the batch step of `WordlistAddService` into the shared component, with `addedBy`, lesson and item as parameters of `insertAll` and skipped positions in the result (design D-6); verify every item-wordlist test passes unchanged

## 4. Import (backend)

- [x] 4.1 Add the White_Space and line class and the two constraints in `common/validation` with their codes in `FieldErrorCodes` (design D-3), and the line parser (design D-4); verify by compiling; the API scenarios are verified at 4.3
- [x] 4.2 Add the import service: access checks, pair, parsed lines, shared batch, cap, foreign key mapping, result in line order, the log line (design D-5 to D-8); verify by compiling; the API scenarios are verified at 4.3. The foreign key mapping (D-7) and the `on conflict` skip (D12) guard races the API cannot force; they are checked in code review
- [x] 4.3 Replace the stubs with the two endpoints and the request and response records with safe `toString` (design D-2); verify every scenario R10-S1 to R10-S12 and R11-S1 to R11-S6 passes
- [x] 4.4 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the review runs, then the code is approved in the PR.
- Archive in the same PR after code approval, after confirming every scenario ID has a matching test.
- Mark the PR ready for the final code owner review.
