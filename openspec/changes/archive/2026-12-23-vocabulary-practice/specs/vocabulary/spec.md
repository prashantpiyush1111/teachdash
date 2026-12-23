# Spec Delta

## ADDED Requirements

### Requirement: R6 A student checks a trainer answer
A student SHALL check `POST /api/student/vocabulary/{id}/practice` `{mode, answer}` (`CHOOSE` or `TYPE`; 1-500): `TYPE` against `text`, `CHOOSE` against `translation`, normalised as gap-fill for the entry's pair. 200 `{correct, expected, streak, learned}`, `Cache-Control: no-store`. Right adds 1 to the streak, up to 3 (learned). Wrong resets. Only this state is stored. Not an own entry: 404. `CHOOSE` with under 4 different translations in the pair: 409 `NOT_ENOUGH_ENTRIES`.

#### Scenario: vocabulary/R6-S1 A right and a wrong answer in both modes have the exact body
- **GIVEN** a student with native language `ru` and the `en` to `ru` entries "apple" / "яблоко", "pear" / "груша", "plum" / "слива" and "fig" / "инжир", and a second student with native language `en` and the `ru` to `en` entries "Ёлка" / "fir tree", "Дом" / "house", "Кот" / "cat" and "Мёд" / "honey", none practised
- **WHEN** the first student posts `TYPE` "apple" for "apple", `TYPE` "banana" for "pear", `CHOOSE` "слива" for "plum" and `CHOOSE` "кот" (no entry's translation) for "fig", and the second posts `TYPE` "Ёлка" for "Ёлка" and `CHOOSE` "house" for "Дом"
- **THEN** every response is 200 with `Cache-Control` containing `no-store` and exactly the properties `correct`, `expected`, `streak` and `learned`
- **AND** the values (`correct`, `expected`, `streak`, `learned`) are, in order: (true, "apple", 1, false), (false, "pear", 0, false), (true, "слива", 1, false), (false, "инжир", 0, false), (true, "Ёлка", 1, false) and (true, "house", 1, false)

#### Scenario: vocabulary/R6-S2 The comparison ignores exactly what gap-fill ignores
- **GIVEN** a student with the `en` to `ru` entries "Don't give up!" / "Не сдавайся!", "the «Sun» – a star" / "Солнце — звезда", "apple" / "яблоко" and "more" / "ещё", and a `ru` to `en` entry "Ещё ёлка" / "one more fir tree"
- **WHEN** the student posts, as JSON strings: `TYPE` "  don’t\u00a0  GIVE up " and `TYPE` "Don't give up?!…" for the first entry and `CHOOSE` "не сдавайся" for it; `TYPE` "the \"sun\" - a star." and `CHOOSE` "солнце - звезда" for the second; `CHOOSE` "Я\u0301БЛОКО." (a stress mark) for "apple"; `CHOOSE` "еще" and `CHOOSE` "еще\u0308" (a decomposed ё) for "more"; `TYPE` "еще елка", "ЕЩЁ ЁЛКА!" and "Ещё ё\u0301лка" for "Ещё ёлка"
- **THEN** every response is 200 with `correct` true
- **AND** each `expected` is the stored `text` (`TYPE`) or `translation` (`CHOOSE`), unchanged

#### Scenario: vocabulary/R6-S3 There is no other leniency, and a language with no settings adds no rule
- **GIVEN** a student with the `en` to `ru` entries "big" / "большой", "large" / "большой", "apple" / "яблоко", "?" / "вопрос" and "milk" / "молоко", and the `en` to `uk` entries (no normalisation settings for `uk`) "milk" / "моло́ко" (with U+0301), "tree" / "ёлка", "cat" / "кіт" and "dog" / "пес", stored by the test fixture
- **WHEN** the student posts `TYPE` "large" for "big"; `TYPE` "aple", "apple,", "an apple" and "?!" for "apple"; `TYPE` "!" and "?!" and then "?" for "?"; `CHOOSE` "моло\u0301ко" for the `ru` "milk"; `CHOOSE` "молоко" for the `uk` "milk"; and `CHOOSE` "елка" and then "ЁЛКА." for "tree"
- **THEN** every response is 200; `correct` is false for "large" (with `expected` "big"), for the four answers to "apple", for "!" and "?!" to "?", for "молоко" to the `uk` "milk" and for "елка" to "tree"
- **AND** `correct` is true for "?" to "?", for the `ru` "milk" and for "ЁЛКА." to "tree"

#### Scenario: vocabulary/R6-S4 Both modes count to one streak, three is learned and a wrong answer resets
- **GIVEN** a student with four `en` to `ru` entries with different translations, among them "apple" / "яблоко", never practised
- **WHEN** the student answers "apple" in order: `TYPE` right, `CHOOSE` right, `TYPE` right, `CHOOSE` right, `CHOOSE` wrong, `TYPE` right
- **THEN** every response is 200 with (`streak`, `learned`), in order: (1, false), (2, false), (3, true), (3, true), (0, false), (1, false)

#### Scenario: vocabulary/R6-S5 A bad body names the field, echoes nothing and changes nothing
- **GIVEN** student X with a `ru` entry answered right once (`streak` 1) in a pair with only that translation, student Y of the same teacher with an entry, and an unknown id
- **WHEN** X posts, for each of the three ids: `{}`; `{"mode":"TYPE"}`; then, with `mode` `TYPE`, `answer` null, "", "  \u00a0", 5, `true`, `["секрет"]`, 501 letters "Ж" and "секрет\u0000"; then, with a valid `answer`, no `mode`, `mode` "", "type", "READ" and 5; then `mode` `CHOOSE` with a blank `answer`; then no body and the body `null`
- **THEN** every response is 400 with `Cache-Control` containing `no-store`; `{}` has code `VALIDATION_FAILED` with `errors` exactly `[{field: "answer", code: "REQUIRED"}, {field: "mode", code: "REQUIRED"}]`; the other `answer` cases have exactly one error on `answer`, in order `REQUIRED` four times, `INVALID_TYPE` three times, `TOO_LONG`, `INVALID_FORMAT`; the `mode` cases exactly one error on `mode`, in order `REQUIRED`, `REQUIRED`, `INVALID_FORMAT`, `INVALID_FORMAT`, `INVALID_TYPE`; the blank `CHOOSE` answer is `answer` `REQUIRED` (not 409); the last two are `MALFORMED_REQUEST`
- **AND** the three ids give the same bodies apart from `instance`, no body contains "секрет", "READ" or "Ж", and X's entry still has `streak` 1
- **AND** 500 letters "Ж" in `TYPE` for X's entry are 200 with `correct` false; an entry whose `translation` is 500 letters "ж", answered with them in `CHOOSE` in a pair of 4 translations, is `correct` true; and a right answer with an extra property `streak` 3 is 200 with `streak` 1

#### Scenario: vocabulary/R6-S6 Another student's, unknown and malformed ids are not found
- **GIVEN** students X and Y of teacher A and student Z of teacher B, each with an entry, Y's and Z's answered right twice
- **WHEN** X posts a valid `TYPE` body with Y's right answer to Y's id, one with Z's to Z's id, one to an unknown id and one to the id "abc", a valid `CHOOSE` body to Y's id, and the body `{}` to "abc"
- **THEN** every response is 404 `NOT_FOUND` with `Cache-Control` containing `no-store` and no `errors`, and no body contains a text or a translation of Y or Z
- **AND** the stored state of Y's and Z's entries is unchanged

#### Scenario: vocabulary/R6-S7 CHOOSE needs four different translations in the pair, TYPE does not
- **GIVEN** a student with the `en` to `ru` entries "apple" / "яблоко" (answered right once in `TYPE`), "apple tree" / "Яблоко.", "pear" / "груша" and "plum" / "слива", and the `ru` to `en` entry "Кот" / "cat"
- **WHEN** the student posts `CHOOSE` answers to "apple" and to "pear", then `TYPE` "pear" to "pear", then, after the test fixture adds "fig" / "инжир" to the `en` to `ru` pair, posts `CHOOSE` "яблоко" to "apple"
- **THEN** the two first responses are 409 with code `NOT_ENOUGH_ENTRIES`, no `errors` and `Cache-Control` containing `no-store`, and neither entry's state changes (`streak` 1 and never practised)
- **AND** the `TYPE` response is 200 with `correct` true, and the last is 200 with `correct` true and `streak` 2

#### Scenario: vocabulary/R6-S8 Parallel answers lose none, and a parallel delete leaves no state
- **GIVEN** a student with one never practised entry, and 10 further entries
- **WHEN** the student sends 3 parallel right `TYPE` answers to the first entry, and for each further entry a right answer in parallel with its `DELETE`
- **THEN** the three responses are 200 with the `streak` values 1, 2 and 3, `learned` true only with 3, and the stored `streak` is 3
- **AND** every delete is 204, every parallel answer is 200 or 404, and neither the further entries nor any state of them is stored

#### Scenario: vocabulary/R6-S9 Only students with an active session answer, before any 400 or 404
- **GIVEN** a logged-in teacher, a logged-in admin, a deactivated student with an old session, a client with no session, and a never practised entry of an active student of that teacher
- **WHEN** each of them posts a valid body and the body `{}` to the entry's id, to "abc" and to an unknown id
- **THEN** the teacher and the admin get 403 `FORBIDDEN`, the others get 401 `UNAUTHENTICATED`, none gets 400 or 404, and the entry has no state
- **AND** the active student's valid request to the entry is 200

#### Scenario: vocabulary/R6-S10 Words and answers are never logged or echoed in an error
- **GIVEN** a student whose entries have distinctive `en` and `ru` texts, translations and contexts, in one pair with 4 translations and one with 1, and the application's log output captured
- **WHEN** the student gets a `CHOOSE` and a `TYPE` batch, posts distinctive right and wrong answers, answers that give 400 (501 characters, a number and an `answer` with a bad `mode`), 404 (another student's id) and 409, and gets a `CHOOSE` batch that is 409
- **THEN** the log output contains no text, translation, context or answer
- **AND** no 400, 404 or 409 body contains any of them

### Requirement: R7 A student gets the next trainer batch
A student SHALL `GET /api/student/vocabulary/practice` (`mode` `CHOOSE`/`TYPE`; `size` 1-20, default 10; `sourceLanguage`, `translationLanguage` both or none): 200 `{mode, sourceLanguage, translationLanguage, pairs, tasks}`, `no-store`. No pair named: the one with most entries. Tasks, unlearned: never practised (newest first), last wrong, rest (both oldest practice first). `CHOOSE` offers 4 different pair translations, one right; under 4 with a task: 409 `NOT_ENOUGH_ENTRIES`. Nothing is stored.

#### Scenario: vocabulary/R7-S1 A batch has the exact shape for each mode
- **GIVEN** a student with four never practised `en` to `ru` entries, from newest to oldest "  apple " / "Яблоко.", "pear" / "груша", "plum" / "слива" and "fig" / "инжир", each with a context, and a second student with a `ru` to `en` entry "Ёлка" / "fir tree"
- **WHEN** the first student gets a `CHOOSE` and a `TYPE` batch, and the second gets a `TYPE` batch
- **THEN** each response is 200 with `Cache-Control` containing `no-store` and exactly the properties `mode`, `sourceLanguage`, `translationLanguage`, `pairs` and `tasks`; for the first student `mode` is as asked, the languages are "en" and "ru" and `pairs` is exactly `[{sourceLanguage: "en", translationLanguage: "ru", total: 4, learned: 0}]`
- **AND** each `CHOOSE` task has exactly `entryId`, `prompt` and `options`, the tasks are the four entries newest first, `prompt` is the stored `text`, and `options` are the four stored translations, each once
- **AND** each `TYPE` task has exactly `entryId` and `prompt`, `prompt` being the stored `translation`, and the body contains no entry `text`; neither body contains a context
- **AND** the second student's task has `prompt` "fir tree", `sourceLanguage` "ru" and `translationLanguage` "en", and the body does not contain "Ёлка"

#### Scenario: vocabulary/R7-S2 Never practised first, then wrong, then the rest, and the same again
- **GIVEN** a student with entries of one pair, with states and times set by the test fixture: two never practised N1 (older) and N2 (newer), two never practised T1 and T2 with equal `createdAt` older than N1; wrong W1 and W2 and W3, where W1 was practised before W2 and W2 and W3 at the same time; correct and not learned C1 (streak 2) practised before every W, C2 (streak 1) after; and a learned entry L practised before C1; the fixture gives W1 the highest `id` of the three W
- **WHEN** the student gets a `TYPE` batch with `size` 20 twice, then one with `size` 3 and one with `size` 8, and a `CHOOSE` batch with `size` 20
- **THEN** the tasks are N2, N1, T1 and T2 in ascending order of their `id` in canonical lower-case form, W1, then W2 and W3 in ascending order of `id`, C1, C2, and not L
- **AND** the second `TYPE` batch and the `CHOOSE` batch have the same entries in the same order (only `options` may differ), the `size` 3 batch is the first three and the `size` 8 batch the first eight, ending with C1

#### Scenario: vocabulary/R7-S3 The size has a default and bounds, and bad parameters are named
- **GIVEN** a student with 25 never practised entries of one pair
- **WHEN** the student gets `TYPE` batches with no `size`, `size` 1 and `size` 20; with `size` 0, 21, "abc" and "1.5"; with no `mode`, `mode` "", "choose" and "READ"; and with no `mode`, `size` 0 and `sourceLanguage` "en" alone
- **THEN** the first three are 200 with 10, 1 and 20 tasks
- **AND** every other response is 400 `VALIDATION_FAILED` with `errors` exactly, in order: `size` `INVALID_FORMAT`, `size` `INVALID_FORMAT`, `size` `INVALID_TYPE`, `size` `INVALID_TYPE`, `mode` `REQUIRED`, `mode` `REQUIRED`, `mode` `INVALID_FORMAT`, `mode` `INVALID_FORMAT`, and for the last `[{field: "mode", code: "REQUIRED"}, {field: "size", code: "INVALID_FORMAT"}, {field: "translationLanguage", code: "INVALID_FORMAT"}]`
- **AND** no body contains "abc" or "READ"

#### Scenario: vocabulary/R7-S4 With no pair the batch takes the pair with most entries
- **GIVEN** student X with 3 learned `en` to `ru` entries, 2 `ru` to `en` entries and 2 `en` to `de` entries, the newest of the four being a `ru` to `en` one; and student Y with one entry in each of `en` to `ru`, `en` to `de` and `de` to `ru`, all with equal `createdAt`
- **WHEN** X and Y get a `TYPE` batch with no languages
- **THEN** X's batch is `en` to `ru` with `tasks` `[]` and `pairs` in the order `en`/`ru` (total 3, learned 3), `ru`/`en` (total 2, learned 0), `en`/`de` (total 2, learned 0): learned entries count, and a tie goes to the pair with the newest entry
- **AND** Y's batch is `de` to `ru` and `pairs` are in the order `de`/`ru`, `en`/`de`, `en`/`ru`: a full tie goes by `sourceLanguage`, then `translationLanguage`

#### Scenario: vocabulary/R7-S5 A named pair is used, and both languages go together
- **GIVEN** a student with 3 `en` to `ru` entries and 1 `en` to `de` entry
- **WHEN** the student gets `TYPE` batches with the languages `en` and `de`; with only `sourceLanguage` "en"; with only `translationLanguage` "de"; with `sourceLanguage` "en" and `translationLanguage` " "; with both ""; with `sourceLanguage` "EN" and `translationLanguage` "ru"; with "eng" and "r1"; and, in both modes, with `fr` and `ru`
- **THEN** the first is 200 with the one `en` to `de` task and `pairs` with both pairs; the next three are 400 `VALIDATION_FAILED` with one `INVALID_FORMAT` error, on `translationLanguage`, `sourceLanguage` and `translationLanguage` in that order; the request with both "" gives the default `en` to `ru` batch
- **AND** "EN" is 400 with `INVALID_FORMAT` on `sourceLanguage`, and "eng" with "r1" is 400 with `errors` exactly `[{field: "sourceLanguage", code: "INVALID_FORMAT"}, {field: "translationLanguage", code: "INVALID_FORMAT"}]`
- **AND** both `fr` to `ru` batches are 200 with `sourceLanguage` "fr", `translationLanguage` "ru", `tasks` `[]` and the student's `pairs`

#### Scenario: vocabulary/R7-S6 An empty dictionary and a fully learned pair give no tasks
- **GIVEN** a student with no entries, and a second student with 2 `ru` to `en` entries, both answered right three times
- **WHEN** the first gets `CHOOSE` and `TYPE` batches with no languages and a `CHOOSE` batch with `en` and `ru`, and the second gets a `CHOOSE` and a `TYPE` batch
- **THEN** every response is 200; the first two have `sourceLanguage` null, `translationLanguage` null, `pairs` `[]` and `tasks` `[]`; the third has "en", "ru", `pairs` `[]` and `tasks` `[]`
- **AND** the second student's batches have `tasks` `[]` and `pairs` with `total` 2 and `learned` 2, although the pair has fewer than 4 translations

#### Scenario: vocabulary/R7-S7 CHOOSE needs four different translations, learned entries included
- **GIVEN** a student with the never practised `en` to `ru` entries "apple" / "яблоко", "apples" / "Яблоко!", "pear" / "груша", "pears" / "ГРУША" and "plum" / "слива", and a `ru` to `en` entry "Кот" / "cat"
- **WHEN** the student gets a `CHOOSE` and a `TYPE` batch for `en` to `ru`, then gets a `CHOOSE` batch again after "fig" / "инжир" is added as a learned entry and every other `en` to `ru` entry but "plum" is made learned
- **THEN** the first `CHOOSE` answer is 409 `NOT_ENOUGH_ENTRIES` with no `errors` and `Cache-Control` containing `no-store`, and the `TYPE` batch is 200 with 5 tasks
- **AND** the last is 200 with the one task "plum", whose `options` are "слива", "инжир", one of "яблоко" and "Яблоко!", and one of "груша" and "ГРУША"

#### Scenario: vocabulary/R7-S8 Options come from the student's own pair, are different and vary
- **GIVEN** student X with 8 `en` to `ru` entries of different translations, some learned, the newest "apple" / "яблоко" never practised, further entries with the translations "Яблоко." and "Груша!" (beside "груша"), and `en` to `de` entries; and student Y of the same teacher and student Z of another teacher with `en` to `ru` entries, each with distinct translations
- **WHEN** X gets 50 `CHOOSE` batches with `size` 1 for `en` to `ru`, and one with `size` 20, and a `TYPE` batch with `size` 20
- **THEN** every `CHOOSE` task has 4 `options` that differ after normalisation, holds the entry's stored `translation` exactly once, and every option is a stored translation of one of X's `en` to `ru` entries
- **AND** no task, option or prompt of X's batches is from Y's or Z's entries, no task is from X's `de` pair, and `pairs` counts only X's entries
- **AND** over the 50 batches the right option is seen at more than one position and more than one set of options occurs

#### Scenario: vocabulary/R7-S9 Entries whose source is gone or closed are practised like the others
- **GIVEN** a student with never practised entries from a closed lesson, a deleted lesson, a course unassigned from the student, a deleted course and a course of a teacher who then removed the student
- **WHEN** the student gets a `TYPE` batch and answers each task right
- **THEN** the batch has all five entries and every answer is 200 with `correct` true and `streak` 1

#### Scenario: vocabulary/R7-S10 Only students with an active session get a batch, before any 400
- **GIVEN** a logged-in teacher, a logged-in admin, a deactivated student with an old session and a client with no session
- **WHEN** each gets a batch with no `mode`, `size` 0 and only `sourceLanguage`
- **THEN** the teacher and the admin get 403 `FORBIDDEN`, the others get 401 `UNAUTHENTICATED`, and none gets 400
- **AND** an active student's `TYPE` batch is 200

#### Scenario: vocabulary/R7-S11 Answers through the endpoint decide the next batch
- **GIVEN** a student with six never practised `en` to `ru` entries A to F, whose states come only by answers, `TYPE` posts with the test clock moved forward before each
- **WHEN** the student answers B wrong, A right, D wrong and then right, E right and then wrong, and C right three times, gets a `TYPE` batch, then answers C wrong and gets another
- **THEN** the first batch is F, B, E, A, D, without the learned C
- **AND** the second is F, B, E, C, A, D: the learned entry answered wrong is back

### Requirement: R8 The dictionary lists show the learning state
Every item of the student's (R2) and the teacher's (R4) dictionary list SHALL have `practice`: `{streak, learned, lastPractisedAt}`, or null when the entry was never practised. The teacher sees it only for entries R4 shows, read only. An edit keeps the state; it goes with its entry. Answers of create, edit, import and wordlist add have no `practice`. Practising changes no `updatedAt`, order or filter of a list.

#### Scenario: vocabulary/R8-S1 Both lists show null, then the state after answers
- **GIVEN** a student of teacher A with the entries "apple" / "яблоко", "pear" / "груша", "plum" / "слива" and "Ёлка" / "fir tree" with `teacher_id` A, and an entry "fig" / "инжир" with `teacher_id` B, stored by the test fixture
- **WHEN** the student and A list the entries, the student answers "pear" right twice, "plum" wrong once, "Ёлка" right three times and "fig" right once, the last answer to each at a known time of the test clock, and both list again
- **THEN** in the first lists every item has exactly the properties of an R1 response and `practice`, and `practice` is null
- **AND** in the second lists `practice` has exactly `streak`, `learned` and `lastPractisedAt`: "apple" null, "pear" (2, false), "plum" (0, false), "Ёлка" (3, true), each with the time of its last answer
- **AND** the student's "fig" has (1, false), and A's list has no "fig" and `total` 4

#### Scenario: vocabulary/R8-S2 An edit keeps the state, and a delete removes it
- **GIVEN** a student of teacher A with three entries of A, each answered right twice
- **WHEN** the student edits `text` and `translation` of the first, A edits `translation` of the second, the student deletes the third and adds the same word again, and the student and A list; then the student's user row, and for another student the teacher's user row, are deleted by the test fixture
- **THEN** the first two entries have the same `practice` as before the edit in both lists, and the new third entry has `practice` null
- **AND** after each user deletion neither the entries nor their state is stored

#### Scenario: vocabulary/R8-S3 Create, edit and import answers have no practice
- **GIVEN** a student of teacher A with an assigned course of A and a practised entry
- **WHEN** the student and A each add an entry, edit the practised entry and import a line
- **THEN** every answer is 201 or 200, and every entry in them has exactly the properties of an R1 response, with no `practice`
- **AND** the practised entry's item in both lists has `practice` not null

#### Scenario: vocabulary/R8-S4 Practising changes no order, filter or update time of a list
- **GIVEN** a student of teacher A with entries in two lessons and with no lesson, in the order of R2-S5
- **WHEN** the student and A list with no parameters, with `q`, with `courseId` and with `lessonId`, the student then answers some entries right and others wrong, and the same lists are requested again
- **THEN** each list after the answers has the same items in the same order with the same `total` as before, and every property but `practice` is unchanged, `updatedAt` included
- **AND** `practice` is not null exactly for the answered entries

## MODIFIED Requirements

### Requirement: R2 A student lists their own entries
A student SHALL list their own entries with `GET /api/student/vocabulary`: `{items, total}`, `Cache-Control: no-store`. `page`, `size` and `q` follow list-paging R1; `courseId` and `lessonId` filter on the stored ids. Entries of one lesson stay together (lessons by newest entry first), then entries with no lesson; ties by `id`. `course` and `lesson` are `{id, title}`, null when the source is deleted or the course is no longer assigned; `itemId` is null whenever `lesson` is null.

#### Scenario: vocabulary/R2-S1 The list has the exact properties and the total
- **GIVEN** a student with a course entry, a lesson entry with an item, and an entry in Cyrillic ("Ёлка", `ru` course)
- **WHEN** the student lists their entries
- **THEN** the response is 200 with `Cache-Control` containing `no-store`, `total` 3 and 3 items, each with exactly the properties of an R1 response and `practice`, null, the lesson entry with `lesson` `{id, title}` and `itemId`, the others with `lesson` null, and "Ёлка" unchanged

#### Scenario: vocabulary/R2-S2 Paging and the search length follow list-paging R1
- **GIVEN** a student with 25 entries
- **WHEN** the student lists with `size` 10 and `page` 0, 1, 2 and 5, with no `page` and no `size`, with `page` -1, `size` 0, `size` 101, `size` 1.5, `page` abc, with `size` 100, and with `q` of 201 Cyrillic letters ("Ж") and then of 200
- **THEN** the first four responses are 200 with 10, 10, 5 and 0 items and `total` 25, the 25 items are all different, the list with no parameters has 20 items and `total` 25, the `size` 100 list is 200, the five bad parameters are 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "page", code: "INVALID_FORMAT"}]`, `[{field: "size", code: "INVALID_FORMAT"}]`, `[{field: "size", code: "INVALID_FORMAT"}]`, `[{field: "size", code: "INVALID_TYPE"}]` and `[{field: "page", code: "INVALID_TYPE"}]` in that order, the `q` of 201 is 400 with `[{field: "q", code: "TOO_LONG"}]`, the `q` of 200 is 200 with empty `items` and `total` 0, and no body contains "abc" or "Ж"

#### Scenario: vocabulary/R2-S3 A search is a trimmed substring match on text, translation and context
- **GIVEN** a student with the entries "apple" / "яблоко", "pineapple" / "ананас" with context "A sweet fruit", and "Дом" / "house" with context "Мой дом большой"
- **WHEN** the student lists with `q` "  APPLE  ", with `q` "ананас", with `q` "sweet", with `q` "БОЛЬШОЙ", with `q` of three spaces, with `q` "" and with no `q`
- **THEN** the responses have `items` "apple" and "pineapple" (`total` 2), "pineapple" only, "pineapple" only, "Дом" only, and then the last three have all 3 entries with `total` 3

#### Scenario: vocabulary/R2-S4 Search treats ё and е as equal, and wildcards match themselves
- **GIVEN** a student with the entries "Ёлка", "ЕЛЬ", "100% sure", "a_b", "AxB" and "C:\dir"
- **WHEN** the student lists with `q` "елка", with `q` "ЁЛ", with `q` "%", with `q` "a_b" and with `q` "\"
- **THEN** the responses have `items` "Ёлка" only, "Ёлка" and "ЕЛЬ", "100% sure" only, "a_b" only and "C:\dir" only, each with the matching `total`

#### Scenario: vocabulary/R2-S5 Lesson groups stay together, lessons by newest entry, then entries with no lesson
- **GIVEN** a student with the entries, from oldest to newest, L1-a, no-lesson N1, L2-a, L1-b, N2, L2-b, L3-a, where the lessons L1, L2, L3 are open lessons of an assigned course, and two no-lesson entries N0a and N0b with the same `createdAt` older than all of these
- **WHEN** the student lists with `size` 3, page 0, 1 and 2
- **THEN** the items in order are L3-a, L2-b, L2-a, L1-b, L1-a, N2, N1, then N0a and N0b in order of their `id`, and the pages cut that one sequence, so a lesson's entries are never reordered across pages

#### Scenario: vocabulary/R2-S6 A deleted source or a lost assignment gives null and a closed lesson keeps its title
- **GIVEN** a student with entries from lesson A (open), lesson B (closed after the entry, with an item of B), lesson C (deleted by the teacher), and a course that is unassigned from the student with an entry in lesson D and an item of it, whose `lesson_id` and `item_id` are still set
- **WHEN** the student lists their entries, and again after the course is assigned again
- **THEN** the first list has A and B with `lesson` `{id, title}` (B keeps its title and its `itemId`), C with `lesson` null and `course` set, and the unassigned course's entry with `course` null, `lesson` null and `itemId` null in the no-lesson group, and no body contains the title of the unassigned course or of lesson D
- **AND** the second list shows `course`, `lesson` and `itemId` of D again

#### Scenario: vocabulary/R2-S7 Filters match the stored ids and another student's entries are never returned
- **GIVEN** students X and Y of teacher A with entries in course P (X: two in lesson L, one with no lesson) and in course Q, a student Z of teacher B with entries in a course of teacher B
- **WHEN** X lists with `courseId` P, with `lessonId` L, with both and `q` of one of L's words, with a `courseId` of a course not assigned to X, with the course of teacher B, with `q` of one of Z's words, with `courseId` "abc", and with no filter, and Y and Z list with no filter
- **THEN** the first three responses are 200 with X's own matching entries and the matching `total`, the next three are 200 with empty `items` and `total` 0, the `courseId` "abc" is 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "courseId", code: "INVALID_TYPE"}]`, and each unfiltered list holds only that student's entries with that student's `total`

