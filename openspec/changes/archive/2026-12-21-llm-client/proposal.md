# Proposal: llm-client

## Clarifications

Issue #419. The run is unattended; every gate and question is delegated to the main agent. E1-E3 are the engineer's decisions; D1-D13 were decided by the main agent on the engineer's delegation (unattended run), taking the option easiest to undo.

Engineer's decisions:

- **E1** (2026-12-20, his words): "llm провайдер пока не выбран, надо будет делать с фейком, но чтобы потом легко запуститься в проде." Meaning: no provider is chosen; this change makes no real provider call and needs no account or key; the HTTP adapter is tested only against a JDK `HttpServer` stub; `FakeLlmClient` serves the tests of other changes; going to production later needs only the `LLM_*` environment variables. A deployment with no `LLM_*` values answers `LLM_UNAVAILABLE` and the rest of the application is unaffected.
- **E2** No new dependency and no provider SDK: `RestClient` from Spring and the JDK `HttpServer` in tests, as the issue says.
- **E3** `docs/deployment.md` records the data location as "provider not chosen yet; record its data location when chosen".

Decided by the main agent on the engineer's delegation (unattended run):

- **D1** `LlmBadAnswerException` extends `ApiException` (the issue says so), built with the public `(status, code)` constructor plus the summed token counts.
- **D2** `LlmProperties` is a record `@ConfigurationProperties("teachdash.llm")`: `base-url` `${LLM_BASE_URL:}`, `model` `${LLM_MODEL:}`, `api-key` `${LLM_API_KEY:}`, `connect-timeout` 5s, `read-timeout` 60s, `max-tokens-field` `${LLM_MAX_TOKENS_FIELD:max_tokens}`. The configured check runs at call time; there is no conditional bean (the mail pattern).
- **D3** Not configured means `LLM_BASE_URL`, `LLM_MODEL` or `LLM_API_KEY` blank (the issue names the base URL and the key; the model is added because a request without a model cannot work). One WARN at start-up when not configured, none when configured (mirrors mail R1-S4). Engineer must look (deviation from the issue).
- **D4** The token-limit field name is configurable: `LLM_MAX_TOKENS_FIELD` is `max_tokens` (default, the wire format of the issue) or `max_completion_tokens` (newer OpenAI and reasoning models reject `max_tokens`). Any other value stops start-up at binding. Engineer must look (deviation, small).
- **D5** A 200 answer whose content is missing, null, empty or blank is 502 `LLM_PROVIDER_ERROR` (this covers reasoning tokens exhausting a small limit); its usage is still counted in metrics.
- **D6** Any timeout (connect or read) is 504 `LLM_TIMEOUT`; a refused or reset connection is 502 `LLM_PROVIDER_ERROR`. The scenario uses the read timeout.
- **D7** Metrics: counter `llm.calls` with tags `feature` and `outcome` (`ok`, `unavailable`, `timeout`, `provider_error`, `bad_answer`); counter `llm.tokens` with tags `feature` and `kind` (`input`, `output`). No user tags.
- **D8** The validator is an optional `java.util.function.Predicate<String>` (null accepts everything); `false` is a rejection.
- **D9** `FakeLlmClient` is in `com.teachdash.support` of the test source set with `@TestComponent` (or no stereotype) so component scan skips it; a test opts in with `@Import` and it is `@Primary` then. It returns scripted answers, errors and token counts, records the requests, and applies the validator the same way (one retry). It is test support and has no spec scenario; a small unit test of its own covers it.
- **D10** No LLM health indicator; `/actuator/health` is unchanged whatever the configuration.
- **D11** Logs never carry the prompt, images, answer, key or provider response body; an error log line names only the outcome, the HTTP status and the exception class.
- **D13** (spec-critic round 1, F1-F5, decided by the main agent on the engineer's delegation) A 200 answer that is not JSON or does not parse, and any other `RestClient` failure including a malformed base URL, is 502 `LLM_PROVIDER_ERROR` (R2-S10). A trailing slash on `LLM_BASE_URL` is removed before joining `/chat/completions` (R1-S9). A retry that times out after a rejection is 504 `LLM_TIMEOUT`, the first attempt's tokens still go to the token metric (R2-S11). R2-S9 has explicit per-outcome counts. `userId` stays in `LlmRequest` (the issue lists it) for #420.
- **D14** (pass 2 reviews, run decisions by the orchestrator on the engineer's delegation) A blank `LLM_MAX_TOKENS_FIELD` means `max_tokens` outside compose too (reviewer F5). Negative or overflowing usage counts are 502 `LLM_PROVIDER_ERROR` (reviewer F3). A validator that throws counts as a rejection and its message is dropped (code-gate F1). `FakeLlmClient` mirrors these. Pass 2 added helper tests (`FakeLlmClientTest`, `LlmUsageGuardTest`) and the tests gate was requested again for them.
- **D15** (final review round 2, run decision by the orchestrator on the engineer's delegation) A malformed request is the caller's bug and fails at construction, before any metric or call: `LlmImage` rejects null `bytes` or `mediaType` (`NullPointerException`), and `LlmRequest` copies `images` with `List.copyOf` (a null element is rejected, a null list becomes empty). Before, `HttpLlmClient` threw an unlogged `NullPointerException` (a plain 500) and counted it as `provider_error`. No safety net in `complete()`: with valid records no other unchecked path is left. Undo: drop the checks. Routine.
- **D12** `docs/deployment.md` gets a "## LLM" section: the variables table, the not-configured outcome, the data location (E3) and a list of compatible provider candidates with their gotchas; no choice is made.

Research: one angle, the codebase patterns (exceptions, configuration properties, mail not-configured handling, metrics, test fakes and log capture) plus the compatible providers; the conclusions are in `design.md` "Context".

## Why

Several planned features (#420 and the AI features after it) need a language model. They need one interface, one place for the provider, timeouts, error codes and metrics, and a fake for their tests, before any provider is picked.

## What changes

- New package `com.teachdash.llm`: `LlmClient.complete(LlmRequest)` returning `LlmResponse`, `LlmBadAnswerException`, `LlmProperties`, and one HTTP adapter on `RestClient` speaking OpenAI-compatible chat completions with image parts (R1).
- Timeout, provider failure and validator rejection map to `ApiException` codes; one retry on a validator rejection (R2).
- Not configured answers `LLM_UNAVAILABLE` at once; no request, no effect on health; nothing sensitive in logs or metrics (R3).
- `FakeLlmClient` in test support. `LLM_*` variables in `application.properties`, `.env.example`, `infra/docker-compose.yml` and `docs/deployment.md`.

## Out of scope

- Choosing a provider, any real provider call, account or key; measuring model quality (#436, #438).
- The metered wrapper `MeteredLlmClient` and the per-user budget (#420); any endpoint; a health indicator.
- Streaming, tool calls, provider SDKs, a second adapter.

## Capabilities

- `llm`: ADDED R1-R3 (new capability). Backend only, one layer. Three requirements.

## Impact

- Backend: new package `com.teachdash.llm`; `application.properties`; test support `FakeLlmClient`. No Flyway migration, no new dependency, no endpoint.
- Files: `.env.example`, `infra/docker-compose.yml`, `docs/deployment.md` (append-only edits).
