# vocabulary Specification

## Purpose
A student's personal dictionary: words and phrases of a course's target language saved with a translation into the student's native language and an optional context sentence, listed, searched, edited and deleted by the student and by the student's teacher.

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
- **WHEN** X adds "APPLE", Y adds "apple", X adds " Apple" (a leading space), and, after X's native language is set to `de` by a direct update of the user row in the test fixture (a fixture shortcut; the teacher's `PATCH /api/teacher/students/{id}` also changes it), X adds "apple" again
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

### Requirement: R4 A teacher lists the entries of an own student
A teacher SHALL list an own student's entries with `GET /api/teacher/students/{studentId}/vocabulary`: `{items, total}`, `page`, `size`, `q`, filters and order as in R2, `Cache-Control: no-store`. Another teacher's, unknown or malformed `studentId` is 404 `NOT_FOUND`, before any 400 on the parameters; a deactivated student stays theirs. Only entries with the teacher's `teacher_id` are visible, listed and counted. Admin and student get 403 `FORBIDDEN`, no session 401, before any 400 or 404.

#### Scenario: vocabulary/R4-S1 The list shows the student's and the teacher's own entries with the exact properties
- **GIVEN** teacher A, a student of A with native language `ru`, a course of A with target language `en` and a course of A with target language `ru` for a second student of A with native language `en`, an entry "apple" / "яблоко" added by the first student, an entry "pear" / "груша" added by A, and for the second student an entry "Ёлка" / "fir tree" added by A
- **WHEN** A lists the entries of each student
- **THEN** both responses are 200 with `Cache-Control` containing `no-store`; the first has `total` 2 and 2 items, "apple" with `addedBy` "STUDENT" and "pear" with `addedBy` "TEACHER", each with exactly the properties of a student's list item (`id`, `text`, `translation`, `context`, `sourceLanguage`, `translationLanguage`, `course`, `lesson`, `itemId`, `addedBy`, `createdAt`, `updatedAt`); the second has `total` 1, "Ёлка" unchanged, `sourceLanguage` "ru" and `translationLanguage` "en"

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
- **THEN** the first response is 201 with `Cache-Control` containing `no-store` and exactly the properties of a student's list item, `text` "  apple " as sent, `sourceLanguage` "en", `translationLanguage` "ru", `course` the course's `id` and `title`, `lesson` null, `itemId` null, `addedBy` "TEACHER" and `updatedAt` equal to `createdAt`; the stored row has the student as owner and A as `teacher_id`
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

### Requirement: R9 A teacher reads the courses where entries for an own student are allowed
A teacher SHALL read the courses for the add dialog with `GET /api/teacher/students/{studentId}/vocabulary/courses`: `{nativeLanguage, courses: [{id, title, targetLanguage}]}`, unpaged, by `title` (`und-x-icu`, then `id`), `Cache-Control: no-store`. A course is listed when it is the teacher's, assigned to the student, and its target language is set and differs from the student's native one; the cap does not filter. Scoping and errors as in R4.

#### Scenario: vocabulary/R9-S1 The courses are the teacher's own, assigned, with a usable pair, by title
- **GIVEN** a student of teacher A with native language `ru`, assigned courses of A "Beta" (target `en`), "Alpha a" (target `en`), "alpha b" (target `de`) and "Ёж" (target `en`), assigned courses of A with target `ru` and with no target language, an unassigned course of A with target `en`, and a course of teacher B with target `en`, assigned to a student of B
- **WHEN** A reads the courses of the student
- **THEN** the response is 200 with `Cache-Control` containing `no-store`, `nativeLanguage` "ru" and `courses` exactly "Alpha a", "alpha b", "Beta", "Ёж" (`und-x-icu` order: case does not decide before the letters do, Cyrillic after Latin), each with exactly `id`, `title` and `targetLanguage`, and no body contains the title of an excluded course

#### Scenario: vocabulary/R9-S2 No usable course gives an empty list, and a full dictionary does not hide a course
- **GIVEN** a student of teacher A with native language `en` and only a course of A with target language `en` assigned, and a second student of A with the cap `teachdash.vocabulary.max-per-student` set to 1 and one entry, and an assigned course of A with target `ru`
- **WHEN** A reads the courses of each student
- **THEN** both responses are 200, the first has `nativeLanguage` "en" and `courses` `[]`, and the second lists the course with `nativeLanguage` "en"

