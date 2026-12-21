## ADDED Requirements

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
- **THEN** the first eight responses are 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "text", code: "REQUIRED"}]`, `[{field: "translation", code: "TOO_LONG"}]`, `[{field: "context", code: "TOO_LONG"}]`, `[{field: "text", code: "TOO_LONG"}]`, `[{field: "courseId", code: "REQUIRED"}]`, `[{field: "text", code: "INVALID_TYPE"}]`, `[{field: "text", code: "INVALID_FORMAT"}]` and `[{field: "courseId", code: "INVALID_TYPE"}]` in that order (the last is 400, not 404), the entry with the blank `text` and the unknown course is 400 `REQUIRED` on `text` (not 404), the one for the student of B is 404, no body contains "Ж", "Я" or the NUL text, and no entry is stored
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
A teacher SHALL read the courses for the add dialog with `GET /api/teacher/students/{studentId}/vocabulary/courses`: `{nativeLanguage, courses: [{id, title, targetLanguage}]}`, unpaged, by `title` (`und-x-icu`) then `id`, `Cache-Control: no-store`. A course is listed when it is the teacher's, assigned to the student, and its target language is set and differs from the student's native one; the cap does not filter. The list may be empty. Scoping and errors as in R4.

#### Scenario: vocabulary/R9-S1 The courses are the teacher's own, assigned, with a usable pair, by title then id
- **GIVEN** a student of teacher A with native language `ru`, assigned courses of A "Beta" (target `en`), "Alpha" (target `en`), a second "Alpha" with a larger id (target `de`), "alpha" (target `en`) and "Ёж" (target `en`), assigned courses of A with target `ru` and with no target language, an unassigned course of A with target `en`, and an assigned course of teacher B with target `en`
- **WHEN** A reads the courses of the student
- **THEN** the response is 200 with `Cache-Control` containing `no-store`, `nativeLanguage` "ru" and `courses` exactly "alpha", the "Alpha" with the smaller `id`, the "Alpha" with the larger `id`, "Beta" and "Ёж" (`und-x-icu` order: for equal letters lowercase before uppercase, `id` only breaks exact ties, Cyrillic after Latin), each with exactly `id`, `title` and `targetLanguage`, and no body contains the title of an excluded course

#### Scenario: vocabulary/R9-S2 No usable course gives an empty list, and a full dictionary does not hide a course
- **GIVEN** a student of teacher A with native language `en` and only a course of A with target language `en` assigned, and a second student of A with the cap `teachdash.vocabulary.max-per-student` set to 1 and one entry, and an assigned course of A with target `ru`
- **WHEN** A reads the courses of each student
- **THEN** both responses are 200, the first has `nativeLanguage` "en" and `courses` `[]`, and the second lists the course with `nativeLanguage` "en"

#### Scenario: vocabulary/R9-S3 Another teacher's student, a removed student and every role or session error
- **GIVEN** teachers A and B, a student of B, a student of A that A has removed, an unknown student id, the id "abc", a logged-in admin, a student with an active session, a deactivated teacher with an old session and a client with no session
- **WHEN** A reads the courses of the student of B, of the removed student, of the unknown id and of "abc", B reads the courses of a student of A, and the admin, the student, the deactivated teacher and the client each read the courses of a student of A
- **THEN** A's four responses and B's are 404 `NOT_FOUND` with `Cache-Control` containing `no-store`, the admin and the student get 403 `FORBIDDEN`, and the deactivated teacher and the client get 401 `UNAUTHENTICATED`
