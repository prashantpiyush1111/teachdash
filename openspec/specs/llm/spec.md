# llm Specification

## Purpose
One backend interface for calls to a language model: a request with text and images goes to the configured provider
adapter, the answer and token counts come back, timeouts, provider failures and rejected answers map to fixed error codes,
an unconfigured client answers LLM_UNAVAILABLE at once, and nothing sensitive reaches logs or metrics. A fake client serves tests.

## Requirements

### Requirement: R1 A request with text and images reaches the provider and the answer and token counts come back
`LlmClient.complete` SHALL `POST` to `LLM_BASE_URL` (trailing `/` removed) plus `/chat/completions` with `model`, the token limit under the configured field, a system message and a user message of a text part and one `image_url` data-URI part per image. The key SHALL travel only as `Authorization: Bearer`. The answer is `choices[0].message.content`, the counts are `usage` `prompt_tokens` and `completion_tokens`. Calls count in `llm.calls` and `llm.tokens`.

#### Scenario: llm/R1-S1 Text and two images arrive in the chat completions body
- **GIVEN** a stub HTTP server answering a valid completion, the adapter configured with its URL (with a `/v1` path), model `test-model` and key `test-key`, and a request with system text, user text, two images (bytes and media types `image/png`, `image/jpeg`) and 300 maximum output tokens
- **WHEN** `complete` is called
- **THEN** the stub got one `POST /v1/chat/completions` whose JSON has `model` `test-model`, `max_tokens` 300, a `system` message with the system text, and a `user` message whose content is a `text` part with the user text followed by two `image_url` parts whose URLs are `data:image/png;base64,...` and `data:image/jpeg;base64,...` holding the exact bytes

#### Scenario: llm/R1-S2 A request without images has only the text part
- **GIVEN** the stub and the adapter, and a request with no images
- **WHEN** `complete` is called
- **THEN** the user message content holds exactly one `text` part and no `image_url` part

#### Scenario: llm/R1-S3 The token limit goes under the configured field name
- **GIVEN** the stub, and the adapter once with the default field name and once with `LLM_MAX_TOKENS_FIELD` `max_completion_tokens`, and a request with 300 maximum output tokens
- **WHEN** `complete` is called on each
- **THEN** the first body has `max_tokens` 300 and no `max_completion_tokens`; the second has `max_completion_tokens` 300 and no `max_tokens`

#### Scenario: llm/R1-S4 A field name other than the two supported ones stops start-up
- **GIVEN** an application context runner with `LLM_MAX_TOKENS_FIELD` set to `max_tokens`, to `max_completion_tokens` and to `limit`
- **WHEN** each context is started
- **THEN** the first two start and the third fails at binding

#### Scenario: llm/R1-S5 The key is sent only as a Bearer header
- **GIVEN** the stub recording headers, URL and body, and the adapter with key `secret-key-123`
- **WHEN** `complete` is called
- **THEN** the request has `Authorization: Bearer secret-key-123`, and the key appears nowhere else in the request line, other headers or body

#### Scenario: llm/R1-S6 The answer and the reported token counts are returned
- **GIVEN** the stub answering `choices[0].message.content` `Hello` with `usage` `prompt_tokens` 120 and `completion_tokens` 7
- **WHEN** `complete` is called with no validator
- **THEN** the response has the answer `Hello`, 120 input tokens and 7 output tokens

#### Scenario: llm/R1-S7 A validator that accepts ends the call after one request
- **GIVEN** the stub answering `Hello` with 120 and 7 tokens and a validator that accepts every answer
- **WHEN** `complete` is called
- **THEN** the validator got `Hello`, the stub saw one request, and the response holds `Hello` with 120 and 7 tokens

#### Scenario: llm/R1-S8 A successful call is counted by feature and token kind
- **GIVEN** a `SimpleMeterRegistry`, the stub answering with 120 and 7 tokens, and a request with feature `import`
- **WHEN** `complete` is called
- **THEN** `llm.calls` with tags `feature=import`, `outcome=ok` is 1, and `llm.tokens` is 120 with `kind=input` and 7 with `kind=output`, both with `feature=import`