#### Scenario: vocabulary/R9-S3 Another teacher's student, a removed student and every role or session error
- **GIVEN** teachers A and B, a student of B, a student of A that A has removed, an unknown student id, the id "abc", a logged-in admin, a student with an active session, a deactivated teacher with an old session and a client with no session
- **WHEN** A reads the courses of the student of B, of the removed student, of the unknown id and of "abc", B reads the courses of a student of A, and the admin, the student, the deactivated teacher and the client each read the courses of a student of A
- **THEN** A's four responses and B's are 404 `NOT_FOUND` with `Cache-Control` containing `no-store`, the admin and the student get 403 `FORBIDDEN`, and the deactivated teacher and the client get 401 `UNAUTHENTICATED`

### Requirement: R10 A student imports entries from pasted lines
A student SHALL import with `POST /api/student/vocabulary/import` `{courseId, text}`: one entry per line, split at the first TAB, else at the first spaced hyphen, en or em dash, parts trimmed (word 1-200, translation 1-500). Course and pair as in R1. `text`: up to 60000 characters, 1-300 non-blank lines. Valid lines are added together, others reported by line number, duplicates skipped; over the per-student cap nothing is added. 200 `{added, skipped, rejected}`, `Cache-Control: no-store`.

#### Scenario: vocabulary/R10-S1 An import answers with the exact shape and stores the entries of the student
- **GIVEN** a student with native language `ru` and an assigned course of teacher A with target language `en`, and a second student with native language `en` and an assigned course with target language `ru`
- **WHEN** the first student posts `text` "apple - яблоко\npear - груша" with that `courseId`, and the second posts "Ёлка - fir tree" with theirs
- **THEN** both responses are 200 with `Cache-Control` containing `no-store` and exactly the properties `added`, `skipped` and `rejected`; the first has `skipped` `[]`, `rejected` `[]` and `added` "apple" / "яблоко" then "pear" / "груша", each with exactly the properties `id`, `text`, `translation`, `context`, `sourceLanguage`, `translationLanguage`, `course`, `lesson`, `itemId`, `addedBy`, `createdAt` and `updatedAt`, with `sourceLanguage` "en", `translationLanguage` "ru", `course` the course's `id` and `title`, `context`, `lesson` and `itemId` null, `addedBy` "STUDENT" and `updatedAt` equal to `createdAt`
- **AND** each stored row has the student as owner, teacher A as `teacher_id` and no context, lesson or item
- **AND** the second response adds "Ёлка" / "fir tree" with its ё, `sourceLanguage` "ru" and `translationLanguage` "en"

#### Scenario: vocabulary/R10-S2 A line is split at the first TAB, else at the first spaced dash, and both parts are trimmed
- **GIVEN** a student with native language `ru` and an assigned course with target language `en`
- **WHEN** the student imports the `text` (a JSON string) "apple\tяблоко\n  well-known — известный  \nice-cream - мороженое\npear – груша\nplum\u00a0\u2014\u00a0слива\ndog - собака - пёс\nblack - and - white\tчёрно-белый\ncat\t - кот\t(домашний)\n\u00a0lemon - лимон\u00a0"
- **THEN** the response is 200 with `rejected` `[]`, `skipped` `[]` and `added` in this order as (`text`, `translation`): ("apple", "яблоко"), ("well-known", "известный"), ("ice-cream", "мороженое"), ("pear", "груша"), ("plum", "слива"), ("dog", "собака - пёс"), ("black - and - white", "чёрно-белый"), ("cat", "- кот\t(домашний)"), ("lemon", "лимон")
- **AND** the stored texts and translations are equal to these, with no leading or trailing white space

#### Scenario: vocabulary/R10-S3 Line numbers count all lines, and blank lines are ignored
- **GIVEN** a student with native language `ru` and an assigned course with target language `en`
- **WHEN** the student imports "apple - яблоко\r\n\r\n \t\u00a0\r\nbroken\r\npear - груша\r\n", and then "plum - слива\rfig - инжир"
- **THEN** the first response is 200 with `added` "apple" and "pear", `skipped` `[]` and `rejected` exactly `[{line: 4, field: "line", code: "INVALID_FORMAT"}]` (lines 2 and 3 and the trailing line break give nothing)
- **AND** the second is 200 with one entry, `text` "plum" and `translation` "слива\rfig - инжир" (a lone CR is not a line break)

