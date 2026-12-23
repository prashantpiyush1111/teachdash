## ADDED Requirements

### Requirement: R4 Every provider answer is recorded and the record is kept 90 days
Features SHALL call the model only through the metered client. A call with at least one provider answer (a 200 with valid token counts) SHALL write one `llm_usage` row (user, feature, model, summed tokens, time), whatever its outcome; other calls write none. The answer or error reaches the caller unchanged, also when the write fails. A call without a known user or inside a transaction is refused before the provider. Rows older than 90 days are deleted nightly; a user's rows go with the user.

#### Scenario: llm/R4-S1 An answered call writes one row and returns the answer
- **GIVEN** teacher A, the model `test-model`, the clock at `2030-03-15T10:00:00Z`, and a provider answering `Hello` with 120 input and 7 output tokens
- **WHEN** the metered client is called for A with feature `import`, then with no feature, then with a feature of 300 characters
- **THEN** each call returns `Hello` with 120 and 7 tokens and writes exactly one row with A, the model `test-model`, 120 input, 7 output, `created_at` `2030-03-15T10:00:00Z` and the feature `import`, `unknown` and the 300 characters

#### Scenario: llm/R4-S2 Two attempts give one row with the summed tokens
- **GIVEN** teacher A, a validator that accepts only `good`, and a provider answering `bad` with 100 and 10 tokens then `good` with 110 and 12, and for a second call `bad` then `good` each with 2147483647 input and 1 output tokens
- **WHEN** the metered client is called twice for A
- **THEN** the first call returns `good` and writes one row with 210 input and 22 output tokens, and the second returns 2147483647 input tokens (the sum is capped, not overflowed) and writes one row with 2147483647 input and 2 output

#### Scenario: llm/R4-S3 LLM_BAD_ANSWER writes a row and stays LLM_BAD_ANSWER
- **GIVEN** teacher A, a validator that rejects every answer, and a provider answering `bad` with 100 and 10 tokens twice
- **WHEN** the metered client is called for A
- **THEN** it throws 502 `LLM_BAD_ANSWER` carrying 200 input and 20 output tokens, and one row holds 200 and 20

#### Scenario: llm/R4-S4 A failure on the retry keeps its code and the answered tokens are recorded
- **GIVEN** teacher A, a validator that rejects `bad`, and a provider answering `bad` with 100 and 10 tokens and then, one case each, a delay past the read timeout, a 503, and a 200 with blank content and usage 50 and 40
- **WHEN** the metered client is called for A once per case
- **THEN** the calls throw 504 `LLM_TIMEOUT`, 502 `LLM_PROVIDER_ERROR` and 502 `LLM_PROVIDER_ERROR`, and each writes one row: 100 and 10, 100 and 10, and 150 and 50

#### Scenario: llm/R4-S5 A 200 answer with usage but blank content writes a row
- **GIVEN** teacher A and a provider answering 200 with blank content and usage 50 and 40
- **WHEN** the metered client is called for A
- **THEN** it throws 502 `LLM_PROVIDER_ERROR` and one row holds 50 input and 40 output tokens

#### Scenario: llm/R4-S6 A call without an answer writes nothing
- **GIVEN** teacher A and, one case each, a client that is not configured, a provider delaying past the read timeout, one answering 503, and one answering 200 with content and no usage
- **WHEN** the metered client is called for A once per case
- **THEN** the calls throw `LLM_UNAVAILABLE`, `LLM_TIMEOUT`, `LLM_PROVIDER_ERROR` and `LLM_PROVIDER_ERROR`, and `llm_usage` is empty

#### Scenario: llm/R4-S7 A failed write keeps the answer or the original error
- **GIVEN** log output captured, teachers A and B, the key `key-secret-3`, the prompt `user-secret-2`, and A deleted while the call runs, so the row cannot be written; then B deleted the same way during a call whose answers are all rejected
- **WHEN** the metered client is called for each
- **THEN** A's call returns `answer-secret-4`, B's call throws 502 `LLM_BAD_ANSWER`, no row exists, and each call logged one ERROR line with the user ID, the token counts and the exception class that holds neither `user-secret-2`, `answer-secret-4` nor `key-secret-3`

#### Scenario: llm/R4-S8 No database connection is held during the provider call, and a caller's transaction is refused
- **GIVEN** teacher A, a provider answering `Hello`, and a validator that records the number of active pool connections while the call runs
- **WHEN** the metered client is called for A outside a transaction, then inside an open transaction
- **THEN** the first call saw no connection held and returns the answer; the second throws an `IllegalStateException`, the provider got no second request and there is still one row

