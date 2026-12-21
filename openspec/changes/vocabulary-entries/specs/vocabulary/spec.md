## Purpose
A student's personal dictionary: words and phrases of a course's target language saved with a translation into the student's native language and an optional context sentence, listed, searched, edited and deleted by the student only.

## ADDED Requirements

### Requirement: R1 A student adds an entry
A student SHALL add an entry with `POST /api/student/vocabulary`: `courseId`, `text` (1-200), `translation` (1-500), optional `context` (up to 1000), `lessonId`, `itemId`; answered 201 with the entry. The course must be assigned. The pair (course target language, student native language) is fixed at create; none or equal is 409 `TRANSLATION_NOT_APPLICABLE`. A duplicate (same pair, `text` ignoring case and ё = е) is 409 `DUPLICATE_ENTRY`; over 2000 entries is 409 `VOCABULARY_LIMIT_REACHED`.

#### Scenario: vocabulary/R1-S1 An English word is added with the exact properties
- **GIVEN** a student with native language `ru` and a course with target language `en` of teacher A assigned to the student
- **WHEN** the student adds the entry `text` "  apple ", `translation` "яблоко", `context` "An apple a day." for that course
- **THEN** the response is 201 with `Cache-Control` containing `no-store` and exactly the properties `id`, `text`, `translation`, `context`, `sourceLanguage`, `translationLanguage`, `course`, `lesson`, `itemId`, `addedBy`, `createdAt` and `updatedAt`, with `text` "  apple " as sent, `sourceLanguage` "en", `translationLanguage` "ru", `course` the course's `id` and `title`, `lesson` null, `itemId` null, `addedBy` "STUDENT" and `updatedAt` equal to `createdAt`
- **AND** the stored row has the student as owner and teacher A as `teacher_id`

#### Scenario: vocabulary/R1-S2 A Russian word keeps its Cyrillic and a blank context becomes null
- **GIVEN** a student with native language `en` and a course with target language `ru` assigned to the student
- **WHEN** the student adds the entry `text` "Ёлка", `translation` "fir tree", `context` "   ", and then the entry `text` "Дом", `translation` "house", with no `context`
- **THEN** both responses are 201, the first has `text` "Ёлка", `sourceLanguage` "ru", `translationLanguage` "en" and `context` null, the second has `context` null, and the stored text of the first is "Ёлка" with the ё kept

#### Scenario: vocabulary/R1-S3 An entry can name the lesson and the item it came from
- **GIVEN** a student, an assigned course with target language `en`, a lesson of that course open for the student with an item in one of its parts, and a second item in another lesson of the course
- **WHEN** the student adds an entry with that `lessonId` and the first item's `itemId` and a `context` that is not in the item's text
- **THEN** the response is 201 with `lesson` the lesson's `id` and `title`, `itemId` the item's id and the `context` as sent
- **AND** an entry with the same `lessonId` and the second item's id is 404

#### Scenario: vocabulary/R1-S4 A course that is not assigned is not found
- **GIVEN** a student, a course of the student's teacher that is not assigned to the student, a course of teacher B, and an unknown course id
- **WHEN** the student adds an entry for each of the three courses
- **THEN** every response is 404 with `Cache-Control` containing `no-store`, no entry is stored, and the body names neither the course nor its title
- **AND** a student whose teacher removed them from the course gets 404 the same way

#### Scenario: vocabulary/R1-S5 A lesson or item the student cannot reach is not found
- **GIVEN** a student, an assigned course with target language `en`, a lesson of the course that is closed for the student, an open lesson of another assigned course, an unknown lesson id, and an open lesson with an item of a different lesson
- **WHEN** the student adds an entry with each of these `lessonId` values, and one with the open lesson and the other lesson's `itemId`
- **THEN** every response is 404 and no entry is stored

