# vocabulary Specification

## Purpose
A student's personal dictionary: words and phrases of a course's target language saved with a translation into the student's native language and an optional context sentence, listed, searched, edited and deleted by the student only.

## Requirements

### Requirement: R1 A student adds an entry
A student SHALL add an entry with `POST /api/student/vocabulary`: `courseId`, `text` (1-200), `translation` (1-500), optional `context` (up to 1000), `lessonId`, `itemId` (needs `lessonId`); 201, texts as sent. The course must be assigned. The pair (course target language, student native language) is fixed at create; none or equal is 409 `TRANSLATION_NOT_APPLICABLE`. A duplicate (same pair, `text` equal ignoring case, ё = е) is 409 `DUPLICATE_ENTRY`; over 2000 is 409 `VOCABULARY_LIMIT_REACHED`.

#### Scenario: vocabulary/R1-S1 An entry is added with the exact properties, texts as sent and a blank context as null
- **GIVEN** a student with native language `ru` and a course with target language `en` of teacher A assigned to the student, and a second assigned course with target language `ru` for a student with native language `en` (a second student)
- **WHEN** the student adds the entry `text` "  apple ", `translation` "яблоко", `context` "An apple a day." for the first course, and the second student adds the entry `text` "Ёлка", `translation` "fir tree", `context` "   " and then the entry `text` "Дом", `translation` "house" with no `context`
- **THEN** the first response is 201 with `Cache-Control` containing `no-store` and exactly the properties `id`, `text`, `translation`, `context`, `sourceLanguage`, `translationLanguage`, `course`, `lesson`, `itemId`, `addedBy`, `createdAt` and `updatedAt`, with `text` "  apple " as sent, `sourceLanguage` "en", `translationLanguage` "ru", `course` the course's `id` and `title`, `lesson` null, `itemId` null, `addedBy` "STUDENT" and `updatedAt` equal to `createdAt`
- **AND** the stored row has the student as owner and teacher A as `teacher_id`
- **AND** the second student's responses are 201, "Ёлка" keeps its ё with `sourceLanguage` "ru" and `translationLanguage` "en", and both have `context` null

#### Scenario: vocabulary/R1-S2 An entry can name the lesson and the item it came from
- **GIVEN** a student, an assigned course with target language `en`, a lesson of that course open for the student with an item in one of its parts, and a second item in another lesson of the course
- **WHEN** the student adds an entry with that `lessonId` and the first item's `itemId` and a `context` that is not in the item's text
- **THEN** the response is 201 with `lesson` the lesson's `id` and `title`, `itemId` the item's id and the `context` as sent
- **AND** an entry with the same `lessonId` and the second item's id is 404
- **AND** an entry with only that `lessonId` and no `itemId` is 201 with `lesson` the lesson's `id` and `title` and `itemId` null

#### Scenario: vocabulary/R1-S3 A course that is not assigned is not found
- **GIVEN** a student, a course of the student's teacher that is not assigned to the student, a course of teacher B, an unknown course id, and a course the teacher removed the student from
- **WHEN** the student adds an entry for each of the four courses
- **THEN** every response is 404 with `Cache-Control` containing `no-store`, no entry is stored, and the body names neither the course nor its title

#### Scenario: vocabulary/R1-S4 A lesson or item the student cannot reach is not found
- **GIVEN** a student, an assigned course with target language `en`, a lesson of the course that is closed for the student, an open lesson of another assigned course, an unknown lesson id, and an open lesson with an item of a different lesson
- **WHEN** the student adds an entry with each of these `lessonId` values, and one with the open lesson and the other lesson's `itemId`
- **THEN** every response is 404 and no entry is stored