#### Scenario: vocabulary/R10-S4 Each bad line is rejected once with its field and code, and no marker is stripped
- **GIVEN** a student with native language `ru` and an assigned course with target language `en`
- **WHEN** the student imports the lines, in order, "apple", "pear -груша", "plum- слива", "fig - ", " - инжир", "kiwi\t", "\tкиви", "lime -", "- лайм", " - ", "1. apple — яблоко" and "• dog — собака"
- **THEN** the response is 200 with `skipped` `[]` and `rejected` exactly, as (`line`, `field`, `code`): (1, "line", "INVALID_FORMAT"), (2, "line", "INVALID_FORMAT"), (3, "line", "INVALID_FORMAT"), (4, "translation", "REQUIRED"), (5, "text", "REQUIRED"), (6, "translation", "REQUIRED"), (7, "text", "REQUIRED"), (8, "line", "INVALID_FORMAT"), (9, "line", "INVALID_FORMAT"), (10, "text", "REQUIRED"), each item with exactly these three properties
- **AND** `added` is exactly ("1. apple", "яблоко") and ("• dog", "собака"), and nothing else is stored

#### Scenario: vocabulary/R10-S5 A word takes 200 characters and a translation 500, counted after the trim
- **GIVEN** a student with native language `ru` and an assigned course with target language `en`
- **WHEN** the student imports the lines, in order: a word of 200 letters "a" with a translation of 500 letters "Ж"; a word of 201 letters "Я" with "x"; "w3" with a translation of 501 "Ж"; a word of 201 "Я" with a translation of 501 "Ж"; an empty word with a translation of 501 "Ж" (separated by a TAB); and, with 3 spaces on each side of both parts, a word of 200 letters "b" with a translation of 500 letters "б"
- **THEN** the response is 200 with `added` the entries of lines 1 and 6 at their full trimmed lengths, `skipped` `[]` and `rejected` exactly (2, "text", "TOO_LONG"), (3, "translation", "TOO_LONG"), (4, "text", "TOO_LONG"), (5, "text", "REQUIRED")
- **AND** the body contains neither "Я" nor a run of 501 "Ж"

#### Scenario: vocabulary/R10-S6 A duplicate is skipped, in the dictionary or earlier in the paste
- **GIVEN** a student with native language `en`, two assigned courses with target language `ru`, the entries "Ёлка" (first course) and "Дом" (second course), and an entry " груша" with a leading space, added with R1's endpoint
- **WHEN** the student imports for the first course the lines "елка - spruce", "ЁЛКА - x", "ёж - hedgehog", "Еж - urchin", "кот - ", "Кот - cat", "кот - tomcat", "дом - house", "груша - pear", and then imports the same `text` again
- **THEN** the first response is 200 with `added` "ёж", "Кот" and "груша", `skipped` exactly lines 1, 2, 4, 7 and 8, each `{line, reason: "DUPLICATE"}` with those two properties only, and `rejected` exactly `[{line: 5, field: "translation", code: "REQUIRED"}]`
- **AND** the rejected line 5 does not count as the first "кот", and the padded " груша" is another word than "груша"
- **AND** the second is 200 with `added` `[]`, `skipped` lines 1, 2, 3, 4, 6, 7, 8 and 9 and the same `rejected`; the dictionary has 6 entries

#### Scenario: vocabulary/R10-S7 A bad body names the field, echoes nothing and adds nothing
- **GIVEN** a student with native language `ru` and an assigned course with target language `en`
- **WHEN** the student posts, with the `courseId`: no `text`, `text` null, `text` "", `text` " \n\u00a0\n\t\r\n", `text` 5, `text` ["секрет - secret"], `text` "секрет - secret\u0000", `text` of 60001 characters, `text` of 301 non-blank lines; then "секрет - secret" with no `courseId` and with `courseId` "abc"; then `{}`; then 301 non-blank lines with an unknown `courseId`; then a request with no body
- **THEN** every response is 400 with `Cache-Control` containing `no-store`; the first thirteen have code `VALIDATION_FAILED` with `errors` exactly, in order: `text` `REQUIRED` four times; `text` `INVALID_TYPE` twice; `text` `INVALID_FORMAT`; `text` `TOO_LONG` twice; `courseId` `REQUIRED`; `courseId` `INVALID_FORMAT`; `courseId` `REQUIRED` then `text` `REQUIRED`; `text` `TOO_LONG` (not 404); the request with no body is `MALFORMED_REQUEST`
- **AND** no body contains "секрет" or "secret", and no entry is stored
- **AND** 300 different words with blank lines between them are 200 with 300 entries added, and a `text` of exactly 60000 characters (one line and then blank lines) is 200 with one entry added