#### Scenario: llm/R1-S9 A trailing slash on the base URL does not double the slash
- **GIVEN** the stub and the adapter once with the URL `http://host:port/v1` and once with `http://host:port/v1/`
- **WHEN** `complete` is called on each
- **THEN** the stub got `POST /v1/chat/completions` both times

### Requirement: R2 Timeout, provider failure and rejected answer map to fixed codes; a rejection is retried once
A read or connect timeout SHALL throw 504 `LLM_TIMEOUT`. A 4xx, 429 or 5xx answer, a failed connection, any other client failure (such as a malformed URL) and a 200 answer that is not JSON, has no content or no `usage` SHALL throw 502 `LLM_PROVIDER_ERROR` without provider text. A validator rejection SHALL be retried once; a second throws `LlmBadAnswerException` (502 `LLM_BAD_ANSWER`). Token counts of all attempts are summed. A timeout or provider error is not retried and replaces a rejection.

#### Scenario: llm/R2-S1 A read timeout is 504 LLM_TIMEOUT
- **GIVEN** a stub that delays its answer past the adapter's read timeout (set to 200 ms)
- **WHEN** `complete` is called
- **THEN** it throws an `ApiException` with status 504 and code `LLM_TIMEOUT`

#### Scenario: llm/R2-S2 A 4xx, 429 or 5xx answer is 502 LLM_PROVIDER_ERROR without provider text
- **GIVEN** the stub answering once each 400, 401, 429 and 503 with a body `provider says: secret detail`
- **WHEN** `complete` is called for each
- **THEN** each throws an `ApiException` with status 502 and code `LLM_PROVIDER_ERROR`, and neither its message nor the error body the API handler renders from it contains `secret detail`

#### Scenario: llm/R2-S3 A refused connection is 502 LLM_PROVIDER_ERROR
- **GIVEN** the adapter pointed at a port where nothing listens
- **WHEN** `complete` is called
- **THEN** it throws an `ApiException` with status 502 and code `LLM_PROVIDER_ERROR`

#### Scenario: llm/R2-S4 A 200 answer without usable content is 502 and its usage is still counted
- **GIVEN** a `SimpleMeterRegistry` and the stub answering 200 with `usage` 50 and 40 tokens and content missing, `null`, empty and blank, one answer each
- **WHEN** `complete` is called for each
- **THEN** each throws an `ApiException` with status 502 and code `LLM_PROVIDER_ERROR`, and `llm.tokens` has grown by 50 input and 40 output for each

#### Scenario: llm/R2-S5 A 200 answer without usage is 502 LLM_PROVIDER_ERROR
- **GIVEN** the stub answering 200 with content `Hello` and no `usage`, and another answer with `usage` lacking `completion_tokens`
- **WHEN** `complete` is called for each
- **THEN** each throws an `ApiException` with status 502 and code `LLM_PROVIDER_ERROR`

#### Scenario: llm/R2-S6 A rejected answer is retried once and an accepted retry returns summed tokens
- **GIVEN** the stub answering `bad` with 100 and 10 tokens, then `good` with 110 and 12 tokens, and a validator that accepts only `good`
- **WHEN** `complete` is called
- **THEN** the stub saw two requests with identical bodies, and the response holds `good` with 210 input and 22 output tokens

#### Scenario: llm/R2-S7 Two rejections throw LlmBadAnswerException with the summed tokens
- **GIVEN** the stub answering `bad` with 100 and 10 tokens twice, and a validator that rejects every answer
- **WHEN** `complete` is called
- **THEN** it throws `LlmBadAnswerException` with status 502 and code `LLM_BAD_ANSWER` carrying 200 input and 20 output tokens, the stub saw two requests, and the exception message holds neither answer

#### Scenario: llm/R2-S8 A timeout or a provider error is not retried
- **GIVEN** the stub counting requests, answering once with a delay past the read timeout, once with 503, and a validator that accepts
- **WHEN** `complete` is called for each
- **THEN** each throws its code (`LLM_TIMEOUT`, `LLM_PROVIDER_ERROR`) and the stub saw exactly one request for each call