#### Scenario: vocabulary/R1-S5 Bad fields name the failing field without echoing the value
- **GIVEN** a student and an assigned course with target language `ru`, and an item of one of its lessons
- **WHEN** the student adds entries with a blank `text`, a `translation` of 501 Cyrillic letters ("Ж"), a `context` of 1001 Latin letters ("a"), a `text` of 201 Cyrillic letters ("Я"), no `courseId`, that `itemId` and no `lessonId`, a `text` that is the number 5, a `context` that is `true`, and a `text` containing NUL
- **THEN** every response is 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "text", code: "REQUIRED"}]`, `[{field: "translation", code: "TOO_LONG"}]`, `[{field: "context", code: "TOO_LONG"}]`, `[{field: "text", code: "TOO_LONG"}]`, `[{field: "courseId", code: "REQUIRED"}]`, `[{field: "lessonId", code: "REQUIRED"}]`, `[{field: "text", code: "INVALID_TYPE"}]`, `[{field: "context", code: "INVALID_TYPE"}]` and `[{field: "text", code: "INVALID_FORMAT"}]` in that order, no body contains "Ж", "Я" or the NUL text, and no entry is stored
- **AND** a `text` of 200 and a `translation` of 500 Cyrillic letters and a `context` of 1000 are accepted

#### Scenario: vocabulary/R1-S6 No target language or equal languages give no translation
- **GIVEN** a student with native language `ru`, an assigned course with no target language, an assigned course with target language `ru`, and a course of teacher B with no target language that is not assigned to the student
- **WHEN** the student adds an entry for each of the three courses
- **THEN** the first two responses are 409 with code `TRANSLATION_NOT_APPLICABLE` and no `errors`, the third is 404, no entry is stored, and each response carries `Cache-Control` containing `no-store`

#### Scenario: vocabulary/R1-S7 The same word again is a duplicate, ignoring case and ё only
- **GIVEN** a student with native language `en`, two assigned courses with target language `ru`, and the entry `text` "Ёлка" in the first course
- **WHEN** the student adds `text` "елка", then "ЁЛКА", then "Ёлка" for the second course with a different `translation`
- **THEN** every response is 409 with code `DUPLICATE_ENTRY` and no `errors`, the body does not contain the text, and the student still has exactly one entry

#### Scenario: vocabulary/R1-S8 Other cases, pairs, students and padded texts are not duplicates
- **GIVEN** students X and Y with native language `ru` of teacher A, an assigned course with target language `en`, and X's entry "Apple"
- **WHEN** X adds "APPLE", Y adds "apple", X adds " Apple" (a leading space), and, after X's native language is set to `de` by a direct update of the user row in the test fixture (no endpoint on main changes a student's native language), X adds "apple" again
- **THEN** X's first answer is 409 `DUPLICATE_ENTRY`, Y's is 201, X's padded text is 201 as a different word with the text as sent, and X's last answer is 201 with `translationLanguage` "de" while X's first entry still has `translationLanguage` "ru"

#### Scenario: vocabulary/R1-S9 Parallel requests cannot create a duplicate
- **GIVEN** a student and an assigned course with target language `ru`
- **WHEN** the student sends 5 parallel requests that add "Ёлка", "елка", "ЁЛКА", "ЕЛКА" and "ёлка"
- **THEN** exactly one response is 201, the others are 409 `DUPLICATE_ENTRY`, and the student has exactly one entry

#### Scenario: vocabulary/R1-S10 The per-student limit counts all of the student's entries
- **GIVEN** `teachdash.vocabulary.max-per-student` set to 2, student X with one entry in a pair `en` to `ru` and one in a pair `ru` to `en`, and student Y with no entries
- **WHEN** X adds a new word, X adds a word that is also a duplicate of one of X's entries, Y adds a word, and X deletes one entry and adds the new word again
- **THEN** X's first two answers are 409 `VOCABULARY_LIMIT_REACHED` with no `errors` (the limit comes before the duplicate check), Y's is 201, and X's last answers are 204 and 201

#### Scenario: vocabulary/R1-S11 Parallel requests at the limit cannot pass it
- **GIVEN** `teachdash.vocabulary.max-per-student` set to 2, a student with one entry and an assigned course with target language `ru`
- **WHEN** the student sends 4 parallel requests that add four different words
- **THEN** exactly one response is 201, the others are 409 `VOCABULARY_LIMIT_REACHED`, and the student has exactly 2 entries

#### Scenario: vocabulary/R1-S12 Only students with an active session add entries
- **GIVEN** a logged-in teacher, a logged-in admin, a deactivated student with an old session, a client with no session, and an invalid body and a course the user cannot reach in each request
- **WHEN** each of them posts an entry
- **THEN** the teacher and the admin get 403 `FORBIDDEN`, the others get 401 `UNAUTHENTICATED`, each before any 400 or 404, and no entry is stored

### Requirement: R2 A student lists their own entries
A student SHALL list their own entries with `GET /api/student/vocabulary`: `{items, total}`, `Cache-Control: no-store`. `page`, `size` and `q` follow list-paging R1; `courseId` and `lessonId` filter on the stored ids. Entries of one lesson stay together (lessons by newest entry first), then entries with no lesson; ties by `id`. `course` and `lesson` are `{id, title}`, null when the source is deleted or the course is no longer assigned; `itemId` is null whenever `lesson` is null.

#### Scenario: vocabulary/R2-S1 The list has the exact properties and the total
- **GIVEN** a student with a course entry, a lesson entry with an item, and an entry in Cyrillic ("Ёлка", `ru` course)
- **WHEN** the student lists their entries
- **THEN** the response is 200 with `Cache-Control` containing `no-store`, `total` 3 and 3 items, each with exactly the properties of an R1 response, the lesson entry with `lesson` `{id, title}` and `itemId`, the others with `lesson` null, and "Ёлка" unchanged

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

### Requirement: R3 A student edits and deletes their own entries
A student SHALL edit an entry with `PATCH /api/student/vocabulary/{id}` (create rules) and delete it with `DELETE` (204). Absent or null keeps a value, a blank `text` or `translation` is 400 `REQUIRED`, a blank `context` clears it, unknown properties are ignored. A missing or `null` body is 400 for any id; another student's, unknown or malformed id is 404. Entries outlive a closed lesson and a removed student, go with the student or teacher, and lose source ids when the source is deleted.

#### Scenario: vocabulary/R3-S1 An edit changes the given fields only, and a delete removes the entry
- **GIVEN** a student with the entry "apple" / "яблоко" with context "An apple a day." in a lesson, the entry "Ёлка" / "fir tree" and a course for each language
- **WHEN** the student patches the first with `translation` "яблочко" only, then with `context` null and `text` null, then with `context` "  " and `text` "Pear", then with `{}`, then with only `foo` 1, `courseId` of another course and `sourceLanguage` "de", and patches the second with `text` "Ёж" and `translation` "hedgehog" and `context` "Мой ёж"; then deletes "Pear", lists, deletes it again, patches it, and adds "pear" again
- **THEN** every patch is 200 with `Cache-Control` containing `no-store` and the entry, the first changes only `translation`, the null patch changes nothing, the third clears `context` and sets `text` "Pear", the `{}` and the unknown-property patches change nothing (the course, lesson, languages and `itemId` are as before), the last has the Cyrillic texts as sent, and `id`, `course`, `lesson`, `itemId`, languages, `addedBy` and `createdAt` never change while `updatedAt` moves on each change of a value
- **AND** the first delete is 204 with `Cache-Control` containing `no-store`, the list holds "Ёж" only with `total` 1, the second delete and the patch are 404, and the new entry is 201

#### Scenario: vocabulary/R3-S2 A bad edit changes nothing
- **GIVEN** a student with one entry
- **WHEN** the student patches with a blank `text`, with `translation` "  ", with `text` of 201 characters, with `context` of 1001 characters, with `text` 5, with `context` `true`, and with a `translation` containing NUL
- **THEN** the responses are 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "text", code: "REQUIRED"}]`, `[{field: "translation", code: "REQUIRED"}]`, `[{field: "text", code: "TOO_LONG"}]`, `[{field: "context", code: "TOO_LONG"}]`, `[{field: "text", code: "INVALID_TYPE"}]`, `[{field: "context", code: "INVALID_TYPE"}]` and `[{field: "translation", code: "INVALID_FORMAT"}]`, no body contains the rejected values, and the entry is unchanged

