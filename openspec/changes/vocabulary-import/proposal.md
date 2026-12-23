# Proposal: vocabulary-import

## Clarifications

Issue #591. The run is unattended; every gate and question is delegated to the main agent. The issue's Scope and Decisions are the engineer's written decisions and hold: the server parses the lines (one rule, tested once, the browser only sends the pasted text); valid lines are imported even when others fail, and the report names them by line number; duplicates are skipped and the cap is all or nothing, as in #435; teacher scoping at student and course level, a student never imports into another student's dictionary, admin never reads dictionaries (constitution section 8); `en` and `ru` content with Cyrillic and `ё`/`е` in scenarios; only the reserved numbers R10-R11; no migration.

Research angles: none were needed; #433, #434 and #435 are merged, all error codes exist and the code was read directly.

Decisions the issue does not settle, all decided by the main agent on the engineer's delegation (unattended run):

- **D1 Order of answers.** Student: 401/403, body and field 400 (including 60,000 characters and 300 lines), course 404, 409 `TRANSLATION_NOT_APPLICABLE`, then lines, 409 `VOCABULARY_LIMIT_REACHED`, 200. Teacher: 401/403, student 404, body and field 400, course 404 (deactivated student 404), then the same. This is the order of R1 and R5. "Before any line is read" in the issue means before any line is parsed for a word; the 300-line count is a check of the field.
- **D2 One result per line.** A line is added, skipped or rejected. A line with two bad parts is rejected once, for the word (`text`) first. So the three list sizes sum to the number of non-blank lines.
- **D3 White space** (separator sides, trim, blank line, blank `text`) is Unicode White_Space, so a no-break space from a web page or Word counts. A `text` with only blank lines is `REQUIRED`.
- **D4 Separator** is looked for in the line as sent, before trimming: "apple - " is an empty translation (`REQUIRED` on `translation`), " - яблоко" an empty word (`REQUIRED` on `text`); "apple -" and "- яблоко" have no white space on one side, so `INVALID_FORMAT` on `line`. With a TAB the first TAB splits, whatever dashes the line has; later separators stay in the translation.
- **D5 Lengths** are counted as in R1 (Java string length), after the trim for the parts, on the raw value for `text`. A lone `\r` is not a line break.
- **D6 First line wins.** The first valid line of a word wins; a rejected line does not count as the first. `skipped` and `rejected` are in line order.
- **D7 Cap.** Duplicates and rejected lines do not count: a full dictionary with only duplicate lines is 200, unlike R1 where the limit comes before the duplicate check (the issue and #435 say so).
- **D8 Trimmed parts** are stored (the issue), while R1 stores texts as sent. R1 is unchanged, so an entry " apple" stored through R1 is another word than an imported "apple".
- **D9 NUL** in `text` is 400 `INVALID_FORMAT` on `text` for the whole request, as R1-S5; unknown properties, also `lessonId` and `itemId`, are ignored.
- **D10 Another teacher's entry.** Its word is a `DUPLICATE` in a teacher import, as R5-S5.
- **D11 Shared code.** The batch step of `WordlistAddService` moves to one shared place used by both; the access checks and locks of `create` / `createByTeacher` are shared too. The behaviour and the tests of #433, #434 and #435 do not change.
- **D12 Concurrent duplicate.** A concurrent edit that makes a word a duplicate between check and insert gives `skipped`, as in #435, never a 500.
- **D13 Test added after pass 2.** Code-gate finding F1: no test fails when `\r\n` stops being one line break. One new test method for R10-S4 ("lime -" before `\r\n` is `INVALID_FORMAT` on `line`) goes into the existing test class. The approved test methods and the scenario stay as they are; a fresh reviewer checks it and the tests gate is requested again.

## Why

A student or teacher often already has a word list in another system. Adding it one entry at a time is slow; one pasted block of "word - translation" lines adds it in one call. It is the backend of the import dialog (#592).

## What Changes

- `POST /api/student/vocabulary/import` `{courseId, text}`: the student imports into the own dictionary (R10).
- `POST /api/teacher/students/{studentId}/vocabulary/import`: the teacher imports for an own student, `addedBy` `TEACHER` (R11).
- The answer is `{added, skipped, rejected}` with line numbers and codes; it never carries the text of a rejected line.
- The batch insert of #435 and the access checks and locks of #433/#434 move into shared components; their behaviour does not change.

## Out of scope

Import of a file (CSV, Excel), a context column, a preview endpoint, undo of an import, stripping list markers, any frontend (#592), practice (#576).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `vocabulary`: two ADDED requirements, R10 (student import) and R11 (teacher import). No existing requirement changes.

## Impact

- Backend: the `vocabulary` package (two endpoints, request and response records, line parser, shared batch and access components), two validation constraints in `common/validation` and their codes in `FieldErrorCodes`, `WordlistRepository.insertAll` parameters.
- API: two new endpoints. No migration, no new dependency, no new property, no change of `infra/`.
- Logs carry ids, counts and outcomes only, never pasted text or entries.
