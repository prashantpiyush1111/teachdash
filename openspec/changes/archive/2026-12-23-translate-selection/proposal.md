# Proposal: translate-selection

## Clarifications

Issue #436. The run is unattended; every gate and question is delegated to the main agent. The issue fixes the two endpoints, the body and answer, what is translatable, the word rules, the language pair, the cache, the daily limit, the use of the `llm` client of #419 and #420 and the range `translation` R1-R3.

Each decision below is **decided by the main agent on the engineer's delegation**; each takes the option easiest to undo.

1. **Check order is the platform's real one** (deviation from the issue): CSRF 403 comes before the session 401 and the role 403; then malformed id 404, body 400, access 404, language rule 409, context against the item 400 `NOT_IN_ITEM`, cache, bound on concurrent provider calls 503 `LLM_UNAVAILABLE`, daily limit 429, budget 429/503, provider 502/503/504. Reason: `accounts` R27 puts CSRF first; no filter is reordered.
2. **Two `NOT_IN_ITEM` checks.** A selection that is not a contiguous run of the context words gives `{field: selection, code: NOT_IN_ITEM}` as a body check, before the item lookup. A context that is not in one string of the item gives `{field: context, code: NOT_IN_ITEM}` after access and after the language rule (409 holds for any selection). Reason: the first needs no item; the second must not tell anything about an item the caller cannot read.
3. **A word also keeps combining marks** (`\p{M}`) (deviation from the issue, which says letters or digits). Reason: Russian stress marks (U+0301) have no NFC form and would split a word in two.
4. **`translationLanguage`** (the language code in the wordlist student view) **joins the excluded keys** (deviation from the issue). Reason: it is a technical value like the listed ones. `words[].translation` stays translatable, as the issue's rule says.
5. **A blank provider reply is 502 `LLM_PROVIDER_ERROR` with no retry** (deviation from the issue, which expected `LLM_BAD_ANSWER`), as `llm` R2 already says. A reply over 500 after trim, or empty only after our trim, is rejected by the validator: one retry, then 502 `LLM_BAD_ANSWER`. Reason: no change to `llm`.
6. **The call counter** reserves before the call, in its own committed statement that increments only below the limit, and releases on the reserved day on every failed outcome (budget refusals, all provider failures, `LLM_BAD_ANSWER`, unexpected exceptions). A failing release is logged and never hides the original error. A crash in between overcounts by one until midnight; a call in flight that later fails may refuse a parallel one. A limit of 0 refuses every provider call. The service is not transactional. Reason: parallel requests never exceed the limit, and `MeteredLlmClient` refuses a caller's transaction.
7. **Repeated timeouts are limited by nothing in this change** (they record no tokens either). Reason: it follows from the issue's rule that failures do not count, accepted as written there.
8. **Cache.** The key encoding is unambiguous (length-prefixed fields); NFC, case kept. A hit needs no provider and no limit. The write is an upsert (it refreshes an expired row). A failed cache write is logged without text and the translation is still returned. Parallel misses of one key may both call and both count. Read and cleanup use the same expiry rule (age of the TTL or more is a miss). Reason: two different requests must not share a key, and the cache is only an optimisation.
9. **Old `translation_usage` rows are kept** (one small row per user and day) and go with the user; the nightly job deletes only expired cache rows. Reason: the rows are small and no one asked for retention.
10. **The job** runs at 04:30 UTC with advisory lock `7_203_411_562_004`, properties `teachdash.translation.cleanup.enabled` and `.cron`; it is off in the test profile, and tests that boot without that profile switch it off too. Reason: the pattern of the LLM usage cleanup.
11. **Properties** have defaults in code or in `application.properties`; no new environment variable. The start fails for a daily limit below 0, a cache TTL of 0 or less, a maximum of output tokens below 1, or a missing or blank language name for a code of the `languages` table (read through `LanguageCatalog`). Extra names are ignored. Reason: a typo must not surface at the first request.
12. **Item lookups.** The student lookup is one new query beside `findOpenLesson` with the same projection to the student view; the teacher lookup is scoped by teacher, course, lesson, part and item and gives the same student view. `student-content` R3 has no item filter today (#427 is open), so #427 must cover this lookup too. Reason: one student view, no second rule.
13. **`FakeLlmClient` is not changed.** Reason: no scenario checks usage rows of a retry that fails after a rejected answer, or of a blank answer with tokens, and a twice-rejected answer already carries its tokens in the fake.
14. **Known limits of the Markdown comparison:** letter entities (`caf&eacute;`), and emphasis or an escape inside a word, give `NOT_IN_ITEM`. No server-side rendering. Reason: the comparison stays on words.
15. **Migrations** `V39` (`translation_cache`) and `V40` (`translation_usage`), compared with `main` again before the code gate. Reason: the latest on `main` is `V38`.
16. **Text shown over several strings** (gap-fill, word box and dropdown segments, reorder units, matching cells) must be sent one string at a time: #497 builds `context` so, and strips the hidden "opens in a new tab" text of links. Reason: the context must lie in one translatable string.
17. **Cleaning before anything is compared or sent.** `selection`, `context` and the item strings are cleaned the same way before matching, keying and sending: NFC, then a format character (`\p{Cf}`) or a variation selector or grapheme joiner (decision 23) is removed and any other code point outside letters, marks, digits and other numbers (such as `½`), punctuation, separators, whitespace, math or currency signs, `°` and `№` becomes a space. The result is put in NFC once more (found in the tests phase; decided by the main agent on the engineer's delegation): the spec compares and sends words in NFC, and a removed character can stand between a letter and its mark. Length limits count the value as sent. Reason: the check compares words only, so invisible characters (such as Unicode tag characters) or symbols would otherwise carry text to the provider, against "only the item's own words reach it".
18. **No word and over-long values.** A selection or context with no word is `TOO_SHORT`. An over-long value is `TOO_LONG` and its words are not counted.
19. **The one INFO log line** is written for requests that reach the cache step.
20. **More connections for the test database** (tests phase; decided by the main agent on the engineer's delegation): the shared test container allows 300 connections instead of 100. Reason: one full run of the tests failed 5 import tests with `too many clients already`, and this change adds Spring contexts, each with its own pool. No assertion changes.
21. **A wrong number in an approved test** (code phase; decided by the main agent on the engineer's delegation): `TranslationLimitTest` for R3-S8 expected 8 context words in the log line, but its context "zebraword quokka lives here by the river" has 7. The test now expects 7. Reason: the spec asks for the real word count. The THEN and the existing assertions stay; after review finding F9 the test also reads the log line of a 429, a provider failure and an internal error.
22. **At most a set number of provider calls for translations run at once** (code gate finding F1; decided by the main agent on the engineer's delegation): property `teachdash.translation.max-concurrent-calls`, default 20, well below Tomcat's 200 request threads. The place is taken after the cache miss and before the daily call is reserved, without waiting. With no free place the answer is 503 `LLM_UNAVAILABLE` at once: no provider request, no counted call, nothing cached. The place is freed after every outcome, failures included. A cache hit needs no place. The start fails for a value below 1. The refusal writes the usual INFO line with `outcome` `LLM_UNAVAILABLE`. Reason: this is the first model call on a web request thread, and a hanging provider must not take all request threads. Decision 7 stays as it is.
23. **Variation selectors are removed in cleaning** (code gate finding F2; decided by the main agent on the engineer's delegation): U+FE00 to U+FE0F, U+E0100 to U+E01EF, the Mongolian U+180B to U+180D and U+180F, and the combining grapheme joiner U+034F are removed together with the format characters, from the selection, the context and the item strings. So a selection of only a red heart emoji (U+2764 U+FE0F) is `TOO_SHORT`. Reason: they are invisible marks and would count as a word.

Research (one angle, code facts, decided by the main agent on the engineer's delegation): `MeteredLlmClient.complete(LlmRequest)` is the only way to the model and refuses a caller's transaction; `LlmClientSourceGuardTest` forbids the words `LlmClient` and `HttpLlmClient` outside `llm`; `ApiExceptionHandler` logs an unexpected exception whole and logs nothing for an unreadable body; `TRANSLATION_NOT_APPLICABLE` already exists for the wordlist add; `languages` holds de, en, es, fr, it, pl, pt, ru, sr, uk, with en and ru as content languages; the latest migration is `V38`; no open PR touches this capability or adds a migration.

## Why

A student reading a lesson, or a teacher reading their own, needs the meaning of a word or phrase in their native language without leaving the item. The model call must not expose hidden content, leak text or cost without bound.

## What Changes

- Two endpoints that translate a selected phrase of an item, for a student (open lesson) and a teacher (own item).
- A shared cache of translations keyed by a hash, with a nightly cleanup.
- A daily limit of 200 provider calls per user, on top of the token limits of #420.
- A bound of 20 provider calls for translations running at once in the application.
- Per-language English names for the prompt, checked at start.

## Capabilities

### New Capabilities

- `translation`: R1 (request, access and selection check), R2 (translation call, language pair and cache), R3 (daily limit, budget, unavailable and privacy).

### Modified Capabilities

None.

## Impact

- Backend: new package `com.teachdash.translation`, one new query in `StudentContentRepository` and the teacher item lookup, `com.teachdash.common` (`ApiException`, `FieldErrorCodes`), migrations V39 and V40, `application.properties`.
- Existing tests that start the application without the test profile switch the new job off.
- No new dependency, no new environment variable, no frontend change.

## Out of Scope

The UI (#497); content of another teacher read through a share link (404); titles of lessons and parts; spaceless scripts; a filter for teacher-only items (#427); limits from a plan tier; a golden set of translations (the owner checks by hand after deploy); a limit on repeated failing calls (decision 7); retention of `translation_usage`.