#### Scenario: vocabulary/R3-S3 An edit cannot make a duplicate, and the entry itself is not one
- **GIVEN** a student with the entries "Ёлка" / "fir tree" and "Дом" / "house" (pair `ru` to `en`)
- **WHEN** the student patches "Дом" with `text` "елка", then patches "Ёлка" with `text` "ЁЛКА", then with `text` "Ёлка" and a new `translation`
- **THEN** the first response is 409 `DUPLICATE_ENTRY` with no `errors` and "Дом" is unchanged, and the others are 200

#### Scenario: vocabulary/R3-S4 Parallel edits cannot make a duplicate
- **GIVEN** a student with the entries "apple" / "яблоко", "pear" / "груша" and "plum" / "слива", all in the same pair
- **WHEN** the student sends two parallel patches that set "pear" and "plum" to the text "Fig" and "fig"
- **THEN** exactly one response is 200, the other is 409 `DUPLICATE_ENTRY`, and exactly one of the two entries has the text "Fig" or "fig"

#### Scenario: vocabulary/R3-S5 Another student's, unknown and malformed ids are not found
- **GIVEN** students X and Y of teacher A with entries, student Z of teacher B with an entry, and the entry ids of Y and Z
- **WHEN** X patches and deletes the ids of Y and of Z, an unknown id and the id "abc", each with a valid body, and once with an invalid body for Y's id
- **THEN** every response is 404 with `Cache-Control` containing `no-store`, none of these requests is 400, and the entries of Y and Z are unchanged and still listed for their owners
- **AND** a PATCH with no body and one with the body `null`, for Y's id and for an unknown id, are 400 with the same body for both ids

