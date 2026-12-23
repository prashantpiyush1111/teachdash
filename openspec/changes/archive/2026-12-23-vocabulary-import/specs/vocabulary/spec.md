# Spec Delta

## ADDED Requirements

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
