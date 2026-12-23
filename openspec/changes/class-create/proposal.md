# Proposal

## Clarifications

Issue #448 (`class-create`). The issue text is the agreed scope. Unattended run: the engineer delegated all gates and questions to the main agent. Every item below is "decided by the main agent on the engineer's delegation".

Adds to or narrows the issue: D1, D2 (year limits), D3, D4, D5, D8, D10 (ids), D11 and D12.

1. Scope: the issue text; backend only; new capability `schedule`, R1 to R3. Reason: the issue reserves them. [decided by the main agent on the engineer's delegation]
2. Migration: `classes` in the next free Flyway number (V42 now), with `status`, `rescheduled` and `original_starts_at`; `seriesId` is answered as null with no column. Reason: #449 fills the columns, #450 adds the series. [decided by the main agent on the engineer's delegation]
3. A class is never called "lesson" in names, errors or specs. Reason: constitution section 3. [decided by the main agent on the engineer's delegation]
4. Check order is the platform's real one: CSRF before session and role (`accounts` R27, `translation` R1), role before id validation. Reason: no new behaviour in the security chain. [decided by the main agent on the engineer's delegation]
5. Questions left to the spec (instant parsing, the 62-day check, characters in comment and URLs, size of one answer, the student's status, removal or deactivation during create, a student who changes teacher) are answered by the decisions below. [decided by the main agent on the engineer's delegation]
6. An open question takes the option easiest to undo and is logged here. Cascade deletion of classes with the student is an owner decision, already in the issue. [decided by the main agent on the engineer's delegation]
- D1: instants end in `Z`; offsets are refused. Reason: the issue says "UTC, `Z`"; accepting offsets later breaks nobody; no `+` decoding in queries. [decided by the main agent on the engineer's delegation]
- D2: `startsAt` takes years 0001 to 9998, `from` and `to` 0001 to 9999; other years, 0000 included, are `INVALID_FORMAT`; both ends of `startsAt` are read back exactly. Reason: `to` is exclusive, so a class at the last instant of year 9999 could never be listed; the last accepted one is listed with `to` "9999-01-01T00:00:00Z". This narrows the issue's "any time". [decided by the main agent on the engineer's delegation]
- D3: seconds are required, a fraction of 1 to 9 digits is optional, cut to milliseconds before every check, store and query. Reason: the API answers milliseconds. [decided by the main agent on the engineer's delegation]
- D4: range errors (`to <= from`, over 62 x 24 hours) are `INVALID_FORMAT` at `to`; exactly 62 days is accepted; each bad parameter is reported; blank or missing is `REQUIRED`; a parameter given more than once is always `INVALID_FORMAT`, also when both values are blank. Reason: the existing field codes are enough. [decided by the main agent on the engineer's delegation]
- D5: a blank URL or comment becomes null first; any other value is stored as sent, not trimmed. Reason: as link items. [decided by the main agent on the engineer's delegation]
- D6: no cap on the list. Reason: the issue says unpaginated; a cap can be added later. [decided by the main agent on the engineer's delegation]
- D7: the student's status is `SCHEDULED` for none, `HELD`, and `CANCELLED` for both cancellations. Reason: the issue hides the paid difference. [decided by the main agent on the engineer's delegation]
- D8: all three answers are `no-store`. Reason: the issue names only the student read; homework does the same on teacher answers; additive. [decided by the main agent on the engineer's delegation]
- D9: a moved student sees only the current teacher's classes. Reason: the old ones went with the cascade. [decided by the main agent on the engineer's delegation]
- D10: a `studentId` of "" or of an own student's id in upper case is the same 404 as other malformed ids. Reason: easiest to undo, accepting it later breaks nobody. [decided by the main agent on the engineer's delegation]
- D11: a query string the container refuses (undecodable, such as `from=%zz` or the lone surrogate `%ED%A0%80`; a parameter with an empty name; more than 1000 parameters) is 400 `MALFORMED_REQUEST` with no `errors`, on both lists, and neither the answer nor a log holds the sent text. It is fixed in the shared error handler, so every other endpoint that reads query parameters answers 400 where it answered 500; no other capability's spec changes because none describes that case. Reason: the container refuses the whole query, so no parameter can be named; same as broken JSON (`api-errors` R1-S8). [decided by the main agent on the engineer's delegation]
- D12: otherwise, query parameters other than `from` and `to` are ignored whatever their name holds, a control character (`%00`, `%0A`) or an unassigned character (`%EF%BF%BF`) included. Reason: reading all parameters as a `MultiValueMap` checks every name and gives a 500; the lists need only two names. [decided by the main agent on the engineer's delegation]
- D13: design.md is corrected to the code (review findings F2 to F4). Reason: the design and the code must say the same. [decided by the main agent on the engineer's delegation]
- D14: a create sent as `application/x-www-form-urlencoded` with a refused field name (such as `X%00`) still answers 500, as on every endpoint with a JSON body, until #928; D11 and D12 speak of query strings only. Reason: the defect was on `main` before this change and sits in the shared layer, so it belongs to `api-errors` (review finding F5). [decided by the main agent on the engineer's delegation]
- An invalid body wins over a bad student (400 before 404). Reason: the platform binds and validates the body before the service runs. [decided by the main agent on the engineer's delegation]
- A create holds the teacher's row lock. Reason: it serialises with removal and deactivation, the pattern of course assignment. [decided by the main agent on the engineer's delegation]
- The texts of the student removal and teacher deactivation dialogs are a follow-up frontend issue. Reason: this change is backend only. [decided by the main agent on the engineer's delegation]

Research: two `researcher` angles, done before the proposal (`.agents/reports/class-create/clarify.md`).

- Access and lifecycle: the order is CSRF, session revocation (401), role (403), body, service; a create locks the teacher row (`findActiveByIdForUpdate`) and then reads the student (`TeacherStudentRepository.findStudent`), so no foreign key violation is possible; `teacher_students` has `UNIQUE(student_id)`, so a move is remove then add, and reactivation restores nothing; no architecture test or coverage script entry is needed.
- Validation: `Instant` must not be bound directly (Jackson and Spring accept epoch numbers, huge years, `24:00`); a strict string parser is needed (precedent `AnswerLookup`); responses are cut to `.SSSZ` by `InstantJsonConfig`; `@HttpUrl` and the NUL and lone surrogate rejection already exist; unknown body properties are ignored; one item is about 6 KB (worst 25 KB).

## Why

Teachers need to put a call with a student on a calendar, and students need to see when it is. Nothing of the schedule exists yet; outcomes (#449), repeats (#450), reminders (#452) and groups (#453) build on it.

## What Changes

- New table `classes` (V42), tied to the student's enrolment with cascade deletion.
- `POST /api/teacher/classes` creates a class (`schedule` R1).
- `GET /api/teacher/classes?from=&to=` lists the teacher's classes (R2).
- `GET /api/student/classes?from=&to=` lists the student's classes, without comment and paid difference (R3). Absorbs #451.
- Removing a student or deactivating the teacher now also deletes the classes. The frontend texts of student removal (`web-teacher-students`) and teacher deactivation (`web-admin-teachers`) do not name classes: a follow-up frontend issue, not this change.

## Out of scope

Edit, delete and outcome (#449), repeats (#450), reminders (#452), groups (#453), a link from a class to a lesson (#602), a student's class history and counts (#600), starting a live session (#444), price or payment, an overlap check, a list cap, any frontend change.

## Capabilities

### New Capabilities
- `schedule`: classes (scheduled calls) of a teacher with a student, and their lists for both.

### Modified Capabilities

None.

## Impact

New package `com.teachdash.schedule` and migration V42. One change to existing endpoints (D11): on every endpoint that reads query parameters, a query string the container refuses (D11) answers 400 `MALFORMED_REQUEST` instead of 500. No new dependency.