#### Scenario: vocabulary/R10-S8 The course is checked before the language pair, and the pair before any line
- **GIVEN** a student with native language `ru`, an assigned course with no target language, an assigned course with target language `ru`, a course of the student's teacher that is not assigned, a course of teacher B with no target language, an unknown course id, and a course the teacher removed the student from
- **WHEN** the student imports the `text` "broken\nещё одна" for each of the first two, and "apple - яблоко" for each of the other four
- **THEN** the first two responses are 409 `TRANSLATION_NOT_APPLICABLE` with no `errors` and no `added`, `skipped` or `rejected`, and the other four are 404 `NOT_FOUND` with a body that names no course
- **AND** every response carries `Cache-Control` containing `no-store`, and no entry is stored

#### Scenario: vocabulary/R10-S9 The cap is all or nothing and counts only the lines to be added
- **GIVEN** `teachdash.vocabulary.max-per-student` set to 3, a student with native language `ru` with one entry "apple" and an assigned course with target language `en`
- **WHEN** the student imports the lines "pear - груша", "plum - слива", "fig - инжир"; then "apple - яблоко", "pear - груша", "plum - слива", "broken"; then "apple - яблоко", "PEAR - груша", "bad"; then "apple - яблоко", "kiwi - киви"
- **THEN** the first response is 409 `VOCABULARY_LIMIT_REACHED` with no `errors` and nothing is added; the second is 200 with "pear" and "plum" added, line 1 skipped and line 4 rejected (3 entries, exactly the cap); the third is 200 with `added` `[]`, lines 1 and 2 skipped and line 3 rejected; the fourth is 409 and "kiwi" is not stored

#### Scenario: vocabulary/R10-S10 Parallel imports neither duplicate a word nor pass the cap
- **GIVEN** `teachdash.vocabulary.max-per-student` set to 3, a student X and a student Y with native language `en`, each with an assigned course with target language `ru`, and Y with one entry
- **WHEN** X sends 4 parallel imports of "Ёлка - fir tree\nДом - house", and Y sends 4 parallel imports of two words each, all 8 words different
- **THEN** all of X's responses are 200, together they add each word exactly once and skip the other 6 lines, and X has 2 entries
- **AND** exactly one of Y's responses is 200 with 2 entries added, the other three are 409 `VOCABULARY_LIMIT_REACHED`, and Y has 3 entries