#### Scenario: vocabulary/R2-S8 Only students with an active session list entries, before any 400
- **GIVEN** a logged-in teacher, a logged-in admin, a deactivated student with an old session and a client with no session
- **WHEN** each lists with `size` 0
- **THEN** the teacher and the admin get 403 `FORBIDDEN`, the others get 401 `UNAUTHENTICATED`, and none gets 400

### Requirement: R4 A teacher lists the entries of an own student
A teacher SHALL list an own student's entries with `GET /api/teacher/students/{studentId}/vocabulary`: `{items, total}`, `page`, `size`, `q`, filters and order as in R2, `Cache-Control: no-store`. Another teacher's, unknown or malformed `studentId` is 404 `NOT_FOUND`, before any 400 on the parameters; a deactivated student stays theirs. Only entries with the teacher's `teacher_id` are visible, listed and counted. Admin and student get 403 `FORBIDDEN`, no session 401, before any 400 or 404.

#### Scenario: vocabulary/R4-S1 The list shows the student's and the teacher's own entries with the exact properties
- **GIVEN** teacher A, a student of A with native language `ru`, a course of A with target language `en` and a course of A with target language `ru` for a second student of A with native language `en`, an entry "apple" / "яблоко" added by the first student, an entry "pear" / "груша" added by A, and for the second student an entry "Ёлка" / "fir tree" added by A
- **WHEN** A lists the entries of each student
- **THEN** both responses are 200 with `Cache-Control` containing `no-store`; the first has `total` 2 and 2 items, "apple" with `addedBy` "STUDENT" and "pear" with `addedBy` "TEACHER", each with exactly the properties of an R1 response (`id`, `text`, `translation`, `context`, `sourceLanguage`, `translationLanguage`, `course`, `lesson`, `itemId`, `addedBy`, `createdAt`, `updatedAt`) and `practice`, null; the second has `total` 1, "Ёлка" unchanged, `sourceLanguage` "ru" and `translationLanguage` "en"

