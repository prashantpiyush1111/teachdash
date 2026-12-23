# Tasks

## 1. Failing tests

- [x] 1.1 Add the signatures of design D-1 that the tests use, each unimplemented one marked `STUB`: the two endpoints answer 501 (no body validation), the `ItemExtractor` interface, `ItemExtractorRegistry` with no checks; no configuration checks; verify the backend compiles and the existing tests pass
- [x] 1.2 Write `imports/support/ImportExtractApiTest`, `imports/support/TestNoteExtractorConfig` and `imports/api/ImportExtractRequestTest` for content-import R6-S1 to S6, one test per scenario with the ID in `@DisplayName` and `// given`, `// when`, `// then`; R6-S2 ends with its positive control, so it fails against the stubs
- [x] 1.3 Write `imports/api/ImportExtractAnswerTest` (R7-S1 to S3, S5 to S10) and `imports/api/ImportExtractAnswerSourceTest` (R7-S4) the same way
- [x] 1.4 Write `imports/api/ImportExtractLimitTest` (R8-S1 to S3, S5 to S7), `imports/api/ImportExtractCapTest` (R8-S4) and `imports/api/ImportExtractStartTest` (R7-S11, R8-S8) the same way (design "Test plan")
- [x] 1.5 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step (not in setup), every other test passes, no existing test file changed and the coverage script passes; report any new test that passes and list the stubs for `stubs.md`

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Extractor mechanism, answer and configuration (backend)

- [ ] 3.1 Implement `ItemExtractorRegistry` with its checks, `TheoryExtractor` and `ExtractionAnswerParser` (design D-1, D-3); verify the backend compiles and the existing tests pass
- [ ] 3.2 Implement `ImportExtractProperties`, `ImportExtractConfig` and the language names in `application.properties` (design D-4, D-7), and name the new properties in the import comment there; verify R8-S8 passes

## 4. Endpoints, crop and call (backend)

- [ ] 4.1 Move the rectangle sum check into `CropRequest`, make `ImportCropService.cut` public, add `ImportService.requirePage` (design D-1); verify the R17 and R18 tests pass unchanged
- [ ] 4.2 Implement `ImportExtractionService` steps 1 to 4 and 6 to 9 with the prompt, the exception translation and `ImportExtractionController` with both endpoints (design D-2, D-4, D-6); verify R6-S1 to S6, R7-S1 to S11, R8-S1, S5 and S6 pass and `LlmClientSourceGuardTest` passes

## 5. Limits and privacy (backend)

- [ ] 5.1 Implement `ExtractionPermits`, the log line and the replacement of unexpected exceptions (design D-5, D-6); verify R8-S2 to S4 and S7 pass
- [ ] 5.2 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the review runs, then the code is approved in the PR.
- Archive in the same PR after code approval, after confirming every scenario ID has a matching test.
- At archive, edit the Purpose of `openspec/specs/content-import/spec.md`: the sentence that the stored page is read back only by its owner must also say that the region an extraction marks is sent to the external LLM provider (a delta does not update Purpose).
- Mark the PR ready for the final code owner review.
