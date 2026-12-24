# Spec Delta

## MODIFIED Requirements

### Requirement: R3 A client that is not configured answers LLM_UNAVAILABLE at once, and nothing sensitive reaches logs or metrics
A call whose `LLM_BASE_URL`, `LLM_API_KEY` or resolved model (R7) is blank SHALL throw 503 `LLM_UNAVAILABLE` at once and send no request; other features keep working, and the application and `GET /actuator/health` SHALL be unchanged. One start-up WARN SHALL name the features (`translation`, `import`) that are not configured, none when both are. Logs and metric tags SHALL carry no prompt, image, answer, key or provider body; an error line names only outcome, HTTP status and exception class.

#### Scenario: llm/R3-S1 A blank base URL, model or key answers LLM_UNAVAILABLE without a request
- **GIVEN** the stub and the adapter configured three times, each with one of base URL, model and key blank and the others set, and a `SimpleMeterRegistry`
- **WHEN** `complete` is called on each
- **THEN** each throws an `ApiException` with status 503 and code `LLM_UNAVAILABLE`, the stub saw no request, and `llm.calls` with `outcome=unavailable` is 1 for each

#### Scenario: llm/R3-S2 Start-up logs one WARN when not configured and none when configured
- **GIVEN** log output captured and the LLM configuration built three times: with base URL, `LLM_MODEL`, key and both per-feature models blank; with base URL `https://llm.example.com/v1`, key `key-secret-3`, `LLM_MODEL` blank and only `LLM_MODEL_IMPORT` `vision-model`; and with that URL and key and `LLM_MODEL` `test-model`
- **WHEN** its start-up check runs for each
- **THEN** the first logged exactly one WARN naming `translation` and `import`, the second exactly one WARN naming `translation` and not `import`, and the third none; no WARN holds the URL or the key

#### Scenario: llm/R3-S3 The application starts and health is unchanged when not configured
- **GIVEN** the test profile with no `LLM_*` values, and the same with all three set to a stub URL, key and model
- **WHEN** the application starts and `GET /actuator/health` is called in each
- **THEN** both contexts start, both health answers have the same status and the same components, and none is named `llm`

#### Scenario: llm/R3-S4 No log line or metric tag carries the prompt, images, answer, key or provider body
- **GIVEN** log output captured, a `SimpleMeterRegistry`, a request with system text `sys-secret-1`, user text `user-secret-2`, an image of recognisable bytes, key `key-secret-3`, and stub answers `answer-secret-4`, a 503 with body `body-secret-5`, a timeout, a non-JSON 200 body, and a validator rejecting twice
- **WHEN** `complete` is called for each, and once not configured
- **THEN** no log line contains `sys-secret-1`, `user-secret-2`, the image bytes or their base64, `key-secret-3`, `answer-secret-4` or `body-secret-5`; no meter tag value contains them; an error line names only the outcome, the HTTP status and the exception class

#### Scenario: llm/R3-S5 With LLM_MODEL blank and one feature model set, only that feature works
- **GIVEN** the stub, base URL and key set, `LLM_MODEL` blank, and the adapter once with only `LLM_MODEL_IMPORT` `vision-model` and once with only `LLM_MODEL_TRANSLATION` `fast-model`
- **WHEN** each adapter is called with the feature `translation`, the feature `import` and no feature
- **THEN** the first sends only the `import` call, with model `vision-model`, and the second only the `translation` call, with model `fast-model`; every other call throws 503 `LLM_UNAVAILABLE` without a request

#### Scenario: llm/R3-S6 With LLM_MODEL blank and both feature models set, both features work without a WARN
- **GIVEN** log output captured, the stub, base URL and key set, `LLM_MODEL` blank, `LLM_MODEL_TRANSLATION` `fast-model` and `LLM_MODEL_IMPORT` `vision-model`
- **WHEN** the start-up check runs and the adapter is called with the features `translation` and `import`
- **THEN** both calls return the stub's answer, the requests carry `fast-model` and `vision-model`, and no WARN about configuration is logged

