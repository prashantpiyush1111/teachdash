# Tasks

## 1. Failing tests

- [ ] 1.1 Add stubs so the tests fail at their THEN step and not on a 404 or a missing class: `WordlistItemType`, `WordlistPayload`, `WordlistWord` and `WordlistStudentView` in `com.teachdash.items.domain.wordlist` (the type registered, its `studentView` and validation not implemented, marked `STUB`), the request and response records and a controller for the add route in `com.teachdash.vocabulary.api` that returns 501 marked `STUB`; no migration; verify by compiling and running one test
- [ ] 1.2 Write tests for item-wordlist R1-S1 to R1-S9 with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; create teachers, courses, parts and items directly in GIVEN (the `ApiTest` helpers), except the item under test; R1-S5 uses the existing move, copy and delete endpoints; R1-S6 covers the other teacher's add, edit and read
- [ ] 1.3 Write tests for item-wordlist R2-S1 to R2-S4 the same way; R2-S3 and R2-S4 are unit tests of `WordlistItemType` with payload records built directly
- [ ] 1.4 Write tests for item-wordlist R3-S1 to R3-S13 the same way; insert entries, assignments and lesson access directly in GIVEN; R3-S6 to R3-S8 set `teachdash.vocabulary.max-per-student` with `@TestPropertySource`; R3-S7 uses `Parallel`; R3-S10 deactivates teacher A2 through the admin deactivation endpoint; R3-S11 captures the log output
- [ ] 1.5 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step (not in setup), every other test passes, and the coverage script passes. Report any new test that passes anyway

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 Item type: `WordlistPayload` with `@NotBlank @NativeLanguage` and `@NotEmpty @Size(max = 50) List<@NotNull @Valid WordlistWord>`, the length rules, `WordlistStudentView` as an allowlist, and `WordlistItemType.studentView` with the `IllegalStateException` of corrupt data (design D-1); verify R1-S1 to R1-S9 and R2-S1 to R2-S4 pass
- [ ] 3.2 Add flow: `WordlistAddService` and its repository class (design D-2) in the `vocabulary` package, new files only, no edit of `VocabularyService` or `VocabularyRepository`: the lock order, the body checks on the parsed text, the languages rule (target missing, target equal to native, target equal to the item's language), the duplicate resolution, the cap before the insert, the batch insert with `on conflict do nothing` and the batched read-back in request order, the service in `vocabulary.domain` and the repository in `vocabulary.persistence`; verify R3-S1 to R3-S3, R3-S5 to R3-S8 and R3-S12 pass
- [ ] 3.3 API: the controller route reading the body as raw text (as `AnswerRequestBody`), `no-store` on 200, the 400 field errors of the proposal's D3 and `MALFORMED_REQUEST` after access, and the 404 handling; no word or translation in logs, spans or metrics (design D-3); verify R3-S4, R3-S9 to R3-S11 and R3-S13 pass
- [ ] 3.4 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green, the approved tests are unchanged, and `git diff main` has no change to `VocabularyService.java` or `VocabularyRepository.java`

## Workflow follow-up

- Code review gate: the review runs, then the engineer approves the code in the PR.
- Archive in the same PR after code approval, after confirming every scenario ID has a matching test.
- Mark the PR ready for the final code owner review.