#### Scenario: vocabulary/R4-S2 Paging, search, filters and order follow R2
- **GIVEN** a student of teacher A with 25 entries, among them the entries "pineapple" / "ананас" with context "A sweet fruit", "Ёлка" and "ЕЛЬ", and entries of two lessons of an assigned course in the groups and with the ties of R2-S5
- **WHEN** A lists with `size` 10 and `page` 0, 1 and 2, with no parameters, with `page` -1, `size` 101 and `courseId` "abc", with `q` "  ананас  ", with `q` "SWEET", with `q` "елка", with `courseId` and `lessonId` of the groups, and with `q` of 201 Cyrillic letters ("Ж")
- **THEN** the pages have 10, 10 and 5 items and `total` 25 with all items different, the list with no parameters has 20 items, the three bad parameters are 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "page", code: "INVALID_FORMAT"}]`, `[{field: "size", code: "INVALID_FORMAT"}]` and `[{field: "courseId", code: "INVALID_TYPE"}]` in that order, the searches match as in R2-S3 and R2-S4 ("Ёлка" is found by "елка"), the filtered lists hold only matching entries in the order of R2-S5, the `q` of 201 is 400 `TOO_LONG` on `q` and no body contains "Ж"

#### Scenario: vocabulary/R4-S3 Another teacher's student and another teacher's entries are not visible
- **GIVEN** teachers A and B, a student X of A with an entry made while X had the course of A (`teacher_id` A) and an entry in a course of B (`teacher_id` B, stored directly in the fixture), and a student Z of B with an entry
- **WHEN** A lists X's entries, lists X's entries with `q` of the text of B's entry, lists Z's entries, lists the entries of an unknown student id and of the id "abc", and B lists X's entries
- **THEN** A's first list is 200 with only the entry with `teacher_id` A and `total` 1, the search is 200 with empty `items` and `total` 0, the other three are 404 `NOT_FOUND` with `Cache-Control` containing `no-store` and a body that names no student, and B's list of X is 404 because X is not B's student

#### Scenario: vocabulary/R4-S4 Only a teacher with an active session lists, before any 400 or 404
- **GIVEN** a logged-in teacher, a logged-in admin, a student with an active session, a deactivated teacher with an old session and a client with no session, and a student id that the teacher does not own
- **WHEN** each lists that student's entries with `size` 0
- **THEN** the admin and the student get 403 `FORBIDDEN`, the deactivated teacher and the client get 401 `UNAUTHENTICATED`, none of these four gets 400 or 404, and the teacher gets 404 `NOT_FOUND` (not 400) because the student check comes before the paging check

#### Scenario: vocabulary/R4-S5 A student removed from the teacher is not found by any teacher endpoint
- **GIVEN** a student of teacher A with an entry added by A, a course of A assigned to the student, and A removing the student (`DELETE /api/teacher/students/{studentId}`, the same call as in student-enrolment)
- **WHEN** A lists the entries, lists the courses, adds an entry, and patches and deletes the entry
- **THEN** every response is 404 `NOT_FOUND`, none is 400 even for an invalid body, the entry is unchanged and is still in the student's own list

#### Scenario: vocabulary/R4-S6 An entry of a course that is no longer assigned is listed with no course
- **GIVEN** a student of teacher A with an entry in an assigned course of A, and A then unassigns the course from the student
- **WHEN** A lists the entries of the student
- **THEN** the entry is listed with `course` null, `lesson` null and `itemId` null, and the body contains no title of the course

### Requirement: R5 A teacher adds, edits and deletes entries of an own student
A teacher SHALL `POST` (201), `PATCH` or `DELETE` (204) entries of an own student at `/api/teacher/students/{studentId}/vocabulary[/{id}]`; edit and delete reach any R4-visible entry. `courseId` is an own course assigned to the student, else 404; a deactivated student is 404 on POST; both are re-checked under the locks. R1, R3 rules; `addedBy` `TEACHER`; `lessonId`, `itemId` ignored. Order: student 404, missing body 400, then POST field 400, course 404, 409; PATCH entry 404, field 400, 409.

#### Scenario: vocabulary/R5-S1 A teacher adds an entry with the exact properties and texts as sent
- **GIVEN** teacher A, a student of A with native language `ru`, a course of A with target language `en` assigned to the student, and a second student of A with native language `en` and a course of A with target language `ru` assigned to them
- **WHEN** A adds the entry `text` "  apple ", `translation` "яблоко", `context` "An apple a day." for the first student, with a valid `lessonId` and `itemId` in the body, and adds "Ёлка" / "fir tree" with `context` "   " for the second student, and adds "pear" / "груша" for the first student with `lessonId` "abc" and `itemId` 5, and "plum" / "слива" with an `itemId` and no `lessonId`
- **THEN** the first response is 201 with `Cache-Control` containing `no-store` and exactly the properties of an R1 response, `text` "  apple " as sent, `sourceLanguage` "en", `translationLanguage` "ru", `course` the course's `id` and `title`, `lesson` null, `itemId` null, `addedBy` "TEACHER" and `updatedAt` equal to `createdAt`; the stored row has the student as owner and A as `teacher_id`
- **AND** the second response is 201 with "Ёлка" keeping its ё, `sourceLanguage` "ru", `translationLanguage` "en" and `context` null
- **AND** "pear" and "plum" are 201 with `lesson` and `itemId` null (malformed or lone ids are ignored, never 400)

#### Scenario: vocabulary/R5-S2 A course that is foreign, unknown or not assigned is not found
- **GIVEN** a student of teacher A, a course of A assigned to the student, a course of A not assigned to the student, a course of teacher B assigned to a student of B, a course of B, an unknown course id, and a course of A the student was removed from
- **WHEN** A adds an entry for each of the five other courses
- **THEN** every response is 404 with `Cache-Control` containing `no-store`, no entry is stored and the body names neither the course nor its title
- **AND** with a valid body for the student of B, A gets 404 for the student, not for the course

#### Scenario: vocabulary/R5-S3 Bad fields name the failing field and the student is checked first
- **GIVEN** a student of teacher A, an assigned course of A with target language `ru`, and a student of teacher B
- **WHEN** A adds entries for the student of A with a blank `text`, a `translation` of 501 Cyrillic letters ("Ж"), a `context` of 1001 letters, a `text` of 201 letters ("Я"), no `courseId`, a `text` that is the number 5, a `text` containing NUL, and a `courseId` "abc", and adds an entry with a blank `text` and an unknown `courseId` for the student of A, and with a blank `text` for the student of B
- **THEN** the first eight responses are 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "text", code: "REQUIRED"}]`, `[{field: "translation", code: "TOO_LONG"}]`, `[{field: "context", code: "TOO_LONG"}]`, `[{field: "text", code: "TOO_LONG"}]`, `[{field: "courseId", code: "REQUIRED"}]`, `[{field: "text", code: "INVALID_TYPE"}]`, `[{field: "text", code: "INVALID_FORMAT"}]` and `[{field: "courseId", code: "INVALID_FORMAT"}]` in that order (the last is 400, not 404), the entry with the blank `text` and the unknown course is 400 `REQUIRED` on `text` (not 404), the one for the student of B is 404, no body contains "Ж", "Я" or the NUL text, and no entry is stored
- **AND** a `text` of 200 and a `translation` of 500 Cyrillic letters and a `context` of 1000 are accepted

