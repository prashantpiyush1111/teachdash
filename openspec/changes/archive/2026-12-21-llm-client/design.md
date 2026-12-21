# Design

## Context

Research of the codebase (2026-12-21) and of compatible providers:

- `ApiException` has a public `(HttpStatus, String code)` constructor and no subclasses yet; `LlmBadAnswerException` is the first.
- Mail is the pattern for "not configured": a record `@ConfigurationProperties("teachdash.mail")` with `configured()`, a `@PostConstruct` WARN in `MailConfig` (mail R1-S4), a check at call time, no conditional bean, and `management.health.mail.enabled=false` for health. The LLM client copies the first three and needs no health switch because it registers no indicator (proposal D10).
- Micrometer comes with Actuator; counters are created from an injected `MeterRegistry` (the `jobs.finished` style).
- No `RestClient` or JDK `HttpServer` use exists yet. Test fakes are `@Primary @Component` classes in `com.teachdash.support` (`RecordingMailSender`, which is both scanned and imported); log capture is `MailLogCapture` (a logback `ListAppender`), template scenario mail/R3-S6.
- Java 25, Spring Boot 4.1.2, Jackson 3 (`tools.jackson`).

Provider candidates (design record only; none is chosen, E1). Providers that accept OpenAI-style chat completions with `image_url` data URIs: Mistral, Scaleway (EU), Gemini (`/v1beta/openai`), Azure OpenAI in an EU region, OpenAI, OpenRouter. Anthropic's compatibility endpoint is for testing only. Gotchas that shaped the design:

1. Newer OpenAI and reasoning models reject `max_tokens` and want `max_completion_tokens`: the field name is configuration (proposal D4).
2. Reasoning tokens count as output and can exhaust a small limit, giving an empty `content`: an empty answer is `LLM_PROVIDER_ERROR` and its usage is still counted (proposal D5).
3. Azure OpenAI uses the deployment name as `model`, and whether a static key works as a Bearer token is unverified.

## Goals / Non-Goals

