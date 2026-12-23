# Design

## Context

See the proposal. The change is one new package, one table and three endpoints, plus one mapping in the shared `common/ApiExceptionHandler` (decision 7). It relies on: `TeacherStudentRepository.findStudent`, `UserRepository.findActiveByIdForUpdate`, `AssignmentEnding` (the only delete from `teacher_students`), `CanonicalUuidValidator.parse`, `@HttpUrl`, `AnswerText.isBlank`, `InstantJsonConfig` (output `.SSSZ`), `NulRejectingJsonConfig` and the strict string and integer Jackson configs.

## Goals / Non-Goals

Goals: `schedule` R1 to R3. Non-goals: the proposal's "Out of scope".

## Decisions

### 1. Package and names

`com.teachdash.schedule/{api,api/dto,domain,persistence}`. Types: `TeacherClassController`, `StudentClassController`, `ScheduleService`, `ScheduledClassRepository`, `ScheduledClass`, `StudentScheduledClass`, `NewClass`, `ClassStatus`, `StudentClassStatus`, `StrictInstant`, `TimeRange` (domain), `CreateClassRequest`, `TeacherClassResponse`, `StudentClassResponse`, `ClassStart`, `ClassStartValidator` (dto). No type is named `Class` (it would clash with `java.lang.Class`) and none says "lesson".

### 2. Migration `V41__classes.sql`

Recheck the number against `origin/main` before the code gate and renumber if taken.

Table `classes`:

| column | type |
|---|---|
| `id` | `uuid primary key` |
| `teacher_id` | `uuid not null` |
| `student_id` | `uuid not null` |
| `starts_at` | `timestamptz not null` |
| `duration_minutes` | `integer not null` |
| `meeting_url` | `text` |
| `whiteboard_url` | `text` |
| `comment` | `text` |
| `status` | `text`, check in (`HELD`, `CANCELLED_IN_ADVANCE`, `CANCELLED_PAID`) |
| `rescheduled` | `boolean not null default false` |
| `original_starts_at` | `timestamptz` |

`foreign key (teacher_id, student_id) references teacher_students (teacher_id, student_id) on delete cascade`, as `course_assignments`. Indexes `(teacher_id, starts_at)` for the teacher's list and `(student_id, starts_at)` for the student's list; the second also finds the rows of the cascade, which looks them up by student. No length checks, by the repo's convention. No code is added to removal or deactivation: both end in a delete from `teacher_students`.

### 3. Create: lock, check, insert

One transaction: `findActiveByIdForUpdate(teacherId)` (empty gives 401), `findStudent(teacherId, studentId)` (empty gives 404, otherwise it gives `studentName`), insert with an application-generated id.

Removal locks the teacher row first and deactivation updates it, so both wait for a running create or the create waits for them. A create that goes first is deleted by the cascade (201, then gone); one that goes second finds no active teacher (401) or no student (404). The `teacher_students` row cannot disappear between the check and the insert, so no foreign key violation and no 500 occurs.

### 4. Body binding and validation

`CreateClassRequest`: `studentId` `String` `@NotNull`; `startsAt` `String` `@NotBlank` and a constraint for the strict form; `durationMinutes` `Integer` `@NotNull @Min(5) @Max(480)`; the URLs `@HttpUrl @Size(max = 2000)`; `comment` `@Size(max = 2000)` (UTF-16 units, controls and newlines kept). The compact constructor turns a blank URL or comment (`AnswerText.isBlank`) into null. Ids stay text, as in `StartLiveSessionRequest`: after validation `CanonicalUuidValidator.parse(studentId)` gives the 404, so an id in upper case is a 404 too, and so is `""`, which passes `@NotNull` (D10). `@Valid` runs before the service, hence 400 before 404. Unknown properties are ignored by default. A wrong JSON type stops reading, so only that field is listed (`api-errors` R1).

### 5. The strict instant

