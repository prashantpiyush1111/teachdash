# Tasks

## 1. Failing tests

- [x] 1.1 Add `V39__translation_cache.sql`, `V40__translation_usage.sql` (design "Migrations", numbers checked against `origin/main`) and the signatures of design D-1 that the tests use, each unimplemented one marked `STUB`: the two endpoints and `TranslationCleanupService` answer 501, `TranslationCacheKey.of` returns an empty array, `TranslationProperties` has no defaults and no check; no job yet; verify the backend compiles and the existing tests pass
- [x] 1.2 Write `translation/api/TranslationSelectionTest` for translation R1-S1 to S12, one test per scenario with the ID in `@DisplayName` and `// given`, `// when`, `// then`; R1-S4 includes the 10000-letter context and the long run in the item, S5 the stored soft hyphen, S9 the embed, reorder and gap-fill items
- [x] 1.3 Write `translation/api/TranslationCallTest` (R2-S1 to S6 and S8), `translation/domain/TranslationCleanupTest` (R2-S7) and `translation/domain/TranslationStartTest` (R2-S9) the same way; `TranslationCallTest` sets a test `teachdash.llm.model`, asserts the stored `key_hash` (R2-S6) and that the recorded request holds no tag character or emoji (R2-S1)
- [x] 1.4 Write `translation/api/TranslationLimitTest` (R3-S1 to S5, S7, S8) and `translation/api/TranslationZeroLimitTest` (R3-S6) the same way; the update trigger of R3-S7 fires only when `calls` decreases, and the midnight case of R3-S3 spies on `FakeLlmClient` (design "Test plan")
- [x] 1.5 Add `teachdash.translation.cleanup.enabled=false` to `application-test.properties` and to the tests that start the application without the test profile and already switch the other cleanups off: `imports/api/ImportProductionLimitsTest`, `imports/api/ImportCropPropertiesTest`, `live/api/LiveEventShutdownApiTest`, `jobs/support/JobTest`
- [x] 1.6 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step (not in setup), every other test passes and the coverage script passes; report any new test that passes and list the stubs for `stubs.md`

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Selection, access and translation (backend)

- [x] 3.1 Implement `TranslationWords` (cleaning and words, design D-2), the request checks, the two item lookups, `FieldErrorCodes.NOT_IN_ITEM` and the controller (design D-1, D-2, D-3 steps 1 to 4); verify the R1 tests of 400, 401, 403, 404 and 409 pass
- [x] 3.2 Implement `TranslationCacheKey`, `TranslationCacheRepository`, `TranslationProperties`, `TranslationConfig`, the language names in `application.properties` and the call with its prompt and validator (design D-3 steps 5, 7, 8, D-5, D-6); verify R1-S1 to S12, R2-S1 to S6, S8 and S9 pass

## 4. Limits and privacy (backend)

- [x] 4.1 Implement `TranslationUsageRepository`, reserve and release, `ApiException.translationLimitReached` and the log line (design D-3, D-4); verify R3-S1 to S8 pass and `LlmClientSourceGuardTest` still passes

## 5. Cache cleanup (backend)

- [x] 5.1 Implement `TranslationCleanupService` and `TranslationCleanupJob`; verify R2-S7 passes
- [x] 5.2 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged apart from R3-S8 (word count corrected by decision 21, assertions added for reviewer finding F9)

## 6. Code gate findings, round 1 (backend)

- [x] 6.1 Add the emoji-only and invisible-characters `TOO_SHORT` cases to the R1-S4 test, marks inside words to the R1-S5 test, the bound of 0 and the default bound of 20 to the R2-S9 test, and write `translation/api/TranslationConcurrencyTest` for R3-S9 (design "Test plan"); run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh` and verify that the tests of R1-S4, R1-S5, R2-S9 and R3-S9 fail at their THEN step, every other test passes and the coverage script passes
- [x] 6.2 Engineer approves these test changes in the PR. HARD STOP: no production code before approval
- [ ] 6.3 Add `maxConcurrentCalls` (default 20) to `TranslationProperties`, its check to `TranslationConfig` and the semaphore to `TranslationService` (design D-1, D-3 step 6, D-6; decision 22), and name the property in the translation comment of `application.properties`
- [ ] 6.4 Remove the variation selectors and U+034F in `TranslationWords.clean` (design D-2, decision 23)
- [ ] 6.5 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green, R3-S2 included

## Workflow follow-up

- Check before the code gate that V39 and V40 are still free on `origin/main`.
- Code review gate: the review runs, then the code is approved in the PR.
- Archive in the same PR after code approval, after confirming every scenario ID has a matching test; give `openspec/specs/translation/spec.md` a Purpose.
- Mark the PR ready for the final code owner review.