#### Scenario: vocabulary/R10-S11 Only an active student imports, and only into the own dictionary
- **GIVEN** students X and Y of teacher A with native language `ru` and an assigned course with target language `en`, Y with the entry "apple", a logged-in teacher, a logged-in admin, a deactivated student with an old session and a client with no session
- **WHEN** the last four each post an invalid body and a valid body with an unknown `courseId`, and X posts `text` "apple - яблоко" with the extra properties `studentId` (Y's id), `addedBy` "TEACHER", `lessonId` and `itemId`
- **THEN** the teacher and the admin get 403 `FORBIDDEN`, the deactivated student and the client get 401 `UNAUTHENTICATED`, never 400 or 404
- **AND** X's response is 200 with "apple" added to X's dictionary with `addedBy` "STUDENT" and `lesson` and `itemId` null, and Y's dictionary is unchanged

#### Scenario: vocabulary/R10-S12 The pasted text never reaches the logs
- **GIVEN** a student with native language `ru`, an assigned course with target language `en` and the captured application log
- **WHEN** the student imports distinctive words and translations with a duplicate line and a line with no separator, and then sends a `text` that is too long and one that contains NUL
- **THEN** the captured log contains none of the words, translations or lines, and the line of the successful import holds the student id and the counts of added, skipped and rejected lines

### Requirement: R11 A teacher imports entries for an own student
A teacher SHALL import for an own student with `POST /api/teacher/students/{studentId}/vocabulary/import` `{courseId, text}`: lines, limits, cap and answer as in R10; scoping, course and pair as in R5; entries have `addedBy` `TEACHER` and the teacher's `teacher_id`. Order: 401/403, student 404, body and field 400, course 404 (also a deactivated student), 409 pair, lines, 409 cap. Another teacher's, removed, unknown or malformed `studentId` is 404 `NOT_FOUND`. `Cache-Control: no-store`.

#### Scenario: vocabulary/R11-S1 A teacher imports words for an own student
- **GIVEN** teacher A, a student of A with native language `ru` and an assigned course of A with target language `en`, a second student of A with native language `en` and an assigned course of A with target language `ru`, and for the second student the entry "Дом" with `teacher_id` of teacher B stored directly in the fixture
- **WHEN** A imports "apple - яблоко\nbroken" for the first student and "Ёлка - fir tree\nдом - house" for the second
- **THEN** both responses are 200 with `Cache-Control` containing `no-store` and exactly the properties `added`, `skipped` and `rejected`; the first adds "apple" / "яблоко" with `sourceLanguage` "en", `translationLanguage` "ru", `addedBy` "TEACHER" and `lesson` and `itemId` null, and rejects line 2 as `line` `INVALID_FORMAT`; the second adds "Ёлка" / "fir tree" and skips line 2 as `DUPLICATE`
- **AND** each added row has the student as owner and A as `teacher_id`

#### Scenario: vocabulary/R11-S2 Another teacher's, a removed or an unknown student is not found
- **GIVEN** teachers A and B, a student of B, a student of A that A has removed, an unknown student id, the id "abc", and a deactivated student of A with an assigned course of A
- **WHEN** A posts, for each of the first four, a valid body, a body with a blank `text` and no body, and for the deactivated student a body with a blank `text`, no body and a valid body
- **THEN** all twelve responses for the first four are 404 `NOT_FOUND`, never 400
- **AND** the deactivated student's are 400 `REQUIRED` on `text`, 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "body", code: "REQUIRED"}]` and 404 `NOT_FOUND`
- **AND** every response carries `Cache-Control` containing `no-store`, no body names a student or a word, and no entry is stored

#### Scenario: vocabulary/R11-S3 The course must be own and assigned, fields come before it and the pair before the lines
- **GIVEN** a student of teacher A with native language `ru`, a course of A not assigned to the student, a course of A the student was removed from, a course of teacher B assigned to a student of B, an unknown course id, an assigned course of A with no target language and an assigned course of A with target language `ru`
- **WHEN** A imports "apple - яблоко" for each of the first four, then 301 non-blank lines for the course of B, and then "broken" for each of the last two
- **THEN** the first four responses are 404 `NOT_FOUND` with a body that names no course, the next is 400 with `errors` exactly `[{field: "text", code: "TOO_LONG"}]`, and the last two are 409 `TRANSLATION_NOT_APPLICABLE` with no `errors` and no `rejected`
- **AND** every response carries `Cache-Control` containing `no-store`, and no entry is stored

#### Scenario: vocabulary/R11-S4 The cap counts all of the student's entries and is all or nothing
- **GIVEN** `teachdash.vocabulary.max-per-student` set to 3, a student of teacher A with native language `ru`, one entry of their own and one entry with `teacher_id` of teacher B, and an assigned course of A with target language `en`
- **WHEN** A imports two new words, and then one new word together with the word of B's entry
- **THEN** the first response is 409 `VOCABULARY_LIMIT_REACHED` with no `errors` and nothing is added
- **AND** the second is 200 with one entry added and line 2 skipped as `DUPLICATE`, and the student has 3 entries

#### Scenario: vocabulary/R11-S5 Only a teacher with an active session imports, and a role or session error comes first
- **GIVEN** a logged-in admin, a student with an active session, a deactivated teacher with an old session, a client with no session, a logged-in teacher A, and a student id of teacher B's student
- **WHEN** each posts to the teacher's import endpoint a valid body, an invalid body and no body, for that id and for the id "abc"
- **THEN** the admin and the student get 403 `FORBIDDEN`, the deactivated teacher and the client get 401 `UNAUTHENTICATED`, never 400 or 404
- **AND** teacher A gets 404 `NOT_FOUND` for all six, never 400, and no entry is stored

#### Scenario: vocabulary/R11-S6 A removal or an unassignment racing an import leaves no entry
- **GIVEN** a student of teacher A with native language `en` and one assigned course of A with target language `ru`, run twice with a fresh fixture each time
- **WHEN** in the first run A removes the student (`DELETE /api/teacher/students/{studentId}`) and in the second A unassigns the course, each in parallel with an import of the lines "Ёлка - fir tree" and "Дом - house"
- **THEN** in each run the removal or unassignment is 204 and the import is 200 or 404, never 500; after a 200 both entries are stored and after a 404 none
- **AND** a further import after both calls finished is 404
