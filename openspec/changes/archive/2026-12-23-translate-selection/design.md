# Design: translate-selection

## Context

#419 and #420 gave `com.teachdash.llm`: `MeteredLlmClient.complete(LlmRequest(systemText, userText, images, maxOutputTokens, feature, userId, validator))` returning `LlmResponse(answer, inputTokens, outputTokens)`, `LlmProperties.model()` (`""` when unset), the error codes of `llm` R2, R3 and R5, and the test classes `FakeLlmClient` and `LlmLogCapture`. The student view of an item comes from `ItemType.studentView`; `StudentContentRepository.findOpenLesson` is the access rule of the student. Decision numbers below are those of the proposal's Clarifications.

## Goals / Non-Goals

Goals: translate words of an item the caller may read, cheaply and without leaking text. Non-goals: see the proposal's Out of Scope.

## D-1 Classes

In `com.teachdash.translation`:

- `api.TranslationController`: `POST /api/student/courses/{courseId}/lessons/{lessonId}/items/{itemId}/translate` and `POST /api/teacher/courses/{courseId}/lessons/{lessonId}/parts/{partId}/items/{itemId}/translate`; path variables are `UUID` (404 when malformed, before the body), user id from `Principal`; returns `ResponseEntity` with `CacheControl.noStore()`.
- `api.dto.TranslationRequest(String selection, String context)` and `api.dto.TranslationResponse(String translation, String sourceLanguage, String targetLanguage)`; both records override `toString` to carry no text.
- `domain.TranslationWords`: splits and compares words (D-2).
- `domain.TranslationService`: the steps of D-3. **Not** `@Transactional` (decision 6).
- `domain.TranslationCacheKey`: `static byte[] of(String source, String target, String model, String selection, String context)`.
- `domain.TranslationProperties` (prefix `teachdash.translation`): `dailyLimit` 200, `cacheTtl` 30d, `maxOutputTokens` 600, `maxConcurrentCalls` 20, `Map<String, Language(String name)> languages`; `domain.TranslationConfig` enables and checks it (D-6).
- `domain.TranslationCleanupService.run()` and `domain.TranslationCleanupJob`.
- `persistence.TranslationCacheRepository`, `persistence.TranslationUsageRepository` (`JdbcClient`).

Elsewhere:

- `studentcontent`: a query for one item of an open lesson beside `findOpenLesson` (same `lesson_access` join, plus `i.id = :itemId`) and one for the teacher's item (`l.teacher_id`, course, lesson, `p.id`, `i.id`); `StudentLessonService` exposes both with the existing `project` method, so the student view is the same (decision 12). No row gives 404. The course's `target_language` is read with the item.
- `common.ApiException`: `translationLimitReached(long retryAfterSeconds)` (429 `TRANSLATION_LIMIT_REACHED`, the handler writes `Retry-After`); `FieldErrorCodes.NOT_IN_ITEM`; 409 is `ApiException.conflict("TRANSLATION_NOT_APPLICABLE")`.

No security change: `/api/student/**` and `/api/teacher/**` already carry the roles and CSRF. The words `LlmClient` and `HttpLlmClient` do not appear in the new sources, comments included (`LlmClientSourceGuardTest`).

## D-2 Words and matching

- Cleaning (decision 17), one method for the selection, the context and every item string: NFC, then `\p{Cf}` and the variation selectors U+FE00 to U+FE0F, U+E0100 to U+E01EF, U+180B to U+180D and U+180F and the combining grapheme joiner U+034F are removed (decision 23), then every other code point matching `[^\p{L}\p{M}\p{Nd}\p{No}\p{P}\p{Z}\p{Sm}\p{Sc}°№\s]` becomes a space. The result is put in NFC once more, because removing a character between a letter and its mark (`e`, U+00AD, U+0301) can leave a value that is not NFC. Matching, the cache key and the prompt use the cleaned values.
- A word is a match of `[\p{L}\p{M}\p{Nd}]++(?:(?<=[\p{L}\p{M}])['’\-](?=\p{L})[\p{L}\p{M}\p{Nd}]++)*+` on a cleaned value (decision 3): possessive loops over a character class, because a repeated alternation group overflows the stack on a few thousand letters. Words are compared lower-cased with `Locale.ROOT`.
- Body checks, all errors collected, the code priority of `api-errors` R1: missing, null or blank is `REQUIRED`; `selection` over 100 and `context` over 600 `String.length()` of the value as sent is `TOO_LONG`, and such a value is neither cleaned nor split into words; more than 10 or 120 words is `TOO_LONG`; no word after cleaning is `TOO_SHORT` (decision 18). Only when both pass: the selection's words are a contiguous sublist of the context's words, else `NOT_IN_ITEM` on `selection` (decision 2).
- Translatable strings: the item title (`items.title` is optional; a null title is skipped), and every string value of the student view as a JSON tree (`mapper.valueToTree`), at any depth, skipping the whole value of the keys `url`, `provider`, `embedId`, `videoId`, `mode`, `type`, `translationLanguage` (decision 4). Keys are never translatable.
- The context matches when its words are a subsequence of the words of one translatable string. Markdown marks and punctuation are not words; link destinations and named entities such as `&amp;` add words that the subsequence skips (decision 14).