#### Scenario: llm/R4-S9 A call without a known user is refused before the provider
- **GIVEN** a provider counting requests, and a client that is not configured
- **WHEN** each client's metered client is called with a null user ID and with an ID that no user has
- **THEN** each call throws an `IllegalArgumentException`, not `LLM_UNAVAILABLE`, the provider got no request and nothing is written

#### Scenario: llm/R4-S10 Rows older than 90 days are deleted and a user's rows go with the user
- **GIVEN** teacher A with rows created exactly 90 days before the clock, 90 days and 1 millisecond before it, and one hour before it, and teacher B with one new row
- **WHEN** the usage cleanup runs, and then B is deleted
- **THEN** after the run only the row older than 90 days is gone, and after the deletion B's row is gone and A's two rows stay

#### Scenario: llm/R4-S11 The cleanup runs at 04:00 UTC and can be disabled
- **GIVEN** the application started with `teachdash.llm.usage-cleanup.enabled=true` and no cron, then with the cron `0 30 5 * * *`, then with `enabled=false`
- **WHEN** its scheduled tasks are read
- **THEN** the first has one usage cleanup task with `0 0 4 * * *` in UTC, the second has `0 30 5 * * *` in UTC, and the third has none

#### Scenario: llm/R4-S12 The cleanup is skipped while another run holds the lock
- **GIVEN** a row 91 days old and another database session holding the usage cleanup's advisory lock
- **WHEN** the cleanup runs, then the lock is released and it runs again
- **THEN** the first run leaves the row, the second deletes it, and no advisory lock is left

#### Scenario: llm/R4-S13 Only the llm package can reach the unmetered client
- **GIVEN** the backend's production sources and the started application
- **WHEN** the sources outside the `llm` package and the client beans are inspected
- **THEN** no such source names `LlmClient` or `HttpLlmClient`, the metered client is not an `LlmClient`, and the context still has exactly one `LlmClient` bean

### Requirement: R5 Daily token limits per user and for all users stop a call before the provider
A teacher or student at or over their role's limit of the UTC day's tokens SHALL get 429 `LLM_LIMIT_REACHED` with `Retry-After` in seconds, rounded up, to UTC midnight; the admin has no user limit. Then a sum over all users at or over the global cap gives 503 `LLM_BUDGET_EXHAUSTED`. These and R4's caller checks precede `LLM_UNAVAILABLE`. A refused call reaches no provider and writes nothing. A limit of 0 refuses all calls; a negative one stops the start. `active` is the caller's check.

#### Scenario: llm/R5-S1 A user at or over the limit gets 429 with the seconds to midnight
- **GIVEN** the teacher limit 200000, teacher A with 150000 input and 50000 output tokens today, teacher B with 200001, and the clock at `2030-03-15T10:00:00Z`
- **WHEN** A and B call the metered client, and A calls again at `2030-03-15T10:00:00.500Z` and at `2030-03-15T23:59:59.500Z`
- **THEN** each call throws 429 `LLM_LIMIT_REACHED` with `Retry-After` 50400, 50400, 50400 and 1, the provider got no request and no row is added

#### Scenario: llm/R5-S2 A call started below the limit may end above it
- **GIVEN** the teacher limit 200000, teacher A with 199999 tokens today, and a provider answering with 500 and 100 tokens
- **WHEN** A calls, a second call of A starts while the first still runs, and A calls a third time after both
- **THEN** the first two return their answers and write their rows, A's sum is 201199, and the third throws 429 `LLM_LIMIT_REACHED`

#### Scenario: llm/R5-S3 The limit follows the role and counts only the caller's rows
- **GIVEN** the teacher limit 200000 and the student limit 100000, teacher A and student S with 100000 tokens today each, and teacher B with 200000
- **WHEN** A and S call the metered client
- **THEN** S gets 429 `LLM_LIMIT_REACHED` and A's call reaches the provider, B's rows not counting for A

#### Scenario: llm/R5-S4 The global cap gives 503 without Retry-After
- **GIVEN** the global cap 10000000, and teacher A with no rows while other users' rows today sum to 9999999, then to 10000000
- **WHEN** A calls the metered client in each state
- **THEN** the first call reaches the provider; in the second state the call throws 503 `LLM_BUDGET_EXHAUSTED` with no `Retry-After`, without a provider request or a new row

#### Scenario: llm/R5-S5 The admin has no user limit but counts for and obeys the global cap
- **GIVEN** the default limits and an admin with 5000000 tokens today
- **WHEN** the admin calls; then, with the admin's rows raised to 10000000, the admin and a teacher with no rows call
- **THEN** the first call reaches the provider and writes a row for the admin, and both later calls throw 503 `LLM_BUDGET_EXHAUSTED`