#### Scenario: vocabulary/R5-S4 No target language or equal languages give no translation
- **GIVEN** a student of teacher A with native language `ru`, an assigned course of A with no target language, and an assigned course of A with target language `ru`
- **WHEN** A adds an entry for each course
- **THEN** both responses are 409 `TRANSLATION_NOT_APPLICABLE` with no `errors` and `Cache-Control` containing `no-store`, and no entry is stored

#### Scenario: vocabulary/R5-S5 The same word is a duplicate, also when the other entry is the student's or another teacher's
- **GIVEN** a student of teacher A with native language `en`, an assigned course of A with target language `ru`, the entry "Ёлка" added by the student, and the entry "Дом" with `teacher_id` of teacher B stored directly in the fixture
- **WHEN** A adds "елка", then "ЁЛКА", then "дом", then "Ёж", then " Ёж" (a leading space)
- **THEN** the first three responses are 409 `DUPLICATE_ENTRY` with no `errors` and bodies that do not contain the text, "Ёж" is 201, the padded " Ёж" is 201 as a different word, and the student has exactly 4 entries

#### Scenario: vocabulary/R5-S6 The limit counts all of the student's entries and comes before the duplicate check
- **GIVEN** `teachdash.vocabulary.max-per-student` set to 2, a student X of teacher A with one entry of their own and one entry with `teacher_id` of teacher B, a student Y of A with no entries, and an assigned course of A for both
- **WHEN** A adds a new word for X, adds a word that is also a duplicate for X, adds a word for Y, deletes the student's own entry of X and adds the new word for X again
- **THEN** A's first two answers are 409 `VOCABULARY_LIMIT_REACHED` with no `errors`, Y's is 201, and the last two answers are 204 and 201