#### Scenario: llm/R3-S7 A blank base URL or key leaves no feature configured, even with both feature models set
- **GIVEN** log output captured, the stub, `LLM_MODEL` blank, `LLM_MODEL_TRANSLATION` `fast-model`, `LLM_MODEL_IMPORT` `vision-model`, and the configuration built once with a blank key and once with a blank base URL, the other one set
- **WHEN** for each, the start-up check runs and the adapter is called with the features `translation` and `import`
- **THEN** each logs exactly one WARN naming `translation` and `import`, every call throws 503 `LLM_UNAVAILABLE`, and the stub saw no request

## ADDED Requirements

### Requirement: R7 Each feature uses its resolved model
A feature's resolved model SHALL be its own setting (`LLM_MODEL_TRANSLATION` for `translation`, `LLM_MODEL_IMPORT` for `import`) when not blank (whitespace is blank), else `LLM_MODEL`; a call with another or no feature uses `LLM_MODEL`. The request body, the `llm_usage` row and the translation cache key SHALL hold the resolved model, not trimmed. One `LLM_MAX_TOKENS_FIELD` applies to every model.

#### Scenario: llm/R7-S1 The request body carries the model of the call's feature
- **GIVEN** the stub and the adapter with `LLM_MODEL` `test-model`, `LLM_MODEL_TRANSLATION` `fast-model`, `LLM_MODEL_IMPORT` `vision-model` and `LLM_MAX_TOKENS_FIELD` `max_completion_tokens`
- **WHEN** `complete` is called with the features `translation`, `import`, `grading` and no feature
- **THEN** the four request bodies have `model` `fast-model`, `vision-model`, `test-model` and `test-model`, and each carries the token limit in `max_completion_tokens` and has no `max_tokens`

#### Scenario: llm/R7-S2 The usage row holds the model of the call's feature
- **GIVEN** teacher A, the models `test-model`, `fast-model` for translation and `vision-model` for import, and an answering provider
- **WHEN** the metered client is called for A with the features `translation`, `import` and `grading`
- **THEN** the three `llm_usage` rows hold the models `fast-model`, `vision-model` and `test-model`

#### Scenario: llm/R7-S3 An unset, empty or blank feature model falls back to LLM_MODEL
- **GIVEN** the stub, `LLM_MODEL` `test-model`, and the adapter with `LLM_MODEL_IMPORT` `vision-model` and `LLM_MODEL_TRANSLATION` in turn unset, empty and two spaces; then with `LLM_MODEL_TRANSLATION` `fast-model` and `LLM_MODEL_IMPORT` in turn unset, empty and two spaces; and with `LLM_MODEL_TRANSLATION` `" fast-model "` (a space on each side)
- **WHEN** each adapter is called with the features `translation` and `import`
- **THEN** the feature whose own model is unset, empty or blank sends `test-model`, and the other sends its own model; the last adapter's `translation` request carries `" fast-model "` with both spaces

#### Scenario: llm/R7-S4 Only a change of the resolved translation model misses the translation cache
- **GIVEN** a translation cached while `LLM_MODEL` was `text-model` with no feature model, and a provider answering another translation
- **WHEN** the same request is sent with `LLM_MODEL` `text-model` to the application started with `LLM_MODEL_IMPORT` `vision-model`, then with `LLM_MODEL_TRANSLATION` `text-model`, then with `LLM_MODEL_TRANSLATION` `fast-model`
- **THEN** the first two answer the cached translation without a provider request; the third sends one request with model `fast-model` and answers the new translation, and the old cache row stays unchanged

#### Scenario: llm/R7-S5 The environment variables set the feature models
- **GIVEN** the application's configuration with `LLM_MODEL` `text-model`, once with `LLM_MODEL_TRANSLATION` `fast-model` and `LLM_MODEL_IMPORT` `vision-model` in the environment, and once with both unset
- **WHEN** it is started and the resolved model of each feature is read
- **THEN** the first gives `fast-model` for `translation` and `vision-model` for `import`, and the second `text-model` for both