#### Scenario: llm/R2-S9 Each outcome is counted under its own tag
- **GIVEN** a `SimpleMeterRegistry`, the stub, and feature `import`
- **WHEN** `complete` is called five times: once answering ok with no validator, once with a first answer rejected and a second accepted, once timing out, once failing with 503, and once rejected twice
- **THEN** `llm.calls` with `feature=import` is 2 for `outcome=ok` (the first and second calls), 1 for `timeout` (the third), 1 for `provider_error` (the fourth) and 1 for `bad_answer` (the fifth); after the fifth call `llm.tokens` has grown by the summed counts of both its attempts

#### Scenario: llm/R2-S10 A 200 answer that is not JSON, or a malformed base URL, is 502 LLM_PROVIDER_ERROR
- **GIVEN** log output captured, the stub answering 200 with `text/html` body `<html>secret page</html>` and another 200 with body `{"choices": [` , and the adapter pointed at the base URL `not a url`
- **WHEN** `complete` is called for each
- **THEN** each throws an `ApiException` with status 502 and code `LLM_PROVIDER_ERROR`, no error message or log line contains `secret page`, and the stub saw one request for each answer

#### Scenario: llm/R2-S11 A timeout on the retry wins over the earlier rejection
- **GIVEN** a `SimpleMeterRegistry`, the stub answering `bad` with 100 and 10 tokens and then delaying past the read timeout, and a validator that rejects `bad`
- **WHEN** `complete` is called
- **THEN** it throws an `ApiException` with status 504 and code `LLM_TIMEOUT`, the stub saw two requests, `llm.calls` has `outcome=timeout` 1, and `llm.tokens` has grown by 100 input and 10 output

### Requirement: R3 A client that is not configured answers LLM_UNAVAILABLE at once, and nothing sensitive reaches logs or metrics
When `LLM_BASE_URL`, `LLM_MODEL` or `LLM_API_KEY` is blank, every call SHALL throw 503 `LLM_UNAVAILABLE` at once, send no request, and the rest of the application and `GET /actuator/health` SHALL be unchanged. One WARN SHALL be logged at start-up when not configured, none when configured. Logs and metric tags SHALL carry no prompt, image, answer, key or provider body; an error log line names only the outcome, the HTTP status and the exception class.

#### Scenario: llm/R3-S1 A blank base URL, model or key answers LLM_UNAVAILABLE without a request
- **GIVEN** the stub and the adapter configured three times, each with one of base URL, model and key blank and the others set, and a `SimpleMeterRegistry`
- **WHEN** `complete` is called on each
- **THEN** each throws an `ApiException` with status 503 and code `LLM_UNAVAILABLE`, the stub saw no request, and `llm.calls` with `outcome=unavailable` is 1 for each

#### Scenario: llm/R3-S2 Start-up logs one WARN when not configured and none when configured
- **GIVEN** log output captured and the LLM configuration built once with all three values blank and once with all set
- **WHEN** its start-up check runs for each
- **THEN** the first logged exactly one WARN about the LLM not being configured, without any URL or key, and the second logged none

#### Scenario: llm/R3-S3 The application starts and health is unchanged when not configured
- **GIVEN** the test profile with no `LLM_*` values, and the same with all three set to a stub URL, key and model
- **WHEN** the application starts and `GET /actuator/health` is called in each
- **THEN** both contexts start, both health answers have the same status and the same components, and none is named `llm`

#### Scenario: llm/R3-S4 No log line or metric tag carries the prompt, images, answer, key or provider body
- **GIVEN** log output captured, a `SimpleMeterRegistry`, a request with system text `sys-secret-1`, user text `user-secret-2`, an image of recognisable bytes, key `key-secret-3`, and stub answers `answer-secret-4`, a 503 with body `body-secret-5`, a timeout, a non-JSON 200 body, and a validator rejecting twice
- **WHEN** `complete` is called for each, and once not configured
- **THEN** no log line contains `sys-secret-1`, `user-secret-2`, the image bytes or their base64, `key-secret-3`, `answer-secret-4` or `body-secret-5`; no meter tag value contains them; an error line names only the outcome, the HTTP status and the exception class