#### Scenario: vocabulary/R5-S7 Parallel adds cannot make a duplicate or pass the limit
- **GIVEN** a student of teacher A with an assigned course with target language `ru`; and, in a second run, `teachdash.vocabulary.max-per-student` set to 2 with one entry of the student
- **WHEN** A sends 5 parallel requests that add "Ёлка", "елка", "ЁЛКА", "ЕЛКА" and "ёлка"; and in the second run 4 parallel requests that add four different words
- **THEN** in the first run exactly one response is 201, the others are 409 `DUPLICATE_ENTRY` and the student has one entry; in the second exactly one is 201, the others are 409 `VOCABULARY_LIMIT_REACHED` and the student has 2 entries

#### Scenario: vocabulary/R5-S8 A teacher edits and deletes the student's entries and their own
- **GIVEN** a student of teacher A with the entry "apple" / "яблоко" with context "An apple a day." added by the student, and the entry "Ёлка" / "fir tree" added by A
- **WHEN** A patches the first with `translation` "яблочко" only, then with `context` "  " and `text` "Pear", then with `{}`, then with only `foo` 1 and `courseId` of another course, patches the second with `text` "Ёж" and `translation` "hedgehog" and `context` "Мой ёж", then deletes "Pear", lists, deletes it again and patches it
- **THEN** every patch is 200 with `Cache-Control` containing `no-store` and the entry as in R3-S1 (changed fields only, `context` cleared by the blank value, the `{}` and unknown-property patches change nothing, Cyrillic texts as sent, `addedBy`, `teacher_id`, course and `createdAt` unchanged, `updatedAt` moved on each change); the first delete is 204 with `Cache-Control` containing `no-store`, the list holds "Ёж" only with `total` 1, and the second delete and the patch are 404
- **AND** the student's own list shows the same changes

