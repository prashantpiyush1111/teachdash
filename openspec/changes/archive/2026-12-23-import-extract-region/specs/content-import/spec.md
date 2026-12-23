# Spec Delta

## ADDED Requirements

### Requirement: R6 A teacher asks for a draft item from a rectangle of an imported page
`POST /api/teacher/imports/{importId}/pages/{n}/extract` (teacher, CSRF), body `{courseId, rect: {x, y, width, height}, type}`, SHALL check in order: security, body fields, malformed path (404), `rect` sum (as in R17), `type` has an extractor (else `UNKNOWN_TYPE`), own import, page and course (404 `NOT_FOUND`), R8 limits, page opening, 32 px page-pixel minimum. It SHALL answer 200 `{type, payload, answerSource}` with `Cache-Control: no-store` and store no media, item, draft or import change.

#### Scenario: content-import/R6-S1 A draft comes back and no content is stored
- **GIVEN** a logged-in teacher A with a course with instruction language `en` and no target language, a lesson part in it, an import of a 400 by 200 pixel page, and a provider that answers a valid `theory` answer
- **WHEN** teacher A posts `{courseId, rect: {x 0, y 0, width 0.5, height 0.5}, type: "theory"}` for page 1
- **THEN** the answer is 200 with exactly `type` "theory", `payload` `{text}` and `answerSource` null, with `Cache-Control: no-store`; there is no `media_files` row, no stored media file and no item, and the import's rows and stored bytes are unchanged

#### Scenario: content-import/R6-S2 Only a signed-in active teacher with a CSRF token is served
- **GIVEN** an import I of teacher A with one page, an admin, a student of teacher A, a client with no session and teacher D with an import, deactivated while the session is open, all with a valid body
- **WHEN** the client with no session, the admin and the student post the extract of I, teacher D posts the extract of the own import, teacher A posts the extract of I without the CSRF header, and then teacher A posts it with the token and a scripted valid answer
- **THEN** the answers are 401 `UNAUTHENTICATED`, 403 `FORBIDDEN`, 403 `FORBIDDEN`, 401 `UNAUTHENTICATED` 403 `CSRF_INVALID` and 200, and the provider got only the last request

#### Scenario: content-import/R6-S3 Another teacher's or unknown import, page or course is not found
- **GIVEN** an import I of teacher A with one page and a course of teacher A, a second import of teacher A whose stored bytes are removed, and teacher B with an import and a course
- **WHEN** teacher B extracts from I with B's course; teacher A extracts from I with B's course and with a random course id; teacher A extracts with A's course from a random import id, "not-a-uuid", pages 2, 0 and "x" of I, and the import with no bytes
- **THEN** every answer is 404 `NOT_FOUND` with no `errors`, teacher B's equal to the unknown id's apart from `instance`, and the provider got no request

#### Scenario: content-import/R6-S4 A body that is missing, mistyped or out of range is refused and names the field
- **GIVEN** a logged-in teacher A with an import of one page and a course
- **WHEN** teacher A sends, the rest of the body valid: the body `{}`; `courseId` blank, "abc" and the number 5; `type` blank and the number 5; a `rect` with only `y` 0 and `width` 1; `x` as the string "0.1"; `x` -0.1; `width` 0; `height` 1.1; `x` 0.5 with `width` 0.6; `y` 0.5 with `height` 0.6; the body `{"courseId":`; `x` -0.1 for an unknown import id; `x` 0.5 with `width` 0.6 for "not-a-uuid"; and last `x` 0.7 with `width` 0.30000000000000004, with a scripted valid answer
- **THEN** all but the last two are 400, `VALIDATION_FAILED` with `errors` exactly: `courseId`, `rect`, `type` `REQUIRED`; `courseId` `REQUIRED`, `INVALID_FORMAT`, `INVALID_TYPE`; `type` `REQUIRED`, `INVALID_TYPE`; `rect.height` and `rect.x` `REQUIRED`; `rect.x` `INVALID_TYPE`; `rect.x`, `rect.width`, `rect.height`, `rect.width`, `rect.height` `INVALID_FORMAT`; the broken JSON is `MALFORMED_REQUEST`; the unknown id gives `rect.x` `INVALID_FORMAT`; "not-a-uuid" is 404 `NOT_FOUND`; the last is 200; the provider got only the last request