One small parser in `schedule.domain`, used by the body constraint and both queries: `uuuu` as exactly four digits (`appendValue(YEAR, 4)`, so no sign and no fifth digit), literal `-`, `T` and `:`, seconds required, `appendFraction(NANO_OF_SECOND, 1, 9, true)` optional, literal `Z`, case-sensitive, `ResolverStyle.STRICT` (no `24:00`, no `:60`); year 0000 is refused; the body constraint also refuses year 9999, the queries accept it (D2: `to` is exclusive, so a later class could never be listed); the result is cut to milliseconds.

`AnswerLookup` has a parser too, but it accepts offsets and is private to `answers`. Making it serve both would need an option for offsets and a change to approved behaviour paths, so `schedule` has its own and `answers` is not touched.

`Instant` is never bound by Jackson or Spring.

### 6. Storing and reading instants

`starts_at` is bound and read as `OffsetDateTime` in UTC (`setObject`, `getObject(..., OffsetDateTime.class)`), not `java.sql.Timestamp`: the legacy calendar switches to Julian dates before 1582 and would shift year 0001. The cut to milliseconds happens before binding, because the driver rounds nanoseconds to microseconds.

### 7. Lists

The controllers read `HttpServletRequest.getParameterValues("from")` and `getParameterValues("to")`, so a repeated parameter is seen and no other name is looked at (D12). Not `MultiValueMap<String, String>`: it reads the parameter map, where the firewall checks every name, so a control or unassigned character in any name gives a 500. Not `@RequestParam List<String>`: it splits a single value on commas.

A query string the container refuses (undecodable, a parameter with an empty name, more than 1000 parameters) makes Tomcat throw `InvalidParameterException` while the parameters are read. `common/ApiExceptionHandler` maps it to 400 `MALFORMED_REQUEST` with no `errors`, and logs it without its message, which quotes the sent name and value (D11). The handler is shared, so this holds for every endpoint that reads query parameters.

Each of `from` and `to`: more than one value, blank ones too, is `INVALID_FORMAT`; otherwise absent or blank is `REQUIRED` and a failed parse is `INVALID_FORMAT`; when both parse, `to <= from` or `Duration.between(from, to).compareTo(Duration.ofDays(62)) > 0` is `INVALID_FORMAT` at `to`.

Teacher query: `classes` joined to `users` for the student name, `where teacher_id = :caller and starts_at >= :from and starts_at < :to order by starts_at, id`. Student query: from `teacher_students` where `student_id = :caller`, joined to `classes` on both ids and to `users` for the teacher name, so it is scoped by `teacher_id` (constitution §8) and a teacherless student gets `[]`. Names are read live. The student status is mapped in the repository's row mapper, so the student record never holds the stored status: null `SCHEDULED`, `HELD`, both cancellations `CANCELLED`. The student record has no comment, original start or student id.

All three answers send `Cache-Control: no-store`, as `StudentHomeworkController`.

### 8. Size of an unpaginated answer

An item is about 6 KB at most in ASCII (two URLs and a comment of 2000 characters), about 25 KB in the worst escaped case. A range is at most 62 days: a teacher with 10 classes a day has 620 items, about 3.7 MB at the ASCII maximum and typically under 300 KB. No cap (D6); `list-paging` R1 does not cover this list.

## Observability

The only new log line is for a refused query, without the exception's message (decision 7). URLs, comments and sent query text are never put into logs, traces or metrics.

## Dependencies

None.

## Risks / Trade-offs

- [Nothing limits how many classes a teacher creates, so one answer can grow large] → accepted (D6); a cap can be added later.
- [Removing a student erases the class history, held and paid ones too, and the dialogs do not say so] → the issue's decision; follow-up frontend issue for the texts.
- [V41 taken by another change] → renumber before the code gate and rerun the backend tests.

## Migration Plan

One additive migration; rollback is the previous application version, which ignores the table.