#### Scenario: llm/R5-S6 The user limit is answered before the global cap and before an unconfigured provider
- **GIVEN** teacher A at the user limit and, one case each, the global cap also reached, and a provider that is not configured
- **WHEN** A calls the metered client in each case
- **THEN** both calls throw 429 `LLM_LIMIT_REACHED`, not `LLM_BUDGET_EXHAUSTED` or `LLM_UNAVAILABLE`

#### Scenario: llm/R5-S7 The UTC day resets both limits and a row belongs to the day it was recorded
- **GIVEN** teacher A with 200000 tokens recorded at `2030-03-15T23:59:00Z`, other users' rows on that day that fill the global cap, teacher B with no rows, and teacher C with one row of 200000 tokens created at exactly `2030-03-16T00:00:00.000Z`
- **WHEN** A, B and C call at `2030-03-15T23:59:59Z` and again at `2030-03-16T00:00:00Z`; B then makes a call that starts at `2030-03-16T23:59:59Z` and is answered with 200000 tokens at `2030-03-17T00:00:01Z`, and calls once more
- **THEN** on the 15th A gets 429 and B and C get 503; on the 16th the calls of A and B reach the provider and C gets 429; the long call's row has `created_at` `2030-03-17T00:00:01Z`, and B's last call gets 429 because that row counts for the 17th

#### Scenario: llm/R5-S8 A limit of 0 refuses every call
- **GIVEN** no usage rows, and the teacher and student limits 0 with the default global cap, then default user limits with the global cap 0
- **WHEN** a teacher, a student and an admin call the metered client
- **THEN** in the first setting the teacher and the student get 429 and the admin's call reaches the provider; in the second all three get 503 `LLM_BUDGET_EXHAUSTED`

#### Scenario: llm/R5-S9 The limits default, follow the environment and reject negative values
- **GIVEN** the application's configuration with `LLM_DAILY_TOKENS_TEACHER`, `LLM_DAILY_TOKENS_STUDENT` and `LLM_GLOBAL_DAILY_TOKENS` unset, then each set to an empty string, then 5, 6 and 7, then one at a time -1
- **WHEN** it is started
- **THEN** unset and empty give 200000, 100000 and 10000000, the set values give 5, 6 and 7, and each -1 stops the start

#### Scenario: llm/R5-S10 Sums above the 32-bit range are compared exactly
- **GIVEN** the teacher limit 5000000000, the global cap 6000000000 and teacher A with 4294967294 tokens today
- **WHEN** A calls, and calls again after rows bring A's sum to exactly 5000000000
- **THEN** the first call reaches the provider and the second throws 429 `LLM_LIMIT_REACHED`

### Requirement: R6 A signed-in user reads their own usage for today
`GET /api/llm/usage` SHALL answer any signed-in role with `{day, usedTokens, limitTokens}`: the current UTC day, the caller's own input plus output tokens recorded on it, and their daily limit, `null` for the admin. No other user's rows are counted or returned. The numbers are JSON integers. It answers also when a limit is reached, and without a session it answers 401.

#### Scenario: llm/R6-S1 A teacher and a student see only their own usage of today
- **GIVEN** the clock at 12:00 UTC on day D, teacher A with rows of 100 and 20 and of 30 and 5 tokens on D and a row on D-1 at 23:59:59.999, teacher B with rows on D, and student S with a row of 7 and 3 on D
- **WHEN** A and S each call `GET /api/llm/usage`
- **THEN** A gets 200 `{"day": "D", "usedTokens": 155, "limitTokens": 200000}` and S gets `usedTokens` 10 and `limitTokens` 100000

#### Scenario: llm/R6-S2 The admin sees their own usage and no limit
- **GIVEN** an admin with a row of 30 and 10 tokens today and a teacher with rows today
- **WHEN** the admin calls `GET /api/llm/usage`
- **THEN** the answer is 200 with `usedTokens` 40 and a `limitTokens` field that is `null`

#### Scenario: llm/R6-S3 No usage is 0, and no session is 401
- **GIVEN** a teacher with no rows and another user with rows today
- **WHEN** `GET /api/llm/usage` is called by that teacher and without a session
- **THEN** the teacher gets 200 with `usedTokens` 0 and `limitTokens` 200000, and the call without a session gets 401

#### Scenario: llm/R6-S4 Usage over the limit is still reported in full
- **GIVEN** teacher A with rows today summing to 3000000000 input and 2000000000 output tokens, over the user limit and the global cap
- **WHEN** A calls `GET /api/llm/usage`
- **THEN** the answer is 200 with `usedTokens` 5000000000 and `limitTokens` 200000, both written as JSON integers
