# Tasks

## 1. Failing tests

- [x] 1.1 Add the compiling skeleton: `LlmClient`, `LlmRequest`, `LlmImage`, `LlmResponse`, `LlmBadAnswerException` (extends `ApiException`, carries token counts), `LlmProperties` with its defaults, `LlmConfig`, and an adapter `HttpLlmClient` whose `complete` is a stub that throws 501, marked `STUB`; add the `FakeLlmClient` skeleton in `com.teachdash.support` (`@TestComponent`, not picked up by component scan) (design D1, D2, D7); verify `./gradlew compileTestJava` passes
- [x] 1.2 Write a stub-HTTP-server helper (JDK `HttpServer`, ephemeral port, recorded requests, scripted status, body and delay) and a log capture helper modelled on `MailLogCapture`; verify they compile and are used by the tests below
- [x] 1.3 Write tests for llm R1-S1 to R1-S9 with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; R1-S4 uses an `ApplicationContextRunner`; verify each fails at its THEN step, not in setup
- [x] 1.4 Write tests for llm R2-S1 to R2-S11 in the same way; verify each fails at its THEN step
- [x] 1.5 Write tests for llm R3-S1 to R3-S4 in the same way (R3-S3 on `ApiTest` with and without the `LLM_*` properties, `FakeLlmClient` not imported so the real adapter bean is tested); verify each fails at its THEN step
- [x] 1.6 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step (not in setup), every other test passes, and the coverage script passes. Report any new test that passes anyway

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [x] 3.1 Implement `HttpLlmClient` (remove the `STUB` marker): `RestClient` with the timeouts, the request body, the response checks, the error mapping, the one retry on a validator rejection and the summed counts (design D3, D4); verify R1-S1 to R1-S3, R1-S5 to R1-S7, R1-S9 and R2-S1 to R2-S8, R2-S10 and R2-S11 pass
- [x] 3.2 Add the metrics (design D5) and the log rules (design D6); verify R1-S8, R2-S9 and R3-S4 pass
- [x] 3.3 Add the not-configured check, the start-up WARN in `LlmConfig`, the field-name binding check and the absence of a health indicator (design D2); verify R1-S4 and R3-S1 to R3-S3 pass
- [x] 3.4 Implement `FakeLlmClient` and add `FakeLlmClientTest` in the style of `EchoCheckTest` (scripted answers and errors, recorded requests, the same retry and summed counts as the adapter); verify the test passes
- [x] 3.5 Add the `teachdash.llm.*` entries to `application.properties` (append-only, a comment pointing to `docs/deployment.md`), the `LLM_*` lines to `.env.example` and `infra/docker-compose.yml` (empty defaults), and the "## LLM" section to `docs/deployment.md` (variables table, not-configured outcome, data location per proposal E3, candidates and gotchas of design "Context"); verify the application starts with no `LLM_*` values and `docker compose config` keeps working
- [x] 3.6 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the review runs, then the engineer approves the code in the PR.
- Archive in the same PR after code approval, after confirming every scenario ID has a matching test.
- Mark the PR ready for the final code owner review.