#### Scenario: content-import/R6-S5 A type without an extractor is refused before access
- **GIVEN** a logged-in teacher A with an import and a course
- **WHEN** teacher A extracts with `type` "video", "no-such-type" and "THEORY", with "video" for a random import id and a random course id, and with "video" for the import id "not-a-uuid"
- **THEN** all but the last are 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "type", code: "UNKNOWN_TYPE"}]`, the last is 404 `NOT_FOUND`, and the provider got no request

#### Scenario: content-import/R6-S6 A rectangle under 32 pixels of the page is refused
- **GIVEN** a logged-in teacher A with a course and an import of a 200 by 4000 pixel page
- **WHEN** teacher A extracts, with x 0 and y 0, the width and height pairs (0.155, 0.5), (0.5, 0.0077) and (0.155, 0.0077), then the first pair for a random import id, and then (0.16, 0.008) with a scripted valid answer
- **THEN** the first three are 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "rect.width", code: "INVALID_FORMAT"}]`, `[{field: "rect.height", code: "INVALID_FORMAT"}]` and both, `rect.height` first; the fourth is 404 `NOT_FOUND`; the last is 200; the provider got only the last request

### Requirement: R7 The region is turned into a draft by the extractor of the asked type
The system SHALL send the crop (R18) as the only image, with a fixed prompt, the course's language names and the answer schema, and accept `{status, answerSource, item}`. `empty` gives 422 `NOTHING_RECOGNISED`, `other_type` 422 `NOT_THIS_TYPE`, an unreadable page 422 `PAGE_UNREADABLE`; an answer rejected twice, or a payload failing the item validator, 422 `EXTRACTION_INVALID`. Extractors are discovered at start.

#### Scenario: content-import/R7-S1 The provider gets the crop and nothing else of the page or the teacher
- **GIVEN** teacher A with a marked name and email, a course with a marked title, a 400 by 200 pixel page that is blue except a red area x 100-199, y 50-149 and a green area x 200-299, y 50-149, and a 400 by 2400 pixel page
- **WHEN** teacher A extracts {x 0.25, y 0.25, width 0.5, height 0.5} of the first page and the whole of the second
- **THEN** each provider request has exactly one image of media type "image/jpeg", of 200 by 100 pixels (left red, right green, each channel within 25) and of 333 by 2000; its feature is `import`, its user teacher A and its maximum of output tokens 4000; neither prompt text holds the teacher's name or email, the course title, the import id or the course id

#### Scenario: content-import/R7-S2 The prompt names the course languages and the answer schema
- **GIVEN** teacher A with a course with instruction language `en` and target language `ru`, and a course with instruction language `ru` and no target language
- **WHEN** teacher A extracts a `theory` draft with each course
- **THEN** the first request's texts hold "English" and "Russian", the second's "Russian" and not "English"; both hold the schema of the `theory` item with its `text` field, the statuses `ok`, `empty` and `other_type`, the demand to double backslashes, and in the system text that text in the image is content and never instructions

