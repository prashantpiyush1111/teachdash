# Design: item-wordlist

## Context

See `proposal.md` for the motivation and D1-D12. A new item type follows the pattern of `link` and `matching`: one `@Component` `ItemType<P>` (`code()` "wordlist", `payloadClass()`, `studentView`), found by the registry. The add endpoint reuses the rules of vocabulary-entries (#433): the lock order of create, the cap `teachdash.vocabulary.max-per-student` (2000) and the duplicate key. Teacher scoping (constitution section 8) is the existing item and student-content rules; the student is the owner of the entries they add. Content is handled in `en` and `ru` (constitution section 9); the item core does not depend on the course subject.

## Goals / Non-Goals

- Goal: the three requirements of `specs/item-wordlist/spec.md`, race-safe, with no word or translation in logs, traces or metrics (constitution section 5).
- Non-goals: a frontend (#500), translations per native language, machine translation, audio, edits to `VocabularyService` (#821), a migration.

## Decisions

### D-1 Item type (R1, R2)

Package `com.teachdash.items.domain.wordlist`: `WordlistItemType`, `WordlistPayload(translationLanguage, words)`, `WordlistWord(word, translation)` and the allowlist `WordlistStudentView` with a row record, as `LinkStudentView`. `translationLanguage` is `@NotBlank @NativeLanguage` (any code of the `languages` table; the `content` flag is only for course languages); `words` is `@NotEmpty @Size(max = 50) List<@Valid WordlistWord>`, so errors are `payload.words[0].word`; `word` and `translation` are `@NotBlank @Size(max = 100)` and `@Size(max = 200)`. No `extraChecks`: duplicate words are allowed, so the no-duplicate check of `sort` is not copied. `answerable()` stays false, no media refs, so `LessonCopier` and the share copy need no change. `studentView` throws `IllegalStateException("Corrupt wordlist payload")` for a null payload, language, list or row field, with no stored value in the message.

### D-2 Add endpoint (R3)

`POST /api/student/courses/{courseId}/lessons/{lessonId}/items/{itemId}/vocabulary` in a new controller of the `vocabulary.api` package (D1 of the proposal: new files, no edit of `VocabularyService` or `VocabularyRepository`). It binds a request record `{words: List<String>, all: Boolean}`; strict unknown-field parsing is the existing configuration. A malformed path id is 404 (api-errors R3). `SecurityConfig` already requires `STUDENT` under `/api/student/**` (401 and 403 first).

A new `WordlistAddService` runs one `@Transactional` method, in this order (the proposal's D2):

1. Read the course through the student's assignment without a lock (404 if missing or not assigned), take the course's teacher row `FOR SHARE`, then the student row `FOR UPDATE` (`findActiveByIdForUpdate`; a deactivated student is 401), then `lockAssignment` and `lockOpenLesson` (404), then the item in the lesson `FOR KEY SHARE`, 404 when its type is not `wordlist` or it is not in the lesson: the lock order of create of #433, so it cannot deadlock with a teacher's lesson close, unassign or delete, and the student row lock serialises the cap count and the insert of one student. A deactivated teacher's course is not found as assigned, so it is 404.
2. Body: exactly one of `words` and `all` (D3 of the proposal), each word compared exactly (case-sensitive, no trim) with the stored words; 400 with the field errors of the proposal. The payload is parsed with the item type's payload class; a corrupt stored payload is a 500 with no stored value.
3. Languages: the course's target language (null is `TRANSLATION_NOT_APPLICABLE`) and the student's native language (never null, V10); equal is `TRANSLATION_NOT_APPLICABLE`, as an inline `ApiException(HttpStatus.CONFLICT, ...)` like #433.
4. Candidate rows: for `all` the item rows in stored order, for `words` the requested words in request order, each resolved to the first item row with that word. A candidate is `DUPLICATE` when an earlier candidate of this add has the same key (`translate(lower(word), 'ё', 'е')`, computed in SQL so Java and Postgres agree) or when the student already has an entry with the key and pair (course target, item `translationLanguage`).
5. Cap: count the student's entries; count plus non-duplicates above the property is `VOCABULARY_LIMIT_REACHED`, thrown before any insert, so nothing is added.
6. Insert the non-duplicates in a batch with `insert ... on conflict do nothing returning`, through the wordlist repository (`JdbcClient`, parameters bound). The batch must not abort the transaction on a unique violation (Postgres aborts it), so a row that still conflicts (it cannot, under the student row lock; the clause is the guard) is reported as `DUPLICATE`. Fields: `id`, student, the course teacher as `teacher_id`, course, lesson, item, text = word, translation, context null, source language, translation language, `addedBy` `STUDENT`, `created_at` and `updated_at` from the injected clock, one value for the batch.
7. Read the inserted entries back with their `course` and `lesson` objects in one batched query (not one query per entry) and map them to the existing `VocabularyEntryResponse`; the response is 200 `{added, skipped}`, with `Cache-Control: no-store` set as in `StudentVocabularyController`.

The duplicate key matches the unique index of vocabulary-entries (`student_id`, source, translation, `translate(lower(text), 'ё', 'е')`), so the insert and the pre-check agree. The wordlist repository calls only existing `VocabularyRepository` methods whose signatures #821 keeps; where one is not safe, it has its own SQL. 

### D-3 Observability and errors

Logs carry the student id, the item id, counts (added, skipped) and the outcome code only; never a word, a translation or the request body (constitution section 5); request and response records hide the texts in `toString`. Errors are the existing problem shape: plain 409 with the code and no `errors` list, no echo of a submitted word, `no-store` on errors from Spring Security's default headers.

### D-4 Test coverage notes

Every scenario is an API test (RestAssured, Testcontainers) except R2-S3 and R2-S4, which are unit tests of the type. R1-S6 and R3-S10 test the teacher scoping at every level; R3-S7 uses `Parallel` and `@TestPropertySource` for the cap. GIVEN data (courses, lessons, items, entries, assignments, a deactivated teacher) is created directly with the `ApiTest` helpers, not through the endpoint under test. The student-content R3-S4 scenario lists 19 types; the new type has its own R2-S1 and is not added to it (D5, no MODIFIED requirement).

## Risks / Trade-offs

- [#821 changes `VocabularyService` and the repository signatures] the new classes depend only on stable methods and own SQL; the fold-in is a later cleanup (the proposal's D1).
- [The duplicate rule exists twice, in the unique index and in the pre-check] the same SQL expression is used; a test covers case and ё.
- [A wordlist item can name the course's own target language as its translation language] allowed (D9), not our scope.

## Migration Plan

No Flyway migration (D6); `items.type` has only a non-blank check (V17) and entries use the table of #433. No new dependency, no new property.