#### Scenario: vocabulary/R1-S6 An item without a lesson is rejected
- **GIVEN** a student, an assigned course and an item of one of its lessons
- **WHEN** the student adds an entry with that `itemId` and no `lessonId`
- **THEN** the response is 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "lessonId", code: "REQUIRED"}]`, and no entry is stored

#### Scenario: vocabulary/R1-S7 Bad fields name the failing field without echoing the value
- **GIVEN** a student and an assigned course with target language `ru`
- **WHEN** the student adds entries with a blank `text`, a `translation` of 501 Cyrillic letters ("Ж"), a `context` of 1001 Latin letters ("a"), a `text` of 201 Cyrillic letters ("Я"), and no `courseId`
- **THEN** every response is 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "text", code: "REQUIRED"}]`, `[{field: "translation", code: "TOO_LONG"}]`, `[{field: "context", code: "TOO_LONG"}]`, `[{field: "text", code: "TOO_LONG"}]` and `[{field: "courseId", code: "REQUIRED"}]` in that order, no body contains "Ж" or "Я", and no entry is stored
- **AND** a `text` of 200 and a `translation` of 500 Cyrillic letters and a `context` of 1000 are accepted

#### Scenario: vocabulary/R1-S8 No target language or equal languages give no translation
- **GIVEN** a student with native language `ru`, an assigned course with no target language, an assigned course with target language `ru`, and a course of teacher B with no target language that is not assigned to the student
- **WHEN** the student adds an entry for each of the three courses
- **THEN** the first two responses are 409 with code `TRANSLATION_NOT_APPLICABLE` and no `errors`, the third is 404, no entry is stored, and each response carries `Cache-Control` containing `no-store`

#### Scenario: vocabulary/R1-S9 The same word again is a duplicate, ignoring case and ё
- **GIVEN** a student with native language `en`, two assigned courses with target language `ru`, and the entry `text` "Ёлка" in the first course
- **WHEN** the student adds `text` "елка", then "ЁЛКА", then "Ёлка" for the second course, then "Елка " with a different `translation`
- **THEN** every response is 409 with code `DUPLICATE_ENTRY` and no `errors`, the body does not contain the text, and the student still has exactly one entry

#### Scenario: vocabulary/R1-S10 Case folding also applies to Latin, and other pairs and other students are not duplicates
- **GIVEN** students X and Y with native language `ru` of teacher A, an assigned course with target language `en`, and X's entry "Apple"
- **WHEN** X adds "APPLE", Y adds "apple", and after the teacher changes X's native language to `de`, X adds "apple" again
- **THEN** X's first answer is 409 `DUPLICATE_ENTRY`, Y's is 201, and X's last answer is 201 with `translationLanguage` "de" and X's first entry still has `translationLanguage` "ru"

#### Scenario: vocabulary/R1-S11 Parallel requests cannot create a duplicate
- **GIVEN** a student and an assigned course with target language `ru`
- **WHEN** the student sends 5 parallel requests that add "Ёлка", "елка", "ЁЛКА", "Елка" and "ёлка"
- **THEN** exactly one response is 201, the others are 409 `DUPLICATE_ENTRY`, and the student has exactly one entry

#### Scenario: vocabulary/R1-S12 The per-student limit counts all of the student's entries
- **GIVEN** `teachdash.vocabulary.max-per-student` set to 2, student X with one entry in a pair `en` to `ru` and one in a pair `ru` to `en`, and student Y with no entries
- **WHEN** X adds a new word, X adds a word that is also a duplicate of one of X's entries, Y adds a word, and X deletes one entry and adds the new word again
- **THEN** X's first two answers are 409 `VOCABULARY_LIMIT_REACHED` with no `errors` (the limit comes before the duplicate check), Y's is 201, and X's last answers are 204 and 201

#### Scenario: vocabulary/R1-S13 Parallel requests at the limit cannot pass it
- **GIVEN** `teachdash.vocabulary.max-per-student` set to 2, a student with one entry and an assigned course with target language `ru`
- **WHEN** the student sends 4 parallel requests that add four different words
- **THEN** exactly one response is 201, the others are 409 `VOCABULARY_LIMIT_REACHED`, and the student has exactly 2 entries

#### Scenario: vocabulary/R1-S14 Only students with an active session add entries
- **GIVEN** a logged-in teacher, a logged-in admin, a deactivated student with an old session, a client with no session, and an invalid body and a course the user cannot reach in each request
- **WHEN** each of them posts an entry
- **THEN** the teacher and the admin get 403 `FORBIDDEN`, the others get 401 `UNAUTHENTICATED`, each before any 400 or 404, and no entry is stored