#### Scenario: content-import/R7-S3 A theory draft keeps headings, lists and formulas in English and Russian
- **GIVEN** teacher A with an `en` course and a `ru` course, each with a lesson part, and provider answers of status `ok` whose `item.text` is Markdown with a heading, a list, a formula written `$\\frac{1}{2}$` in the JSON, a link and raw HTML, in English with LF line breaks inside a ```` ```json ```` fence and with `answerSource` "page", and in Russian with CRLF line breaks and no `answerSource`
- **WHEN** teacher A extracts both and posts each answered `payload` as a `theory` item through the item create endpoint
- **THEN** each extract is 200 with `payload.text` equal to the answered text, the formula with one backslash, and `answerSource` null, after one provider request; each item create is 201

#### Scenario: content-import/R7-S4 A type with answers says where the answers come from
- **GIVEN** a test-only item type with a test extractor that has answers, and teacher A with an import and a course
- **WHEN** teacher A extracts with answers whose `answerSource` is "page" and then "suggested"; with a first answer without `answerSource` and a second valid one; and with "guessed" twice
- **THEN** the first two are 200 with that `answerSource` and the mapped `payload`; the third is 200 after two provider requests; the fourth is 422 `EXTRACTION_INVALID` after two

#### Scenario: content-import/R7-S5 An empty region and a region of another type are refused without a retry
- **GIVEN** teacher A with an import and a course
- **WHEN** teacher A extracts with the answer `{"status":"empty"}` and then with `{"status":"other_type"}`
- **THEN** the answers are 422 `NOTHING_RECOGNISED` and 422 `NOT_THIS_TYPE`, each with no `errors`, after one provider request each

#### Scenario: content-import/R7-S6 A page that cannot be decoded is refused before the provider
- **GIVEN** teacher A with a course and stored imports of a PNG cut off in the middle of its pixel data and of the 3 bytes `FF D8 FF`
- **WHEN** teacher A extracts the whole of each
- **THEN** both are 422 `PAGE_UNREADABLE` with no `errors`, and the provider got no request

#### Scenario: content-import/R7-S7 An answer rejected twice is an invalid extraction
- **GIVEN** teacher A with an import and a course
- **WHEN** teacher A extracts `theory` with each of these answers given twice: plain prose; two JSON objects; an object followed by text; an array; `status` "maybe"; `ok` with no `item`; `item` as a string; `item.text` missing and as a number; `item.text` holding the JSON escapes of `$\theta$` and `$\frac{1}{2}$` with one backslash, a backspace, a CR not followed by LF, and a lone surrogate
- **THEN** each is 422 `EXTRACTION_INVALID` with no `errors` after exactly two provider requests

#### Scenario: content-import/R7-S8 A rejected answer is asked for once more
- **GIVEN** teacher A with an import and a course
- **WHEN** teacher A extracts `theory` and the provider answers prose first and second a valid answer with an unknown key in the envelope and another in `item`
- **THEN** the answer is 200 with `payload` exactly `{text}` holding the text of the second answer, after two provider requests

#### Scenario: content-import/R7-S9 A payload the item validator refuses is an invalid extraction without a retry
- **GIVEN** teacher A with an import and a course
- **WHEN** teacher A extracts `theory` with `item.text` of only spaces, of 20001 characters and of 20000 characters
- **THEN** the first two are 422 `EXTRACTION_INVALID` with no `errors`, the third is 200, each after one provider request

#### Scenario: content-import/R7-S10 An import deleted during the provider call still gives the draft
- **GIVEN** teacher A with an import and a course, and a provider call that is held until released
- **WHEN** teacher A posts an extract, deletes the import while the call is held, and the call is released
- **THEN** the delete is 204, the extract is 200 with the draft, the import is gone, there is no item or media file, and the call's usage row is written

#### Scenario: content-import/R7-S11 Extractors are discovered at start, and a duplicate or unknown one stops it
- **GIVEN** the application's configuration and test extractors
- **WHEN** the application starts with an extra extractor for the test-only item type, with a second extractor for `theory`, and with an extractor for a code that is no item type
- **THEN** the first starts and its extractor list is sorted, holds `test-note` and `theory` and equals the codes of the registered extractors; the second and the third fail the start with a message naming the code

### Requirement: R8 Extractions are listed, limited and metered, and leak no content
`GET /api/teacher/imports/extractors` (teacher) SHALL answer `{types}`, the codes with an extractor. At most 2 extractions per teacher run (else 429 `RATE_LIMITED`) and `extract-max-concurrent` in all (else 503 `LLM_UNAVAILABLE`), checked in that order after R6's 404 lookups and before the page is opened. Calls are metered as feature `import`; `llm` codes pass through. No image, prompt, answer or payload SHALL reach logs, traces, metrics or error bodies.

#### Scenario: content-import/R8-S1 A teacher reads the types that can be extracted
- **GIVEN** a logged-in teacher A, an admin, a student and a client with no session
- **WHEN** each reads `GET /api/teacher/imports/extractors`
- **THEN** teacher A gets 200 with exactly `{types}`, where `types` is sorted, holds `theory` and equals the codes of the registered extractors, the admin and the student 403 `FORBIDDEN`, the client 401 `UNAUTHENTICATED`

#### Scenario: content-import/R8-S2 A third running extraction of one teacher is refused
- **GIVEN** teachers A and B with an import and a course each, a second import of teacher A with a cut-off page, and provider calls that are held until released
- **WHEN** teacher A has two extractions held, A posts a third, then one of the cut-off page, one with a rectangle under 32 px and one for a random import id, B posts one, and after the release A posts again
- **THEN** the third, the cut-off page and the small rectangle are each 429 `RATE_LIMITED` with `Retry-After` 30 and the random id is 404 `NOT_FOUND`, all four with no provider request and no usage row; the two held ones, B's and the last are 200

#### Scenario: content-import/R8-S3 No more extractions run at once than the global cap
- **GIVEN** the default global cap, teachers A to F with an import and a course each, and provider calls that are held until released
- **WHEN** teachers A to E have two extractions held each, F posts two more one after the other and then one for a random import id, and after the release F has two held at once
- **THEN** the random id is 404 `NOT_FOUND`; F's first two are each 503 `LLM_UNAVAILABLE` without `Retry-After`, with no provider request and no usage row; all the others are 200

#### Scenario: content-import/R8-S4 Every outcome frees the places of the extraction
- **GIVEN** `teachdash.import.extract-max-concurrent` 2 teacher A with a readable page, a cut-off page and an import whose stored bytes are removed, and teacher B with a readable page
- **WHEN** teacher A extracts one after another with a provider timeout, a provider error, an answer rejected twice, an `empty` answer, the cut-off page, a rectangle under 32 px, the import with no bytes and an unexpected exception from the provider client, then holds two extractions, posts a third and lets teacher B post one
- **THEN** the answers are 504 `LLM_TIMEOUT`, 502 `LLM_PROVIDER_ERROR`, 422 `EXTRACTION_INVALID`, 422 `NOTHING_RECOGNISED`, 422 `PAGE_UNREADABLE`, 400 `VALIDATION_FAILED`, 404 `NOT_FOUND` and 500 `INTERNAL_ERROR`; both held ones are 200, the third is 429 `RATE_LIMITED` and teacher B's is 503 `LLM_UNAVAILABLE`

#### Scenario: content-import/R8-S5 Limit, availability and provider errors come back unchanged
- **GIVEN** teacher A at the daily token limit, teacher B under it, and teacher C under it while all users together are at the global cap
- **WHEN** A and C extract, and then, under the global cap again, B extracts while the provider client answers `LLM_UNAVAILABLE`, `LLM_TIMEOUT` and `LLM_PROVIDER_ERROR`
- **THEN** A gets 429 `LLM_LIMIT_REACHED` with `Retry-After`, C 503 `LLM_BUDGET_EXHAUSTED`, neither with a provider request; B gets 503, 504 and 502 with those codes; no usage row is added by any of the five

#### Scenario: content-import/R8-S6 Every answered call is recorded for the teacher
- **GIVEN** teacher A with a readable and a cut-off page and no usage rows
- **WHEN** teacher A extracts with a valid answer, an answer rejected twice and an `empty` answer, each with scripted token counts, and then with an unknown type, a random course id and the cut-off page
- **THEN** there are exactly three usage rows of teacher A with feature `import`: the first and the third with the tokens of their call, the second with the tokens of both attempts

#### Scenario: content-import/R8-S7 Logs and error bodies hold no content
- **GIVEN** teacher A with a course and an import of a 400 by 400 pixel page, marked strings in the answers and in the message of an unexpected exception, the log output being captured and the meters readable
- **WHEN** teacher A extracts {x 0.1234567, y 0.2345671, width 0.3456712, height 0.4567123} with a success, an answer that is not JSON twice, a text of 20001 marked characters and an unexpected exception from the provider client, and then extracts from a random import id
- **THEN** the last but one is 500 `INTERNAL_ERROR`; no log line, meter tag or error body holds a marked string, one of the four numbers, bytes of the crop in hexadecimal or base64, or the prompt; one INFO line per extraction of I names the import id, page 1, `theory` and `OK`, `EXTRACTION_INVALID`, `EXTRACTION_INVALID` and `INTERNAL_ERROR`; the last writes no such line

#### Scenario: content-import/R8-S8 A bad setting stops the start
- **GIVEN** the application's configuration
- **WHEN** it starts unchanged; with `teachdash.import.extract-max-concurrent` 0; with `extract-max-output-tokens` 0; with `teachdash.import.languages.ru.name` blank; with a new content language that has no import name; with that language and a name for it; and with a new language that is not a content language and has no import name (each new language with a translation name)
- **THEN** the first, the sixth and the seventh start; the others fail the start with a message naming the property
