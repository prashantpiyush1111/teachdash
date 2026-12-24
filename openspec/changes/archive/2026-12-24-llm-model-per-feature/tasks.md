# Tasks

## 1. Failing tests

- [x] 1.1 Add the pass 1 stubs of design.md ("Pass 1 stubs"), the mechanical constructor changes of
  `llm/support/LlmTestData.java`, `llm/LlmConfigTest.java` and `llm/LlmUsageGuardTest.java`, and set both
  `teachdash.llm.model-*` properties empty in `application-test.properties` and in
  `translation/support/RestartedApplication.java`, so that a developer's `LLM_MODEL_*` values do not reach the tests;
  verify that test sources compile and the existing tests pass.
- [x] 1.2 Tests with the stub server or a fake client for llm/R3-S5, llm/R3-S6, llm/R3-S7, llm/R7-S1 (configured
  token-limit field) and llm/R7-S3 (untrimmed value), and the changed llm/R3-S2; each fails at its THEN step.
- [x] 1.3 Tests for llm/R7-S2 (usage rows), llm/R7-S4 (translation cache, restarted application against the stub
  server) and llm/R7-S5 (environment variables through `application.properties`); each fails at its THEN step.
- [x] 1.4 Verify with `scripts/check-scenario-coverage.sh` that every scenario has a test, and write the stubs to
  `.agents/reports/llm-model-per-feature/stubs.md`.

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR. HARD STOP (approved by the main agent on the engineer's delegation)

## 3. Backend

- [x] 3.1 `LlmProperties.modelFor` and `configured(feature)` as in design.md, replacing the stubs and `configured()`,
  and `llm/LlmFeatures`; used by `HttpLlmClient`, `MeteredLlmClient`, `LlmConfig` (WARN naming the features),
  `TranslationService` (cache key) and `ImportExtractionService` (feature constant). Verify with the tests of group 1
  except llm/R7-S5, and that no `STUB` comment is left in the `llm` package.

## 4. Configuration and documentation

- [x] 4.1 `application.properties`: `teachdash.llm.model-translation=${LLM_MODEL_TRANSLATION:}` and
  `teachdash.llm.model-import=${LLM_MODEL_IMPORT:}`, with the comment updated; verify with llm/R7-S5 and the full
  backend test suite.
- [x] 4.2 `infra/docker-compose.yml`: pass `LLM_MODEL_TRANSLATION` and `LLM_MODEL_IMPORT` to the backend. Prove it with
  `docker compose config`, giving dummy values in a temporary env file (with `infra/dev.env` for the other required
  variables) so that no real key is read; both variables appear with the dummy values in the backend's environment.
  Record the command and those lines in the PR. No provider call.
- [x] 4.3 `.env.example`: both variables, empty, and the comment says that a feature is unconfigured when the base URL,
  the key or its resolved model is empty. Verify by reading the diff.
- [x] 4.4 `docs/deployment.md`, LLM: table rows for both variables; the `LLM_MODEL` row and the text "When any of the
  first three is blank" rewritten per feature; `LLM_MAX_TOKENS_FIELD` applies to both models; the Azure note covers the
  deployment name in all three model variables; a new translation model misses the cache. Verify by reading the diff.

## Workflow follow-up

- Code review gate.
- Archive the change in the same PR.
- Mark the PR ready for the final code owner review.