### Requirement: R2 A student lists their own entries
A student SHALL list their own entries with `GET /api/student/vocabulary`: `{items, total}`, `Cache-Control: no-store`. `page`, `size` and `q` follow list-paging R1 (`q` matches `text`, `translation` or `context`); `courseId` and `lessonId` filter on the stored ids. Entries of one lesson stay together (lessons by newest entry, newest first), then entries with no lesson; ties by `id`. `course` and `lesson` are `{id, title}`, null when the source is deleted or the course is no longer assigned.

#### Scenario: vocabulary/R2-S1 The list has the exact properties and the total
- **GIVEN** a student with a course entry, a lesson entry with an item, and an entry in Cyrillic ("Ёлка", `ru` course)
- **WHEN** the student lists their entries
- **THEN** the response is 200 with `Cache-Control` containing `no-store`, `total` 3 and 3 items, each with exactly the properties of an R1 response, the lesson entry with `lesson` `{id, title}` and `itemId`, the others with `lesson` null, and "Ёлка" unchanged

#### Scenario: vocabulary/R2-S2 Pages, defaults and a page past the end
- **GIVEN** a student with 25 entries
- **WHEN** the student lists with `size` 10 and `page` 0, 1, 2 and 5, and with no `page` and no `size`
- **THEN** the responses are 200 with 10, 10, 5 and 0 items and `total` 25, the 25 items are all different, and the list with no parameters has 20 items and `total` 25, the same as `page` 0 and `size` 20

#### Scenario: vocabulary/R2-S3 Out-of-range paging parameters are rejected
- **GIVEN** a student
- **WHEN** the student lists with `page` -1, with `size` 0, with `size` 101, with `size` 1.5 and with `page` abc
- **THEN** every response is 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "page", code: "INVALID_FORMAT"}]`, `[{field: "size", code: "INVALID_FORMAT"}]`, `[{field: "size", code: "INVALID_FORMAT"}]`, `[{field: "size", code: "INVALID_TYPE"}]` and `[{field: "page", code: "INVALID_TYPE"}]` in that order, and no body contains "abc"
- **AND** `size` 100 is accepted

#### Scenario: vocabulary/R2-S4 A search text over 200 characters is rejected
- **GIVEN** a student with one entry
- **WHEN** the student lists with `q` of 201 Cyrillic letters ("Ж"), and then of 200
- **THEN** the first response is 400 with `errors` exactly `[{field: "q", code: "TOO_LONG"}]` and no body contains "Ж", and the second is 200 with empty `items` and `total` 0

#### Scenario: vocabulary/R2-S5 A search is a trimmed substring match on text, translation and context
- **GIVEN** a student with the entries "apple" / "яблоко", "pineapple" / "ананас" with context "A sweet fruit", and "Дом" / "house" with context "Мой дом большой"
- **WHEN** the student lists with `q` "  APPLE  ", with `q` "ананас", with `q` "sweet", with `q` "БОЛЬШОЙ", with `q` of three spaces, with `q` "" and with no `q`
- **THEN** the responses have `items` "apple" and "pineapple" (`total` 2), "pineapple" only, "pineapple" only, "Дом" only, and then the last three have all 3 entries with `total` 3

#### Scenario: vocabulary/R2-S6 Search treats ё and е as equal, and wildcards match themselves
- **GIVEN** a student with the entries "Ёлка", "ЕЛЬ", "100% sure", "a_b", "AxB" and "C:\dir"
- **WHEN** the student lists with `q` "елка", with `q` "ЁЛ", with `q` "%", with `q` "a_b" and with `q` "\"
- **THEN** the responses have `items` "Ёлка" only, "Ёлка" and "ЕЛЬ", "100% sure" only, "a_b" only and "C:\dir" only, each with the matching `total`

#### Scenario: vocabulary/R2-S7 Lesson groups stay together, lessons by newest entry, then entries with no lesson
- **GIVEN** a student with the entries, from oldest to newest, L1-a, no-lesson N1, L2-a, L1-b, N2, L2-b, L3-a, where the lessons L1, L2, L3 are open lessons of an assigned course, and two no-lesson entries N0a and N0b with the same `createdAt` older than all of these
- **WHEN** the student lists with `size` 3, page 0, 1 and 2
- **THEN** the items in order are L3-a, L2-b, L2-a, L1-b, L1-a, N2, N1, then N0a and N0b in order of their `id`, and the pages cut that one sequence, so a lesson's entries are never reordered across pages

#### Scenario: vocabulary/R2-S8 A deleted source or a lost assignment gives null and a closed lesson keeps its title
- **GIVEN** a student with entries from lesson A (open), lesson B (closed after the entry), lesson C (deleted by the teacher), and a course that is unassigned from the student with an entry in lesson D, whose `lesson_id` is still set
- **WHEN** the student lists their entries, and again after the course is assigned again
- **THEN** the first list has A and B with `lesson` `{id, title}`, C with `lesson` null and `course` set, and the unassigned course's entry with `course` null and `lesson` null in the no-lesson group, and no body contains the title of the unassigned course or of lesson D
- **AND** the second list shows `course` and `lesson` of D again

#### Scenario: vocabulary/R2-S9 Filters match the stored ids
- **GIVEN** a student with entries in course P (two in lesson L, one with no lesson) and in course Q, and another student's entry in course P
- **WHEN** the student lists with `courseId` P, with `lessonId` L, with both and `q` of one of L's words, with a `courseId` of a course not assigned to the student, and with `courseId` "abc"
- **THEN** the first three responses are 200 with the student's own matching entries and the matching `total`, the fourth is 200 with empty `items` and `total` 0, and the fifth is 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "courseId", code: "INVALID_TYPE"}]`

