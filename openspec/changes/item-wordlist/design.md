# Design: item-wordlist

## Context

See `proposal.md` for the motivation and D1-D12. A new item type follows the pattern of `link` and `matching`: one `@Component` `ItemType<P>` (`code()` "wordlist", `payloadClass()`, `studentView`), found by the registry. The add endpoint reuses the rules of vocabulary-entries (#433): the lock order of create, the cap `teachdash.vocabulary.max-per-student` (2000) and the duplicate key. Teacher scoping (constitution section 8) is the existing item and student-content rules; the student is the owner of the entries they add. Content is handled in `en` and `ru` (constitution section 9); the item core does not depend on the course subject.

## Goals / Non-Goals

- Goal: the three requirements of `specs/item-wordlist/spec.md`, race-safe, with no word or translation in logs, traces or metrics (constitution section 5).
- Non-goals: a frontend (#500), translations per native language, machine translation, audio, edits to `VocabularyService` (#821), a migration.

## Decisions

### D-1 Item type (R1, R2)

Package `com.teachdash.items.domain.wordlist`: `WordlistItemType`, `WordlistPayload(translationLanguage, words)`, `WordlistWord(word, translation)` and the allowlist `WordlistStudentView` with a row record, as `LinkStudentView`. `translationLanguage` is `@NotBlank @NativeLanguage` (any code of the `languages` table; the `content` flag is only for course languages); `words` is `@NotEmpty @Size(max = 50) List<@NotNull @Valid WordlistWord>`, so errors are `payload.words[0].word` and a null row is `REQUIRED` on `payload.words[i]` (`@Valid` alone skips a null element, which would be stored and break every student read); an unknown property in a row is `UNKNOWN_FIELD` on `payload` from the strict payload mapper; `word` and `translation` are `@NotBlank @Size(max = 100)` and `@Size(max = 200)`. No `extraChecks`: duplicate words are allowed, so the no-duplicate check of `sort` is not copied. `answerable()` stays false, no media refs, so `LessonCopier` and the share copy need no change. `studentView` throws `IllegalStateException("Corrupt wordlist payload")` for a null payload, language, list or row field, with no stored value in the message.

### D-2 Add endpoint (R3)

`POST /api/student/courses/{courseId}/lessons/{lessonId}/items/{itemId}/vocabulary` in a new controller of the `vocabulary.api` package (D1 of the proposal: new files, no edit of `VocabularyService` or `VocabularyRepository`). The controller does not bind a request record: it reads the body as raw text, as `AnswerRequestBody` does for answers, and the service parses it after step 1 (D15), so a broken body to a hidden item is 404. No strict mapper for the top level: unknown fields are ignored (D17). A malformed path id is 404 (api-errors R3). `SecurityConfig` already requires `STUDENT` under `/api/student/**` (401 and 403 first).

A new `WordlistAddService` (in `vocabulary.domain`) runs one `@Transactional` method, which is the one transaction of the add, in this order (the proposal's D2):

1. Read the course through the student's assignment without a lock (404 if missing or not assigned), take the course's teacher row `FOR SHARE`, then the student row `FOR UPDATE` (`findActiveByIdForUpdate`; a deactivated student is 401), then `lockAssignment` and `lockOpenLesson` (404), then the item in the lesson `FOR KEY SHARE`, 404 when its type is not `wordlist` or it is not in the lesson: the lock order of create of #433, so it cannot deadlock with a teacher's lesson close, unassign or delete, and the student row lock serialises the cap count and the insert of one student. No code checks the teacher's active flag here: a deactivated teacher's course is not found as assigned because `TeacherDeactivationListener` ends the assignments, so the tests deactivate through the admin path.
2. Body: parse the raw text (broken JSON, trailing tokens, an empty body or a body that is not a JSON object: 400 `MALFORMED_REQUEST` with no `errors`), read `words` and `all` as JSON nodes, so that `null`, a wrong type and an element that is not a string are reported as `INVALID_FORMAT` (D3, not left to Jackson coercion); exactly one of `words` and `all`; a count error (empty, above 50) is reported alone and stops the checks, element errors come only when the count is valid (D18); each word is compared exactly (case-sensitive, no trim) with the stored words; 400 with the field errors of the proposal. The payload is parsed with the item type's payload class; a corrupt stored payload is a 500 with no stored value.
3. Languages: the course's target language (null is `TRANSLATION_NOT_APPLICABLE`), the student's native language (never null, V10) and the item's `translationLanguage`; target equal to the native language, or to the item's `translationLanguage` (D13), is `TRANSLATION_NOT_APPLICABLE`, as an inline `ApiException(HttpStatus.CONFLICT, ...)` like #433.
4. Candidate rows: for `all` the item rows in stored order, for `words` the requested words in request order, each resolved to the first item row with that word. A candidate is `DUPLICATE` when an earlier candidate of this add has the same key (`translate(lower(word), 'ё', 'е')`, computed in SQL so Java and Postgres agree) or when the student already has an entry with the key and pair (course target, item `translationLanguage`).
5. Cap: count the student's entries; count plus non-duplicates above the property is `VOCABULARY_LIMIT_REACHED`, thrown before any insert, so nothing is added.
6. Insert the non-duplicates in a batch with `insert ... on conflict do nothing returning`, through the wordlist repository (`JdbcClient`, parameters bound). The batch must not abort the transaction on a unique violation (Postgres aborts it), so a row that still conflicts (it cannot, under the student row lock; the clause is the guard) is reported as `DUPLICATE`. Fields: `id`, student, the course teacher as `teacher_id`, course, lesson, item, text = word, translation, context null, source language, translation language, `addedBy` `STUDENT`, `created_at` and `updated_at` from the injected clock, one value for the batch.
7. Read the inserted entries back with their `course` and `lesson` objects in one batched query (not one query per entry), ordered by the position of the entry in the add (a `values` list with an ordinal joined to the ids, or sorting in Java by the returned order), and map them to the existing `VocabularyEntryResponse`; the response is 200 `{added, skipped}`, with `Cache-Control: no-store` set as in `StudentVocabularyController`.

The duplicate key matches the unique index of vocabulary-entries (`student_id`, source, translation, `translate(lower(text), 'ё', 'е')`), so the insert and the pre-check agree. The rows of one batch share one `created_at`, so a later vocabulary list (ordered by `created_at` descending, then `id`) shows them in `id` order, not request order; this tie order is not specified here. Layers: `WordlistAddService` in `vocabulary.domain`, `WordlistRepository` in `vocabulary.persistence` (its own SQL for the insert, the duplicate pre-check and the batched read), the controller and records in `vocabulary.api`. The service reuses the public methods `findAssignedCourse`, `lockTeacherShared`, `itemInLesson` and `count` of `VocabularyRepository`, plus `lockAssignment` and `lockOpenLesson` of `AnswerRepository` and `findActiveByIdForUpdate` of `UserRepository`. After `itemInLesson` has locked the item, `WordlistRepository.findItem` reads the item's payload with a plain select in the same transaction, scoped to the lesson; #821 (the open PR of #434) changes `insert` and `findView` of `VocabularyRepository`, which are not called, and adds methods; task 3.4 checks that the two files are untouched.

### D-3 Observability and errors

Logs carry the student id, the item id, counts (added, skipped) and the outcome code only; never a word, a translation or the request body (constitution section 5); request and response records hide the texts in `toString`. Errors are the existing problem shape: plain 409 with the code and no `errors` list, no echo of a submitted word, `no-store` on errors from Spring Security's default headers.

### D-4 Test coverage notes

Every scenario is an API test (RestAssured, Testcontainers) except R2-S3 and R2-S4, which are unit tests of the type. R1-S6 and R3-S10 test the teacher scoping at every level; R3-S7 uses `Parallel` and `@TestPropertySource` for the cap. GIVEN data (courses, lessons, items, entries, assignments, a deactivated teacher) is created directly with the `ApiTest` helpers, not through the endpoint under test. The student-content R3-S4 scenario lists 19 types; the new type has its own R2-S1 and is not added to it (D5, D20, no MODIFIED requirement), so "every type" there is not extended by coverage on purpose. The vocabulary Purpose sentence (a translation into the student's native language) and vocabulary R1 describe the create path of `POST /api/student/vocabulary`; entries of this change take the item's pair (D14), which #821 does not touch in that text. R3-S8 proves that a 409 over the cap adds nothing; the single transaction is the one `@Transactional` method of D-2. R2-S4 also covers a null row and a null translation, the corrupt-data cases D-1 names.

## Risks / Trade-offs

- [#821 changes `VocabularyService` and the repository signatures] the new classes depend only on stable methods and own SQL; the fold-in is a later cleanup (the proposal's D1).
- [The duplicate rule exists twice, in the unique index and in the pre-check] the same SQL expression is used; a test covers case and ё.
- [A wordlist item can name the course's own target language as its translation language] allowed (D9), not our scope.

## Migration Plan

No Flyway migration (D6); `items.type` has only a non-blank check (V17) and entries use the table of #433. No new dependency, no new property.