## D-3 One request

1. Body checks (D-2), 400. An unreadable body is 400 `MALFORMED_REQUEST` from the handler.
2. Item lookup, 404.
3. Pair: source is the course's `target_language`, target the reader's `users.native_language`; a missing source or equal codes give 409.
4. Context against the item, 400 `NOT_IN_ITEM` on `context`.
5. Cache: `select translation where key_hash = :key and created_at > :now - :ttl`. A hit returns.
6. Take a place for a provider call with `tryAcquire` on a `Semaphore` of `maxConcurrentCalls` held by the service, else 503 `LLM_UNAVAILABLE` (decision 22). Then reserve a call for the UTC day of the clock, else 429 (D-4). The place is released in a `finally` around the reserve and step 7, so after every outcome.
7. `MeteredLlmClient.complete` with feature `translation`, the caller's id, `maxOutputTokens`, no images and the validator `answer -> length of answer.trim() between 1 and 500`. The prompt (D-5) carries the cleaned selection and context (D-2). A failure of any kind releases the call and is rethrown unchanged: `LLM_LIMIT_REACHED`, `LLM_BUDGET_EXHAUSTED`, `LLM_UNAVAILABLE`, `LLM_TIMEOUT`, `LLM_PROVIDER_ERROR`, `LLM_BAD_ANSWER`, anything unexpected (decisions 5, 6).
8. Upsert the cache row with `answer.trim()`; a `RuntimeException` is logged with the class name only (no exception object or message: a database message can quote the row) and the translation is returned (decision 8).

The adapter rejects a blank reply itself (502 `LLM_PROVIDER_ERROR`, no retry). `trim()` removes control characters that `isBlank()` keeps, which is the "empty only after our trim" case.

A request that reaches step 5 writes one INFO line (decision 19): user id, item id, selection and context word counts, `outcome` (`OK` or the error code) and `cached`. `LlmRequest` and `LlmResponse` are never logged or concatenated (constitution section 5).

## D-4 The call counter (decision 6)

```sql
insert into translation_usage (user_id, day, calls) values (:user, :day, 1)
on conflict (user_id, day) do update set calls = translation_usage.calls + 1
    where translation_usage.calls < :limit
returning calls
```

No row returned means 429. A limit of 0 is refused in code, because the insert path ignores the `where`. Release is `update translation_usage set calls = calls - 1` for the reserved day. Each statement commits on its own. A failing release is logged (ids and exception class) and the original error is thrown. `Retry-After` is the time to the next UTC midnight rounded up to whole seconds, from the `Clock` bean.

## D-5 Prompt and language names

A fixed text in code: the system text asks for a translation of the selection, as used in the context, from `<source name>` into `<target name>`, answering with the translation only; the user text holds the context and the selection, each labelled. Nothing else goes in.

`application.properties` sets `teachdash.translation.languages.<code>.name` for every code of the `languages` table: de German, en English, es Spanish, fr French, it Italian, pl Polish, pt Portuguese, ru Russian, sr Serbian, uk Ukrainian.

## D-6 Configuration (decision 11)

`TranslationConfig` throws at start for `daily-limit < 0`, `cache-ttl <= 0`, `max-output-tokens < 1`, `max-concurrent-calls < 1`, or a code of `LanguageCatalog.all()` whose name is missing or blank; extra names are ignored. Defaults of the four numbers and durations are in code. No environment variable. `application-test.properties` adds `teachdash.translation.cleanup.enabled=false`.

## Cache key and cleanup

The key is the SHA-256 of the five fields source, target, model, selection, context (the last two cleaned as in D-2, so in NFC, case kept), each written as its UTF-8 byte length (4 bytes) and its bytes (decision 8).

The job: `@ConditionalOnProperty(name = "teachdash.translation.cleanup.enabled", havingValue = "true", matchIfMissing = true)`, `@Scheduled(cron = "${teachdash.translation.cleanup.cron:0 30 4 * * *}", zone = "UTC")`. `run()` follows `LlmUsageCleanupService`: `pg_try_advisory_lock(7_203_411_562_004L)`, skip with an INFO line when held, delete `created_at <= now - ttl`, log the count, release the lock (decision 10).