#### Scenario: vocabulary/R2-S10 Another student's entries are never returned or counted
- **GIVEN** students X and Y of teacher A with entries in the same course, a student Z of teacher B with entries in a course of teacher B, and `ru` and `en` words in each
- **WHEN** X, Y and Z each list their entries, and X lists with `courseId` of teacher B's course and with `q` of one of Z's words
- **THEN** each list holds only that student's entries with that student's `total`, and X's two filtered lists are 200 with empty `items` and `total` 0

#### Scenario: vocabulary/R2-S11 Only students with an active session list entries, before any 400
- **GIVEN** a logged-in teacher, a logged-in admin, a deactivated student with an old session and a client with no session
- **WHEN** each lists with `size` 0
- **THEN** the teacher and the admin get 403 `FORBIDDEN`, the others get 401 `UNAUTHENTICATED`, and none gets 400

### Requirement: R3 A student edits and deletes their own entries
A student SHALL edit an entry with `PATCH /api/student/vocabulary/{id}` (`text`, `translation`, `context`; the rules and duplicate check of create; other fields 400 `UNKNOWN_FIELD`; 200 with the entry) and delete it with `DELETE` (204). Another student's, unknown or malformed id is 404. Entries outlive a closed lesson, an unassigned course and a removed student, go with the student or the owning teacher, and lose source ids when the source is deleted.

#### Scenario: vocabulary/R3-S1 An edit changes the given fields only
- **GIVEN** a student with the entry "apple" / "яблоко" with context "An apple a day." in a lesson, and the entry "Ёлка" / "fir tree"
- **WHEN** the student patches the first with `translation` "яблочко" only, then with `context` null, then with `context` "  " and `text` "Pear", and patches the second with `text` "Ёж" and `translation` "hedgehog" and `context` "Мой ёж"
- **THEN** every response is 200 with `Cache-Control` containing `no-store` and the entry, the first changes only `translation`, the second clears `context`, the third clears it again and sets `text` "Pear", the last has the Cyrillic texts as sent, and `id`, `course`, `lesson`, `itemId`, languages, `addedBy` and `createdAt` never change while `updatedAt` moves on each change
- **AND** patching with `{}` is 200 with the entry unchanged

