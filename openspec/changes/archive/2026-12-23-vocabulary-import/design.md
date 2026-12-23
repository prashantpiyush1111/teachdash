# Design: vocabulary-import

## Context

See `proposal.md` (issue #591, decisions D1-D12). The `vocabulary` package serves entries over `vocabulary_entries`:

- `VocabularyService.create` and `createByTeacher` hold the access checks and the lock order (teacher row for share, student row for update, then the re-check of the student link, `active` and the assignment).
- `WordlistAddService` (#435) holds the batch step: keys computed in SQL (`WordlistRepository.keys`), duplicates skipped, cap on the whole result, `insertAll` with `on conflict do nothing` (`added_by` fixed to 'STUDENT'), `readBack`.
- The student controller validates with `@Valid @RequestBody`; `TeacherVocabularyController` resolves the student first (`studentOfTeacher`) and then parses the raw body (`parseTree`, `convert`).
- `NulRejectingJsonConfig` and `StrictStringJsonConfig` already give `INVALID_FORMAT` for NUL and `INVALID_TYPE` for a non-string.

## Goals / Non-Goals

**Goals:** R10 and R11 with one batch rule and one set of access checks shared with #433-#435.

**Non-Goals:** a migration, a new dependency, a property, a frontend, a change of any existing answer.

## Decisions

### D-1 No migration, no new dependency

Entries use the table and the unique index of #433.

### D-2 Endpoints and records

`POST /api/student/vocabulary/import` in `StudentVocabularyController`, `POST /api/teacher/students/{studentId}/vocabulary/import` in `TeacherVocabularyController`. One request record `ImportVocabularyRequest(courseId, text)` for both, one `VocabularyImportResponse(added, skipped {line, reason}, rejected {line, field, code})`, `added` items being `VocabularyEntryResponse`. Each side keeps the body rules of its single add (R1, R5): the student with `@Valid @RequestBody` (no body is `MALFORMED_REQUEST`), the teacher after `studentOfTeacher` with `parseTree` and `convert` (no body is `REQUIRED` on `body`). `no-store` on 200; errors carry it from the default security headers.

### D-3 Field rules as constraints

`courseId`: `@NotBlank @CanonicalUuid`, as the single add. `text`: `@Size(max = 60000)` and two new constraints in `common/validation`, so that `courseId` and `text` errors come in one answer on both sides:

- not blank by Unicode White_Space (D3), mapped to `REQUIRED` in `FieldErrorCodes`. `@NotBlank` cannot be used: it trims only characters up to U+0020.
- at most 300 non-blank lines, mapped to `TOO_LONG`.

The line splitting (on `\n` or `\r\n`; a trailing break adds no line) and the White_Space test (`\p{IsWhite_Space}`, not `Character.isWhitespace`, which leaves out no-break spaces) are one small class in `common/validation`, used by the constraints and by the parser. The alternative, checking in the service, loses the combined answer and splits the field rules in two places.

### D-4 Line parser

A pure class in `vocabulary/domain`: input the `text`, output for each non-blank line either a candidate `(line, word, translation)` or a rejection `(line, field, code)`. Separator: the first TAB, else the first match of `[-\u2013\u2014]` with White_Space on both sides, searched in the untrimmed line (D4). Parts trimmed by White_Space. Checks in order: no separator (`line`, `INVALID_FORMAT`); word empty or over 200 (`text`); translation empty or over 500 (`translation`); the first failure wins (D2). The result types override `toString` to print line numbers and codes only, as do the request and response records.

### D-5 Shared access checks

The checks of `create` and `createByTeacher` up to the lock of the assignment move to one package-private component in `vocabulary/domain` with a student and a teacher method, each returning the course source and the student's native language. `VocabularyService.create` keeps its lesson and item checks after it. The statuses, their order and the lock order stay as they are; the import service calls the same methods inside its own transaction. Then the pair rule gives `TRANSLATION_NOT_APPLICABLE`, and only then are the parsed lines used. Parsing is pure, so when it runs has no visible effect.

### D-6 Shared batch step

The part of `WordlistAddService.add` from `keys` to `readBack` moves to one component. Inputs: student, teacher, course, lesson and item (both nullable), language pair, `addedBy`, and the words with their translations in order. Output: the added entries and the skipped positions (first the duplicates, then the rows the insert left out), or "over the cap" with nothing written. Each caller maps positions: the wordlist add to words, in the same order as today; the import to line numbers, sorted (D6). Each caller logs and throws `VOCABULARY_LIMIT_REACHED` itself, so the wordlist log lines stay. `insertAll` gets `addedBy`, `lessonId` and `itemId` as parameters; the nullable ids are cast (`cast(:lessonId as uuid)`), since an untyped null in `insert ... select` is typed as text. With nothing to add, nothing is inserted; a full dictionary is then not over the cap (D7). The wordlist behaviour and its tests are unchanged.

### D-7 Foreign key violation

A parent deleted between the checks and the insert gives 404, as in `insertChecked`. The import service catches `DataIntegrityViolationException` around its batch call and maps SQL state 23503 to `NOT_FOUND`, dropping the cause; the check (`isForeignKeyViolation`) is shared with `VocabularyService`. The batch component catches nothing, so the #435 path behaves as before. `on conflict do nothing` does not swallow foreign key errors.

### D-8 Logging

One line per import: student id, `addedBy`, counts of added, skipped and rejected, outcome. A refusal by the cap logs `added=0` and the rejected count, without a skipped count: the batch step returns only "over the cap" then (D-6). No text, translation or line content in logs, span attributes or metric tags; exceptions that could quote a row are not logged with their cause.

### D-9 Test notes

The cap scenarios (R10-S9, R10-S10, R11-S4) need `teachdash.vocabulary.max-per-student` set to 3 with `@TestPropertySource`. R10-S10 and R11-S6 use `Parallel`; R10-S12 captures the log output as item-wordlist R3-S11 does.

## Risks / Trade-offs

- [All entries of one import share `createdAt`] The list orders such ties by `id`, not by line, as after a wordlist add. The issue asks only that `added` is in line order.
- [A byte order mark or a zero-width space is not White_Space] It stays in the word. Rare in a paste; the entry can be edited.
- [The teacher sees duplicates and the cap caused by hidden entries] Accepted in #434 (D11 there): only a line number or a code is returned.
- [A wrong move of the wordlist batch step changes #435] Its existing tests run unchanged.
- [Request size] 60,000 characters are far under the 1 MB limit of `/api/*` in `infra/Caddyfile`; no change there.

## Migration Plan

None. Deploy as usual; no data change.