## Migrations (decision 15)

`V39__translation_cache.sql`:

```sql
create table translation_cache (
    key_hash    bytea       primary key,
    translation text        not null,
    created_at  timestamptz not null
);
create index translation_cache_created_at_idx on translation_cache (created_at);
```

`V40__translation_usage.sql`:

```sql
create table translation_usage (
    user_id uuid    not null references users (id) on delete cascade,
    day     date    not null,
    calls   integer not null check (calls >= 0),
    primary key (user_id, day)
);
```

Old usage rows stay (decision 9). No new dependency.

## Test plan

Tests use the real database, `@Import(FakeLlmClient.class)`, `testClock()` and `LlmLogCapture`; counts, cache rows and `llm_usage` rows that set up a state are inserted or read by SQL. `ApiTest.cleanDatabase` truncates every table but `languages`.

- **Unexpected exception:** a `FakeLlmClient` with no scripted outcome throws `IllegalStateException`.
- **Failing writes (R3-S7):** the test adds a trigger that raises on insert into `translation_cache`, and one that raises on update of `translation_usage` only `when (new.calls < old.calls)`, so that the reserve, which updates the same row, still works, and drops them after.
- **Parallel (R3-S2):** the `Parallel` helper of `com.teachdash.support`.
- **Bound (R3-S9):** its own class with `@TestPropertySource` for `teachdash.translation.max-concurrent-calls=2` and `@MockitoSpyBean` on the imported `FakeLlmClient`. The stubbed `complete` signals a semaphore `entered`, awaits a latch `gate` with a timeout and then calls the real method, which plays the script. The test starts two requests on other threads, waits with `entered.tryAcquire(2, timeout)` until both are in the provider, sends the refused and the cached requests on its own thread, and opens the gate. After both held answers arrived, the student at the daily limit sends 2 requests, as many as the bound, which both answer 429: a place kept after a 429 would then turn the next step into 503. Then the other student sends one request without a scripted outcome, which ends in 500 `INTERNAL_ERROR` and counts nothing: this checks that the place is freed after an unexpected exception too (decision 22, "after every outcome"; the scenario itself names only the success, the timeout and the 429). For the two further requests it uses a new gate and again waits for two entries. While these are held, one more new selection answers 503 with no provider request and no counted call, so a place freed twice after an earlier outcome also fails the test. Nothing sleeps. The order of the two held calls is not fixed, so their answers are compared as a set.
- **Limit 0 (R3-S6):** its own class with `@TestPropertySource`.
- **Start and schedule (R2-S7, S9):** the application started again, as `LlmUsageCleanupScheduleTest` does; a row added to `languages` is deleted in `finally`. The default bound of R2-S9 is read as `maxConcurrentCalls` from the JSON tree of the `TranslationProperties` bean of the unchanged start (the application's object mapper), so the test compiles before the property exists.
- **Key (R2-S5, S6):** another source language or model id is checked on `TranslationCacheKey`; that the service passes the right ones is checked by the stored `key_hash`, with `teachdash.llm.model` set to a test value by `@TestPropertySource` (the default in tests is empty).
- **Release day (R3-S3):** `@MockitoSpyBean` on the imported `FakeLlmClient`, which is the `LlmClient` that `MeteredLlmClient` gets; the stubbed `complete` advances `testClock()` past midnight and then calls the real method, which fails as scripted.
- **Metrics (R3-S8):** every tag value of the context's `MeterRegistry`.

`FakeLlmClient` stays unchanged (decision 13).

The shared PostgreSQL test container gets `max_connections=300` (default 100): every cached Spring context keeps its own pool, and this change adds contexts (decision 20).

## Risks / Trade-offs

- Repeated timeouts or provider errors are limited by nothing here (decision 7).
- The bound on concurrent calls (decision 22) is one number for all users: while the provider hangs, one user can fill it and others then get 503 for translations, while the rest of the application keeps working. It holds per application instance.
- With no free place a user over the daily limit gets 503, not 429.
- A crash between reserve and release overcounts by one until midnight; a call in flight that later fails can refuse a parallel one (decision 6).
- Parallel misses of one key may both call and both count (decision 8).
- A cache hit without a configured provider works only while the model id is the same, since it is part of the key.
- Letter entities, or emphasis or an escape inside a word, give `NOT_IN_ITEM` (decision 14). Text over several strings is sent one string at a time by #497 (decision 16).
- #427 must apply its item filter to the two new lookups (decision 12).
- Not testable in CI: translation quality, real latency and timeouts, whether a model obeys "translate only". After deploy the owner checks ten `en` to `ru` and ten `ru` to `en` phrases by hand.