#### Scenario: vocabulary/R5-S9 An entry of another teacher or student, an unknown or malformed id is not found
- **GIVEN** teachers A and B, a student X of A with an entry E1 with `teacher_id` A and an entry E2 with `teacher_id` B stored directly in the fixture, a student Z of B with an entry E3, and a student Y of A with an entry E4
- **WHEN** A patches and deletes E2 and E4 for X, E3 for X, E1 for Y, E3 for Z, an unknown id and the id "abc", each with a valid body, and once E2 with an invalid body, and B patches and deletes E1 and E2 for X
- **THEN** every response is 404 with `Cache-Control` containing `no-store`, none is 400, no body names an entry text (B's answers are 404 because X is not B's student), and E1 to E4 are unchanged and still listed for their owners
- **AND** a PATCH of E1 with no body and one with the body `null` are 400 `VALIDATION_FAILED` for E1 and for an unknown id alike, and the same two PATCHes for a student of B are 404

#### Scenario: vocabulary/R5-S10 A bad edit changes nothing, and an edit cannot make a duplicate
- **GIVEN** a student of teacher A with the entries "Ёлка" / "fir tree" and "Дом" / "house" (pair `ru` to `en`) added by the student and by A
- **WHEN** A patches "Дом" with a blank `text`, with `translation` "  ", with `text` of 201 characters, with `context` of 1001 characters, with `text` 5, with a `translation` containing NUL, with `text` "елка", then patches "Ёлка" with `text` "ЁЛКА"
- **THEN** the first six responses are 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "text", code: "REQUIRED"}]`, `[{field: "translation", code: "REQUIRED"}]`, `[{field: "text", code: "TOO_LONG"}]`, `[{field: "context", code: "TOO_LONG"}]`, `[{field: "text", code: "INVALID_TYPE"}]` and `[{field: "translation", code: "INVALID_FORMAT"}]` in that order, no body contains the rejected values, "елка" is 409 `DUPLICATE_ENTRY` with no `errors`, "Дом" is unchanged, and the last patch is 200

#### Scenario: vocabulary/R5-S11 Only a teacher with an active session writes, and a role or session error comes first
- **GIVEN** a logged-in admin, a student with an active session, a deactivated teacher with an old session, a client with no session, an entry and a student id the caller does not own
- **WHEN** each posts an invalid body and no body, patches (with a valid body and with no body) and deletes the entry's id, the id "abc" and an unknown id
- **THEN** the admin and the student get 403 `FORBIDDEN`, the deactivated teacher and the client get 401 `UNAUTHENTICATED`, never 400 or 404, and the entry is unchanged and no entry is stored

#### Scenario: vocabulary/R5-S12 The student works with a teacher-added entry through the student endpoints
- **GIVEN** a student of teacher A with an entry "pear" / "груша" added by A in an assigned course
- **WHEN** the student lists their entries, patches the entry with `translation` "груша садовая", and deletes it, and A then lists the student's entries
- **THEN** the list shows the entry with `addedBy` "TEACHER", the patch is 200 with `addedBy` "TEACHER" still and the new translation, the delete is 204, and A's list is empty with `total` 0

#### Scenario: vocabulary/R5-S13 A deactivated student of the teacher can be read, edited and cleaned, but gets no new entry
- **GIVEN** a deactivated student of teacher A with an entry "Ёлка" / "fir tree" added by A, an assigned course of A with target language `en` and native language `ru` of the student
- **WHEN** A lists the entries, reads the courses, patches the entry with `translation` "ель", adds "apple" / "яблоко", and deletes the entry
- **THEN** the list is 200 with the entry, the courses are 200 with the course, the patch is 200, the delete is 204, the add is 404 `NOT_FOUND` with `Cache-Control` containing `no-store` and no entry is stored; no response is 401

#### Scenario: vocabulary/R5-S14 A removal or an unassignment racing an add leaves no entry
- **GIVEN** a student of teacher A with one assigned course of A, run twice with a fresh fixture each time
- **WHEN** in the first run A removes the student (`DELETE /api/teacher/students/{studentId}`) and in the second A unassigns the course, each in parallel with an add of "Ёлка" through `Parallel`
- **THEN** in each run the removal or unassignment is 204, the add is 201 or 404 and never 500, the number of stored entries equals the number of 201 responses (0 or 1, so a 404 add stores nothing), and a further add after both calls finished is 404
