# Tasks

## 1. Failing tests

- [x] 1.1 Add `V37__llm_usage.sql` (design "Migration") and the signatures of design D-1, each unimplemented one marked `STUB`: `MeteredLlmClient`, `LlmUsageService`, `LlmLimits`, `LlmUsageCleanupService` and `LlmUsageController` answer 501; `LlmLimitProperties` with `LlmUsageConfig` has no defaults and no check; `LlmAnsweredException` holds its counts and `LlmBadAnswerException` extends it; no cleanup job yet; verify the backend compiles and the existing tests pass
- [x] 1.2 Write tests for llm R4-S1 to S13, one per scenario with the ID in `@DisplayName` and `// given`, `// when`, `// then` (design "Test plan")
- [x] 1.3 Write tests for llm R5-S1 to S10 the same way
- [x] 1.4 Write tests for llm R6-S1 to S4 the same way; rows and sessions are created directly
- [x] 1.5 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step (not in setup), every other test passes and the coverage script passes; R4-S13 is a guard and passes already; report any other new test that passes and list the stubs for `stubs.md`

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR (approved by the delegated gate). HARD STOP: no production code before approval

## 3. Tokens of failed calls (backend)

- [x] 3.1 Make `HttpLlmClient` throw `LlmAnsweredException` with the counts and cap the sums (design D-3); verify every test of #419 passes unchanged

## 4. Records and limits (backend)

- [x] 4.1 Implement `LlmUsageRepository`, `LlmLimitProperties`, `LlmLimits`, `LlmUsageService`, `MeteredLlmClient` and the two `ApiException` factories (design D-1, D-2); the Javadoc of `MeteredLlmClient` says that it does not check `active` and that a background caller checks the user before it calls (decision 18); add the three limit lines to `application.properties`; verify R4-S1 to S9 and S13 and R5-S1 to S10 pass

## 5. Own usage (backend)

- [ ] 5.1 Implement `LlmUsageController` and `LlmUsageService.today`; verify R6-S1 to S4 pass

## 6. Retention (backend)

- [ ] 6.1 Implement `LlmUsageCleanupService` and `LlmUsageCleanupJob`, and disable the job in `application-test.properties`; verify R4-S10 to S12 pass

## 7. Deployment (configuration and docs)

- [ ] 7.1 Pass `LLM_DAILY_TOKENS_TEACHER`, `LLM_DAILY_TOKENS_STUDENT` and `LLM_GLOBAL_DAILY_TOKENS` as `${NAME:-}` in `infra/docker-compose.yml`, add them to `.env.example`, and describe in the LLM section of `docs/deployment.md` the variables, their defaults, 0 and negative values, the two error codes and the 90-day retention; verify `docker compose config` shows the three variables
- [ ] 7.2 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Check before the merge that V37 is still the next free migration number.
- Code review gate: the review runs, then the code is approved in the PR.
- Archive in the same PR after code approval, after confirming every scenario ID has a matching test; extend the Purpose of `openspec/specs/llm/spec.md` with the usage records and daily limits.
- Mark the PR ready for the final code owner review.