Goals: one interface other changes code against; an HTTP adapter that works with any compatible provider by environment variables alone; a fake for tests; fixed error codes; metrics without sensitive data. Non-goals: choosing a provider, real calls, the metering wrapper and budgets (#420), endpoints, a health indicator.

## Decisions

### D1. Interface and records

`com.teachdash.llm`: `LlmClient.complete(LlmRequest)` returns `LlmResponse`. `LlmRequest`: `systemText`, `userText`, `List<LlmImage>` (bytes, media type; may be empty), `maxOutputTokens`, `feature`, `userId` (not used in this change; carried for the per-user budget of #420), `Predicate<String> validator` (nullable). `LlmResponse`: `answer`, `inputTokens`, `outputTokens`. Records, one field per line. The `LlmClient` bean is the HTTP adapter and the only bean of that type; `MeteredLlmClient` of #420 is a separate class and not an `LlmClient` bean.

### D2. Configuration

`LlmProperties` record (proposal D2), enabled with `@EnableConfigurationProperties` in an `LlmConfig` that holds the start-up WARN. `max-tokens-field` is an enum-like value bound from `max_tokens` or `max_completion_tokens`; anything else fails binding (R1-S4). `configured()` is true when base URL, model and key are all non-blank. The adapter checks it first in every call.

### D3. HTTP adapter

`RestClient` built from `LlmProperties` with a `JdkClientHttpRequestFactory`/`SimpleClientHttpRequestFactory` carrying the connect and read timeouts; no logging interceptor, wire logging off. The body is a `Map`/record tree serialised by Jackson 3; images are base64 data URIs. The response is read as a `JsonNode` and `choices[0].message.content`, `usage.prompt_tokens` and `usage.completion_tokens` are checked by hand: content null, missing or blank, or a missing count, is `LLM_PROVIDER_ERROR` (proposal D5). `ResourceAccessException` caused by a `SocketTimeoutException` or `HttpTimeoutException` is `LLM_TIMEOUT`; any other `ResourceAccessException`, any `RestClientResponseException`, any other `RestClientException` (an unreadable or non-JSON 200 body), a `JacksonException` and an `IllegalArgumentException` from a malformed base URL are `LLM_PROVIDER_ERROR` (R2-S10). The base URL has one trailing `/` removed before `/chat/completions` is joined (R1-S9). The exceptions are rethrown as `ApiException` without a cause message, so no provider text reaches the error body or the logs.

### D4. Retry on rejection

After a successful 200, a non-null validator is applied to the answer. On `false` the same request is sent once more; the token counts of both attempts are summed. A second `false` throws `LlmBadAnswerException` (status 502, code `LLM_BAD_ANSWER`) carrying the summed counts. A timeout or provider error on either attempt propagates at once and is not retried; on a retry it replaces the rejection and the first attempt's tokens still go to `llm.tokens` (R2-S11) though the exception does not carry them. A validator that throws counts as a rejection (`false`); its exception and message are dropped, so no part of the answer reaches a log (code-gate F1). `LlmRequest` rejects a null `systemText` or `userText` at construction, copies `images` with `List.copyOf` (a null element is rejected, a null list becomes empty), and `LlmImage` rejects null `bytes` or `mediaType`; a malformed request so fails before any call or metric (proposal D15).

### D5. Metrics

Counter `llm.calls` (tags `feature`, `outcome`) once per `complete` call; counter `llm.tokens` (tags `feature`, `kind`) incremented with the counts of every attempt that the provider reported, including attempts that ended in `LLM_PROVIDER_ERROR` for empty content and rejected attempts. `feature` is a code constant chosen by the caller, never user text.

### D6. Logs

The adapter logs nothing on success. On failure it logs one line at WARN naming outcome, HTTP status and exception class. Prompts, images, answers, key and provider bodies are never passed to a logger, a metric tag or an exception message (constitution section 5). `userId` is not logged or tagged.

### D7. FakeLlmClient

`com.teachdash.support.FakeLlmClient`, in the test source set with `@TestComponent` (or no stereotype), so component scan of the test classpath never picks it up; a test that needs it opts in with `@Import`, and it is `@Primary` then. R3-S3 therefore runs on the real adapter bean. It holds a queue of scripted outcomes (answer with token counts, or an `ApiException`), records every `LlmRequest`, and applies the validator exactly as the adapter does (one retry, summed counts, `LlmBadAnswerException`). A small `FakeLlmClientTest` in the style of `EchoCheckTest` covers it; it has no spec scenario (test support).

### D8. Going to production

Setting `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY` (and `LLM_MAX_TOKENS_FIELD` where the provider needs it) in the server environment is all it takes; `.env.example`, `infra/docker-compose.yml` (empty defaults, the mail style) and `docs/deployment.md` "## LLM" list them. `LLM_API_KEY` is a production secret listed in #8 and never logged (constitution section 4). The deployment doc records the data location as "provider not chosen yet; record its data location when chosen" (proposal E3) and lists the candidates and gotchas above. Constitution section 10 does not apply: the browser never talks to the provider, the backend does.

### D9. Tests

The stub is a `com.sun.net.httpserver.HttpServer` on an ephemeral port in the test, with a handler that records the request and plays a script (status, body, delay). Adapter tests build `HttpLlmClient` by hand with a `LlmProperties`, a `SimpleMeterRegistry` and a logback capture helper modelled on `MailLogCapture`; R3-S3 uses `ApiTest` with and without the properties.

## Flyway migrations

None.

## Dependencies

None added. `RestClient` is in `spring-web`, already on the classpath; the stub uses the JDK. No SDK, because the provider is not chosen and the wire format is small.

## Risks / Trade-offs

- A provider that is "OpenAI compatible" in name may differ in the usage fields or image support; the adapter fails closed with `LLM_PROVIDER_ERROR`. Real behaviour is measured by hand after deploy (#436).
- Counting tokens of failed attempts in metrics makes `llm.tokens` follow the provider's bill, not only the successful answers; intended.
- Model blank counts as not configured (a deviation from the issue's two names, proposal D3).
