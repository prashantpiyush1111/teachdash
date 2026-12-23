# Proposal: llm-budget

## Clarifications

Issue #420. The run is unattended; every gate and question is delegated to the main agent. The issue fixes the table, `MeteredLlmClient`, the limit properties, `LlmLimits.dailyTokens(User)`, the codes `LLM_LIMIT_REACHED` and `LLM_BUDGET_EXHAUSTED`, `GET /api/llm/usage`, the 90-day retention and the range `llm` R4-R6.

Each decision below is **decided by the main agent on the engineer's delegation**:

1. **Tokens of a failed call are recorded.** `HttpLlmClient` of #419 throws a plain error, with no tokens, when the first answer is rejected and the retry fails, or when a 200 has usage but blank content. It now throws a failure that carries the tokens, with the same codes, statuses, log lines and counters. Reason: the issue wants a row for every call with at least one answer (a provider answer is a 200 with valid token counts), and `llm.tokens` already counts these tokens.
2. **User limit first (429), then global cap (503)**, both before the provider call; 503 has no `Retry-After`. Reason: the user's own limit is the more specific answer and has a known reset; no retry time is promised for the shared budget.
3. **Admin:** rows are written and count in the global sum; no user limit; the global cap still refuses the admin. Reason: the cap guards the cost. The issue's "the admin is not metered" means the user limit.
4. **A failed usage write** never loses the answer nor replaces the original error; an ERROR log line without prompt or answer. A user deleted during the call is the same case. Reason: the tokens are already spent, and the record is less important than the result.
5. **No transaction during the provider call**; a caller's active transaction is a programming error, refused before the provider. Reason: a call can take a minute and must not hold a database connection.
6. **Limit 0** means nobody may call; a **negative** value stops the start; sums are 64-bit. Reason: 0 is a simple off switch, a negative value is a typo, and the global cap can exceed 32 bits.
7. **`created_at`** is the injected clock when the call is recorded (after it); the day is the clock's UTC day. Reason: one clock that tests can move.
8. **An extra index on `created_at`.** Reason: the global sum and the retention delete do not filter by user.
9. **Concurrent calls may both pass**; the overshoot is accepted. Reason: tokens are known only afterwards, and reservations would add state the issue does not ask for.
10. **The charged user is `LlmRequest.userId`**, loaded from `users`; a null or unknown ID is a programming error, refused before the provider. Reason: one source of truth, no second parameter.
11. **A null `feature` is stored as `unknown`** (as in the counters); `feature` and `model` are `text` without a length limit; token columns are `bigint` checked `>= 0`; the `int` sum of two attempts is capped at `Integer.MAX_VALUE`. Reason: a long name or a huge count must not lose a row or turn negative.
12. **A guard test** scans the production sources: only the `llm` package may name `LlmClient` or `HttpLlmClient`. Reason: an unmetered call would bypass both limits.
13. **The three limits are environment variables** `LLM_DAILY_TOKENS_TEACHER`, `LLM_DAILY_TOKENS_STUDENT` and `LLM_GLOBAL_DAILY_TOKENS`; an empty value does not break the start. Reason: else the owner cannot change them on the server without a build.
14. **Retention:** one delete of rows with `created_at` before now minus 90 days, cron 04:00 UTC, advisory lock `7_203_411_562_003`, properties `teachdash.llm.usage-cleanup.enabled` and `.cron`, disabled in the test profile; 90 days is a constant. Reason: the pattern of the other cleanups.
15. **No frontend text** for the new codes. Reason: no feature calls the model yet; the feature issues add it.
16. **No request to a real provider**; tests use `FakeLlmClient` or `StubLlmServer` on localhost; no default base URL, model or key. Reason: no cost and no secret in the project.
17. **Limits are checked before the "not configured" answer** of #419, so a user over the limit gets 429 also then. Reason: the limit check does not depend on the adapter's state.
18. **`active` is not checked by `MeteredLlmClient`** (spec-critic finding F1): metering is not access control. A signed-in request of a deactivated user already gets 401; a background caller (a queued job) must check the user before it calls, and the Javadoc of the seam says so. Undo: one check in `LlmUsageService.check`.
19. **Test changes after the tests approval** (code reviews; no approved assertion is weakened or removed): a method in `LlmUsageRecordTest` for the token cap of a failed retry; a start without the `enabled` property in `LlmUsageCleanupScheduleTest`, because production relies on that default; the usage cleanup switched off in `application-test.properties` (design "Configuration") and in the four existing tests that start an application without the test profile and already switch off the media and import cleanups. Reason: the reviews found these gaps. All of them are in one commit, so the tests gate is requested again for that commit alone.
20. **`FakeLlmClient` stays unchanged** (code review F3): it drops the tokens of an answered call that fails, unlike the adapter. The first feature that tests such a call with the metered client aligns it (#436). Reason: no test of this change needs it, and the approved design keeps it unchanged.

Research (one angle, code facts, decided by the main agent on the engineer's delegation): no production code calls `LlmClient` yet and `HttpLlmClient` is its only bean; `FakeLlmClient` is a test component that throws scripted errors without tokens; `ApiException.rateLimited` is tied to `RATE_LIMITED`, so a new factory is needed; the frontend shows a generic text for unknown codes; advisory lock `..._003` and migration V37 are free; no production code deletes users; `anyRequest().authenticated()` already covers the new endpoint.

## Why

LLM calls cost money per token. Before any feature calls the model (#436 and later), each answer has to be recorded and each user and the platform need a daily ceiling.

## What Changes

- Table `llm_usage` (V37) and `MeteredLlmClient`, the only way for feature code to call the model.
- Daily token limits per teacher and student and one global cap, with the errors `LLM_LIMIT_REACHED` (429) and `LLM_BUDGET_EXHAUSTED` (503).
- `GET /api/llm/usage` for the caller's own usage of today.
- A nightly cleanup of rows older than 90 days.
- The adapter of #419 keeps the token counts of failed calls that were answered; codes and responses do not change.
- Three optional environment variables for the limits.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `llm`: ADDED R4 (usage records and retention), R5 (daily limits), R6 (own usage). R1-R3 are unchanged; for the metered client the checks of R5 come before the `LLM_UNAVAILABLE` of R3.

## Impact

- Backend: `com.teachdash.llm`, `com.teachdash.common.ApiException`, migration V37, `application.properties`.
- Deployment: `infra/docker-compose.yml`, `.env.example`, `docs/deployment.md`.
- No new dependency, no external service, no frontend change.

## Out of Scope

Any feature that calls the model (#436 and later, with their own limits such as the 200 translations a day); limits from a plan tier (#462); a screen for usage (#517); an admin usage endpoint (spend is read from the counters of #419, #10); frontend texts for the new codes; reserving tokens before a call.