#### Scenario: vocabulary/R3-S6 Only students with an active session edit, and a role or session error comes first
- **GIVEN** a logged-in teacher, a logged-in admin, a deactivated student with an old session, a client with no session, and an entry
- **WHEN** each patches and deletes the entry's id, the id "abc" and an unknown id
- **THEN** the teacher and the admin get 403 `FORBIDDEN`, the others get 401 `UNAUTHENTICATED`, never 404, and the entry is unchanged

#### Scenario: vocabulary/R3-S7 Entries stay when a lesson is closed or the student is removed from the course
- **GIVEN** a student with entries from an open lesson of an assigned course of teacher A
- **WHEN** the teacher closes the lesson, and then removes the student from the course (`DELETE /api/teacher/courses/{courseId}/students/{studentId}`, the same call as unassigning)
- **THEN** after each step the student's list still holds every entry (after the removal with `course` and `lesson` null), the student can still patch and delete them, and the stored `teacher_id` is unchanged

#### Scenario: vocabulary/R3-S8 Entries are deleted with the student and with the owning teacher
- **GIVEN** students X and Y of teacher A with entries in A's course, and student Z of teacher B with entries in B's course
- **WHEN** X's user row is deleted and later teacher A's user row is deleted, each by a direct delete in the test fixture (no endpoint on main deletes a user; admin can only deactivate)
- **THEN** after the first deletion X's entries are gone and Y's and Z's remain, and after the second Y's entries are gone and Z's remain

#### Scenario: vocabulary/R3-S9 Deleting the source keeps the entry and clears the source ids
- **GIVEN** a student with the entries "apple" (`en` course) and "Ёлка" (`ru` course), each with a lesson and an item
- **WHEN** the item, then the lesson, then the course of each entry is deleted by the teacher
- **THEN** after the item the entry has `itemId` null and its lesson, after the lesson `lesson` null and its course, and after the course `course` null; the entry stays listed with its text, translation, context, languages and `createdAt`, and the stored `course_id`, `lesson_id` and `item_id` are null
