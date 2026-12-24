# Design

## Context

See proposal.md, "Why". The model name is read in five places (`backend/src/main/java/com/teachdash/...`):

| File | Reads |
| --- | --- |
| `llm/LlmProperties.java` | the `model` component and `configured()` |
| `llm/HttpLlmClient.java` | `configured()` for the 503 answer; `model()` in the request body |
| `llm/MeteredLlmClient.java` | `model()` for the `llm_usage` row |
| `llm/LlmConfig.java` | `configured()` for the start-up WARN |
| `translation/domain/TranslationService.java` | `model()` in the cache key, before the lookup |

`imports/domain/extract/ImportExtractionService.java` only builds a request with the feature `import`. Translation and
import are the only users of the model.

## Goals / Non-Goals

**Goals:** one place resolves a feature's model; an existing configuration behaves as before.

**Non-Goals:** see proposal.md, "Out of Scope".

## Decisions

### The properties resolve the model (D1)

`LlmProperties` gets `modelTranslation` and `modelImport` (`teachdash.llm.model-translation` and
`teachdash.llm.model-import`, default empty), `modelFor(feature)` (the feature's own value if not `isBlank()`, else
`model`; an unknown or null feature gives `model`) and `configured(feature)` (base URL, `modelFor(feature)` and key not
blank), which replaces `configured()`. A new `llm/LlmFeatures` holds the constants `TRANSLATION` and `IMPORT`;
`TranslationService` and `ImportExtractionService` use them instead of their private literals.

- `HttpLlmClient` asks `configured(request.feature())` and puts `modelFor(request.feature())` into the body.
- `MeteredLlmClient` records `modelFor(request.feature())`.
- `TranslationService` passes `modelFor(TRANSLATION)` to the cache key.
- `LlmConfig` logs one WARN listing the two features for which `configured` is false, by their feature names
  (`translation`, `import`), with the variables to set; no value of any setting is in it.

Alternative: the client returns the model it used. Rejected: more churn, and the cache key is needed before any call,
so a resolver is needed anyway. No enum for features: llm/R4-S1 passes a null and a 300-character feature, and the
`LlmClient` signature stays.

### Blank LLM_MODEL (D3, D4)

No special case: each feature is judged by its resolved model. With `LLM_MODEL` blank and one override, only that
feature works and the other, like a call with no known feature, answers 503 `LLM_UNAVAILABLE`; with both overrides both
work and nothing is logged. A blank or whitespace value is unset. Values are not trimmed, so existing cache keys stay.
The order of checks does not change: limits answer before `LLM_UNAVAILABLE`, and a translation cache hit is served
without asking the client.

### One token-limit field (D2)

`LLM_MAX_TOKENS_FIELD` applies to both models: there is one base URL and one provider. A per-feature override with a
fallback to this variable can be added later without breaking a configuration.

### Old rows stay (D6)

No migration is added. Existing `llm_usage` rows keep the model name they were written with. Cache rows are keyed by a
hash that includes the model: without a translation override, or with one equal to `LLM_MODEL`, the key is the same and
the rows still hit; with another translation model they miss and expire after their time to live. A change of the
import model does not touch the cache.

### Pass 1 stubs

The two record components are added at the end of `LlmProperties` in pass 1, so that tests compile, with
`modelFor(feature)` returning `model` and `configured(feature)` returning `configured()`, both marked `STUB`. No call
site, `application.properties` line or warning text changes in pass 1, so every new or changed test fails at its THEN
step. llm/R3-S7 fails only on the WARN, which does not name the features yet.

### Existing tests that change mechanically

| Test file (`backend/src/test/java/com/teachdash/`) | Change | Reason |
| --- | --- | --- |
| `llm/support/LlmTestData.java` | `properties(...)` passes two empty strings to the constructor; an overload takes the feature models | the record has two more components; helper callers are unchanged |
| `llm/LlmConfigTest.java` | its `properties` helper passes the new components; the llm/R3-S2 test follows the new scenario | the constructor, and R3-S2 is modified: the assertions that there is one WARN without a URL stay, and names and key are asserted too |
| `llm/LlmUsageGuardTest.java` | the `new LlmProperties(...)` of the blank max-tokens-field test passes two empty strings | the constructor; its assertions are unchanged |
| `backend/src/test/resources/application-test.properties` | `teachdash.llm.model-translation` and `teachdash.llm.model-import` are set empty | a `LLM_MODEL_*` value exported in a developer's shell must not reach the tests: cache-key tests and llm/R7-S4 would miss |
| `translation/support/RestartedApplication.java` | passes both properties empty, as it does the URL and key; a test's own values still win | it starts without the test profile, so the shell's values would reach it |

No other existing test changes: `HttpLlmClientNotConfiguredTest` and `LlmUsageTestBase` use the helper,
`support/FakeLlmClient` ignores the model, and the translation tests that read `llmProperties.model()` or
`teachdash.llm.model` run without a translation override, where that is the resolved model. llm/R7-S5 does not use the
two pinned files: its context runner has no test profile and no system environment, as llm/R5-S9 does.

## Risks / Trade-offs

- [A variable is mapped in `application.properties` but not in compose, or the other way round] → llm/R7-S5 for the
  first mapping, a `docker compose config` check for the second.
- [A new translation model empties the cache in effect, so calls and tokens rise] → the existing daily limits bound it;
  documented in `docs/deployment.md`.
- [The two models want different token-limit fields] → one variable for now (D2).

## Migration Plan

Deploy as usual: with neither variable set, nothing changes. Rollback is the previous image; the variables are then
ignored.