#### Scenario: vocabulary/R3-S2 A bad edit changes nothing
- **GIVEN** a student with one entry
- **WHEN** the student patches with `text` null, with `translation` "  ", with `text` of 201 characters, with `context` of 1001 characters, and with `courseId`, `lessonId`, `itemId`, `sourceLanguage` and `translationLanguage` one by one
- **THEN** the responses are 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "text", code: "REQUIRED"}]`, `[{field: "translation", code: "REQUIRED"}]`, `[{field: "text", code: "TOO_LONG"}]`, `[{field: "context", code: "TOO_LONG"}]` and, for the five other fields, `[{field: "<that field>", code: "UNKNOWN_FIELD"}]`, no body contains the rejected values, and the entry is unchanged

#### Scenario: vocabulary/R3-S3 An edit cannot make a duplicate, and the entry itself is not one
- **GIVEN** a student with the entries "Ёлка" / "fir tree" and "Дом" / "house" (pair `ru` to `en`)
- **WHEN** the student patches "Дом" with `text` "елка", then patches "Ёлка" with `text` "ЁЛКА", then with `text` "Ёлка" and a new `translation`
- **THEN** the first response is 409 `DUPLICATE_ENTRY` with no `errors` and "Дом" is unchanged, and the others are 200

#### Scenario: vocabulary/R3-S4 Parallel edits cannot make a duplicate
- **GIVEN** a student with the entries "apple" / "яблоко", "pear" / "груша" and "plum" / "слива", all in the same pair
- **WHEN** the student sends two parallel patches that set "pear" and "plum" to the text "Fig" and "fig"
- **THEN** exactly one response is 200, the other is 409 `DUPLICATE_ENTRY`, and exactly one of the two entries has the text "Fig" or "fig"

#### Scenario: vocabulary/R3-S5 A deleted entry is gone and its text can be added again
- **GIVEN** a student with the entries "Ёлка" and "apple" and a course for each language
- **WHEN** the student deletes "Ёлка", lists, deletes it again, patches it, and adds "ёлка" again
- **THEN** the first delete is 204 with `Cache-Control` containing `no-store`, the list holds "apple" only with `total` 1, the second delete and the patch are 404, and the new entry is 201

#### Scenario: vocabulary/R3-S6 Another student's, unknown and malformed ids are not found
- **GIVEN** students X and Y of teacher A with entries, student Z of teacher B with an entry, and the entry ids of Y and Z
- **WHEN** X patches and deletes the ids of Y and of Z, an unknown id and the id "abc", each with a valid body, and once with an invalid body for Y's id
- **THEN** every response is 404 with `Cache-Control` containing `no-store`, none is 400, and the entries of Y and Z are unchanged and still listed for their owners

#### Scenario: vocabulary/R3-S7 Only students with an active session edit, and a role or session error comes first
- **GIVEN** a logged-in teacher, a logged-in admin, a deactivated student with an old session, a client with no session, and an entry
- **WHEN** each patches and deletes the entry's id, the id "abc" and an unknown id
- **THEN** the teacher and the admin get 403 `FORBIDDEN`, the others get 401 `UNAUTHENTICATED`, never 404, and the entry is unchanged

#### Scenario: vocabulary/R3-S8 Entries stay when a lesson is closed, a course is unassigned or the student is removed
- **GIVEN** a student with entries from an open lesson of an assigned course of teacher A
- **WHEN** the teacher closes the lesson, then unassigns the course, and then removes the student
- **THEN** after each step the student's list still holds every entry (after the unassign with `course` and `lesson` null), the student can still patch and delete them, and the stored `teacher_id` is unchanged

#### Scenario: vocabulary/R3-S9 Entries are deleted with the student and with the owning teacher
- **GIVEN** students X and Y of teacher A with entries in A's course, student Z of teacher B with entries in B's course, and an entry of X from teacher A's course
- **WHEN** X's account is deleted, and later teacher A's account is deleted
- **THEN** after the first deletion X's entries are gone and Y's and Z's remain, and after the second Y's entries are gone and Z's remain

#### Scenario: vocabulary/R3-S10 Deleting the source keeps the entry and clears the source ids
- **GIVEN** a student with the entries "apple" (`en` course) and "Ёлка" (`ru` course), each with a lesson and an item
- **WHEN** the item, then the lesson, then the course of each entry is deleted by the teacher
- **THEN** after the item the entry has `itemId` null and its lesson, after the lesson `lesson` null and its course, and after the course `course` null; the entry stays listed with its text, translation, context, languages and `createdAt`, and the stored `course_id`, `lesson_id` and `item_id` are null
