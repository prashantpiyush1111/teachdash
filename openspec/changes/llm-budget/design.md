# Design: llm-budget

## Context

#419 gave `com.teachdash.llm`: `LlmClient`, the adapter `HttpLlmClient`, `LlmRequest` (nullable `feature` and `userId`), `LlmBadAnswerException` (carries tokens) and `LlmProperties` (holds the model). Nothing calls it yet. Decision numbers below are those of the proposal's Clarifications.

## Goals / Non-Goals

Goals: record every answered call, stop calls over a daily limit, show own usage. Non-goals: see the proposal's Out of Scope.

## D-1 Classes and signatures

In `com.teachdash.llm` (beside `LlmClient`):

- `MeteredLlmClient` (`@Component`, public, does **not** implement `LlmClient`):
  `MeteredLlmClient(LlmClient client, LlmProperties properties, LlmUsageService usage)`, `LlmResponse complete(LlmRequest request)`.
- `LlmAnsweredException extends ApiException`: `LlmAnsweredException(HttpStatus status, String code, int inputTokens, int outputTokens)`, `int inputTokens()`, `int outputTokens()`. "The call failed after at least one answer."
- `LlmBadAnswerException extends LlmAnsweredException`, constructor and accessors as before.

`llm.domain`:

- `LlmLimitProperties`, a second record on the prefix `teachdash.llm` (so `LlmProperties`, built by the #419 tests, keeps its six components):
  `record LlmLimitProperties(@DefaultValue DailyTokens dailyTokens, @DefaultValue("10000000") Long globalDailyTokens)`, `record DailyTokens(@DefaultValue("200000") Long teacher, @DefaultValue("100000") Long student)`; a negative value throws `IllegalArgumentException`.
- `LlmUsageConfig` enables `LlmLimitProperties`.
- `LlmLimits` (`@Component`): `OptionalLong dailyTokens(User user)`, empty for the admin. #462 changes only this.
- `LlmUsageService`: `LlmUsageService(LlmUsageRepository usage, UserRepository users, LlmLimits limits, LlmLimitProperties properties, Clock clock)`;
  `User check(UUID userId)` (decisions 5, 10, 2), `void record(UUID userId, String feature, String model, int inputTokens, int outputTokens)`, `UsageToday today(UUID userId)` with `record UsageToday(LocalDate day, long usedTokens, Long limitTokens)`.
- `LlmUsageCleanupService.run()` and `LlmUsageCleanupJob` (`@ConditionalOnProperty(name = "teachdash.llm.usage-cleanup.enabled", havingValue = "true", matchIfMissing = true)`, `@Scheduled(cron = "${teachdash.llm.usage-cleanup.cron:0 0 4 * * *}", zone = "UTC")`).

`llm.persistence.LlmUsageRepository` (`JdbcClient`): `insert(...)`, `long sumForUser(UUID userId, Instant from, Instant to)`, `long sumAll(Instant from, Instant to)`, `int deleteCreatedBefore(Instant cutoff)`.

`llm.api.LlmUsageController`: `GET /api/llm/usage`, user ID from `Authentication.getName()`, returns `llm.api.dto.LlmUsageResponse(LocalDate day, long usedTokens, Long limitTokens)`; the `null` limit is written, not omitted. No security change.

`common.ApiException`: factory `llmLimitReached(long retryAfterSeconds)` (429 `LLM_LIMIT_REACHED`; the existing handler writes `Retry-After`) and `llmBudgetExhausted()` (503 `LLM_BUDGET_EXHAUSTED`).

## D-2 One metered call

1. `usage.check(userId)`: if `TransactionSynchronizationManager.isActualTransactionActive()`, throw `IllegalStateException`; a null or unknown `userId` throws `IllegalArgumentException`; then the user's sum against `LlmLimits` (429), then the global sum against the cap (503). `Retry-After` is the time to the next UTC midnight rounded up to whole seconds, at least 1.
2. `client.complete(request)`, outside any transaction; each repository call above is its own autocommit statement, so no connection is held.
3. On a response, or on `LlmAnsweredException`, `usage.record(...)` with `feature` (`unknown` when null) and `properties.model()`; then return the response or rethrow the same exception. Any other exception passes through unrecorded.
4. `record` catches `RuntimeException` and logs one ERROR line: user ID, input and output tokens, exception class name. It passes neither the exception object nor its message to the logger (decision 4, constitution section 5).

The sums are `coalesce(sum(input_tokens + output_tokens), 0)::bigint` over `created_at >= :from and created_at < :to`, where `from` is 00:00 UTC of the clock's day and `to` the next one.

## D-3 The adapter keeps the tokens (decision 1)

`LlmFailure` gets an optional pair of counts. `send` sets it for a 200 with valid usage and blank content. `attempt` adds the first attempt's counts when the second `send` fails, with or without counts of its own. `complete` throws `LlmAnsweredException` when the failure has counts, else the plain `ApiException` as now. Status, code, log line, `llm.calls` and `llm.tokens` do not change. Both sums of two attempts become `(int) Math.min((long) a + b, Integer.MAX_VALUE)` (decision 11).

## D-4 Test fake

`FakeLlmClient` follows the adapter:

- a scripted error on the retry after a rejection is rethrown as `LlmAnsweredException` with the same status and code and the first attempt's tokens;
- new `willFail(ApiException error, int inputTokens, int outputTokens)`: an attempt that was answered and failed; its counts are added to an earlier attempt's;
- a blank answer throws `LlmAnsweredException` with its counts; negative counts stay a plain error;
- the sums are capped as in D-3.

`willFail(ApiException)` on the first attempt still throws the very same object.

## Migration

`V37__llm_usage.sql` (the number is checked again before the merge):

```sql
create table llm_usage (
    id            uuid        primary key,
    user_id       uuid        not null references users (id) on delete cascade,
    feature       text        not null,
    model         text        not null,
    input_tokens  bigint      not null check (input_tokens >= 0),
    output_tokens bigint      not null check (output_tokens >= 0),
    created_at    timestamptz not null
);
create index llm_usage_user_id_created_at_idx on llm_usage (user_id, created_at);
create index llm_usage_created_at_idx on llm_usage (created_at);
```

## Cleanup

`run()` takes `pg_try_advisory_lock(7_203_411_562_003L)` on its own connection, skips with an INFO line when another run holds it, deletes `created_at < now - 90 days` in one statement, logs the number of rows and releases the lock as `MediaCleanupService` does (a connection that cannot release it is aborted). 90 days is a constant.

## Configuration (decision 13)

`application.properties`:

```
teachdash.llm.daily-tokens.teacher=${LLM_DAILY_TOKENS_TEACHER:}
teachdash.llm.daily-tokens.student=${LLM_DAILY_TOKENS_STUDENT:}
teachdash.llm.global-daily-tokens=${LLM_GLOBAL_DAILY_TOKENS:}
```

An empty value binds to nothing, so the `@DefaultValue` of the record applies; the defaults live in one place. `infra/docker-compose.yml` passes each as `${NAME:-}`; `.env.example` and `docs/deployment.md` list them. `application-test.properties` adds `teachdash.llm.usage-cleanup.enabled=false`. No new dependency.

## Test plan

Tests use the real database. R4 and R5 need no extra application context: they build `MeteredLlmClient` by hand from a client and an autowired or hand-built `LlmUsageService` (hand-built for other limits). Rows that set up a state are inserted by SQL.

- **Provider behaviour (R4):** the real `HttpLlmClient` against a `StubLlmServer` with the 200 ms read timeout of `LlmTestData`, so D-3 is tested, not the fake. R5 uses `FakeLlmClient` (its `requests()` proves the provider was not called), except the unconfigured case of R5-S6.
- **Clock:** `MutableClock` has only `advance` and `reset`; a test sets a time with `advance(Duration.between(clock.instant(), target))`. R6 moves it to 12:00 UTC of the current day, so no test depends on the real midnight.
- **While the call runs** (R4-S7, S8, R5-S2, S7): the request's validator runs inside `complete`, between the provider's answer and the write. It deletes the user, advances the clock, makes the nested call or reads the pool.
- **No connection held:** the validator checks `TransactionSynchronizationManager.getResourceMap()` is empty and waits up to 2 s for `HikariDataSource.getHikariPoolMXBean().getActiveConnections()` to be 0 (the wait absorbs a background task; a connection held by the call never returns).
- **Held lock:** a second connection takes `pg_advisory_lock(7203411562003)` and releases it, as `ImportCleanupTest` does; the count of advisory locks is read from `pg_locks`.
- **Schedule:** `ScheduledTaskHolder` of an application started with each property set, as `ImportCleanupScheduleTest` does.
- **Configuration (R5-S9):** an application context runner that loads `application.properties` and `LlmUsageConfig`.
- **Source guard (R4-S13):** reads `src/main/java` and matches the whole words `LlmClient` and `HttpLlmClient`.

Unchanged: every test of #419 (`llm/*Test`, `FakeLlmClientTest` and the support classes `LlmTestData`, `StubLlmServer`, `LlmLogCapture`). Only `FakeLlmClient` itself is extended.

## Risks / Trade-offs

- Concurrent calls can overshoot both limits by the calls in flight (decision 9).
- A failed write under-counts usage; the ERROR line and `llm.tokens` show it (decision 4).
- The global sum reads all rows of the day; `created_at` is indexed and a day's rows are few at this scale.
