## ADDED Requirements

### Requirement: R1 A teacher creates a class with one own student
`POST /api/teacher/classes` SHALL create a class with the caller's student and return 201 with the class. Invalid input is 400 `VALIDATION_FAILED` before the student check; any `studentId` string that is not an own student's id is one 404 `NOT_FOUND`. Times may be past or future, overlaps are allowed, unknown properties are ignored. Checks run in order: CSRF (403), deactivated or no session (401), role (403), body (400), student (404).

#### Scenario: schedule/R1-S1 A class is created and answered with every property, in en and ru
- **GIVEN** a logged-in teacher A with the students "Anna Smith" and "Анна Иванова"
- **WHEN** teacher A sends `POST /api/teacher/classes` for "Anna Smith" with `startsAt` "2026-03-01T10:00:00Z", `durationMinutes` 60, `meetingUrl` "https://meet.example.com/a", `whiteboardUrl` "HTTP://board.example.com/б?x=1" and the comment "Bring the homework", and for "Анна Иванова" with the comment "Повторить падежи\nи «времена» 🙂"
- **THEN** both responses are 201 with a `Cache-Control` containing `no-store` and exactly `{id, studentId, studentName, startsAt, durationMinutes, meetingUrl, whiteboardUrl, comment, status, rescheduled, originalStartsAt, seriesId}`, with the sent student, name, duration, URLs and comment as sent, `startsAt` "2026-03-01T10:00:00.000Z", `status`, `originalStartsAt` and `seriesId` null and `rescheduled` false; the two rows hold teacher A and these values

#### Scenario: schedule/R1-S2 A minimal past class, blank strings, duration ends, ignored properties and an overlap
- **GIVEN** a logged-in teacher A with the students "Anna" and "Boris", and a class of "Anna" starting "2020-01-01T10:00:00Z" for 60 minutes
- **WHEN** teacher A creates a class for "Anna" with only `studentId`, `startsAt` "2020-01-01T10:00:00Z" and `durationMinutes` 5, then one for "Boris" at the same time with `durationMinutes` 480, `meetingUrl` "", `whiteboardUrl` "   ", a `comment` of spaces, a no-break space and a line break, `status` "HELD", `rescheduled` true, `originalStartsAt` "2019-01-01T00:00:00Z" and `seriesId` of a random UUID
- **THEN** both responses are 201 with `meetingUrl`, `whiteboardUrl`, `comment`, `status`, `originalStartsAt` and `seriesId` null and `rescheduled` false, the rows hold nulls there, and all three classes exist

#### Scenario: schedule/R1-S3 Accepted instants are stored exactly, cut to milliseconds
- **GIVEN** a logged-in teacher A with a student
- **WHEN** teacher A creates classes with `startsAt` "0001-01-01T00:00:00Z", "9999-12-31T23:59:59.999999999Z", "2026-03-01T10:00:00.1Z" and "2026-03-01T10:00:00.123999999Z", and lists a range around each
- **THEN** every create is 201 with `startsAt` "0001-01-01T00:00:00.000Z", "9999-12-31T23:59:59.999Z", "2026-03-01T10:00:00.100Z" and "2026-03-01T10:00:00.123Z", each list returns the same string, and the stored values hold no microseconds

#### Scenario: schedule/R1-S4 Any other instant form is refused
- **GIVEN** a logged-in teacher A with a student and an otherwise valid body
- **WHEN** teacher A sends it with `startsAt` in turn missing, null, "", the number 1772359200, "2026-03-01T10:00:00+03:00", "2026-03-01T10:00:00+00:00", "2026-03-01T10:00:00", "2026-03-01T10:00Z", "2026-03-01t10:00:00z", "2026-03-01 10:00:00Z", " 2026-03-01T10:00:00Z", "2026-03-01", "2026-02-30T10:00:00Z", "2026-03-01T24:00:00Z", "2026-03-01T10:00:60Z", "2026-03-01T10:00:00.Z", "2026-03-01T10:00:00.1234567890Z", "0000-01-01T00:00:00Z", "-0001-01-01T00:00:00Z", "10000-01-01T00:00:00Z" and "+10000-01-01T00:00:00Z"
- **THEN** every response is 400 `VALIDATION_FAILED` with `errors` exactly one entry at `startsAt`: `REQUIRED` for missing, null and "", `INVALID_TYPE` for the number and `INVALID_FORMAT` for the rest; no response contains the sent text and no class is stored

#### Scenario: schedule/R1-S5 Text limits and characters of the URLs and the comment
- **GIVEN** a logged-in teacher A with a student and an otherwise valid body
- **WHEN** teacher A sends it with a `meetingUrl` and `whiteboardUrl` of 2000 characters and a `comment` of 2000 times "ё" with a tab and line breaks, then in turn with each URL of 2001 characters, `comment` of 2001 times "ё" and of 1001 emoji, each URL "ftp://example.com", "javascript:alert(1)", " https://example.com" and "https://user@example.com", `comment` "a\u0000b" and with a lone surrogate, and `meetingUrl` 5 and `comment` true
- **THEN** the first is 201 with the three values as sent; the others are 400 with `errors` exactly one entry at that field: `TOO_LONG` for the long ones, `INVALID_FORMAT` for the bad URLs, the NUL and the surrogate, `INVALID_TYPE` for the number and the boolean; only the first class is stored

#### Scenario: schedule/R1-S6 Wrong student id type, duration and several bad fields
- **GIVEN** a logged-in teacher A with a student
- **WHEN** teacher A sends otherwise valid bodies in turn without `studentId`, with `studentId` null and 5, with `durationMinutes` missing, null, 4, 481, 60.5 and "60", and one body with `studentId` missing, `startsAt` "x", `durationMinutes` 0 and `meetingUrl` "x"
- **THEN** all are 400 `VALIDATION_FAILED`: `REQUIRED` at `studentId` for missing and null, `INVALID_TYPE` for 5; `REQUIRED` at `durationMinutes` for missing and null, `INVALID_FORMAT` for 4 and 481, `INVALID_TYPE` for 60.5 and "60"; the last has `errors` exactly `[{durationMinutes, INVALID_FORMAT}, {meetingUrl, INVALID_FORMAT}, {startsAt, INVALID_FORMAT}, {studentId, REQUIRED}]`; no class is stored

#### Scenario: schedule/R1-S7 Every id that is not an own student is one identical 404, and an invalid body wins
- **GIVEN** teacher A logged in with the student "Anna", teacher B with the student "Борис", a student "Вера" with no teacher and an admin
- **WHEN** teacher A creates a class with the `studentId` of "Борис", of "Вера", of the admin, of teacher A, of teacher B, an unknown UUID, "abc", "1-1-1-1-1" and Anna's id in upper case, and then with "Борис"'s id and `durationMinutes` 4
- **THEN** the first nine responses are 404 `NOT_FOUND` with no `errors` property and equal bodies, none containing "Борис" or "Вера"; the last is 400 `VALIDATION_FAILED` at `durationMinutes`; no class is stored

#### Scenario: schedule/R1-S8 Only an active teacher creates, and the check order holds
- **GIVEN** a student of teacher A, a logged-in admin, a logged-in student, a logged-in teacher B who is then deactivated, a client with a CSRF cookie and no session, a client with neither, and teacher A logged in
- **WHEN** the admin, the student, teacher B and the client with a CSRF cookie send a create with `durationMinutes` 4, teacher A sends a valid create without a CSRF token, and the client with neither sends one
- **THEN** the admin's and the student's responses are 403 `FORBIDDEN`, teacher B's and the client's are 401 `UNAUTHENTICATED`, teacher A's and the last are 403 `CSRF_INVALID`; no class is stored

#### Scenario: schedule/R1-S9 Creating in parallel with the student's removal leaves no class of a removed student
- **GIVEN** a logged-in teacher A with a student "Анна"
- **WHEN** teacher A removes the student and sends 5 creates for her at the same time
- **THEN** the removal is 204, each create is 201 or 404 `NOT_FOUND` and none is a 500, and no class of "Анна" is stored

#### Scenario: schedule/R1-S10 Creating in parallel with the teacher's deactivation leaves no class
- **GIVEN** a logged-in admin and a logged-in teacher A with a student
- **WHEN** the admin deactivates teacher A while teacher A sends 5 creates
- **THEN** the deactivation succeeds, each create is 201 or 401 `UNAUTHENTICATED` and none is a 500, and no class of teacher A is stored

### Requirement: R2 A teacher lists own classes in a time range
`GET /api/teacher/classes?from=&to=` SHALL return 200 with an unpaginated array of the caller's classes with `from <= startsAt < to`, ordered by `startsAt` then `id`. `from` and `to` are required UTC instants in the form of R1, `from < to`, at most 62 days apart, else 400 `VALIDATION_FAILED`; role and session (403, 401) come first. Classes are deleted for good when their student is removed or their teacher deactivated.

#### Scenario: schedule/R2-S1 The range is inclusive at from, exclusive at to, and ordered by start then id
- **GIVEN** a logged-in teacher A with the students "Anna Smith" and "Анна Иванова", classes (inserted out of order) starting just before `from`, at `from`, two overlapping at one later instant, at `to` minus 1 ms and at `to`, and "Anna Smith" then renamed to "Anna Brown"
- **WHEN** teacher A lists the range
- **THEN** the response is 200 with a `Cache-Control` containing `no-store` and the classes at `from`, the two of one instant (smaller id first) and at `to` minus 1 ms, each with exactly `{id, studentId, studentName, startsAt, durationMinutes, meetingUrl, whiteboardUrl, comment, status, rescheduled, originalStartsAt, seriesId}`, the current student name, the stored URLs and comment, `.SSSZ` times and `seriesId` null

#### Scenario: schedule/R2-S2 Only the caller's classes are listed
- **GIVEN** teacher A with a student and no class in March 2026, and teacher B with a student "Борис" and a class in March 2026
- **WHEN** teacher A and teacher B each list March 2026
- **THEN** teacher A gets 200 `[]`, containing no "Борис", and teacher B gets exactly that one class

#### Scenario: schedule/R2-S3 Stored status, rescheduled and original start are answered to the teacher
- **GIVEN** teacher A with four classes whose rows are set directly to `status` null, `HELD`, `CANCELLED_IN_ADVANCE` and `CANCELLED_PAID`, one of them with `rescheduled` true and `original_starts_at` "2026-02-28T09:00:00Z"
- **WHEN** teacher A lists the range
- **THEN** the items hold `status` null, "HELD", "CANCELLED_IN_ADVANCE" and "CANCELLED_PAID", that one holds `rescheduled` true and `originalStartsAt` "2026-02-28T09:00:00.000Z", and the others false and null

#### Scenario: schedule/R2-S4 The range is at most 62 days and from is before to
- **GIVEN** a logged-in teacher A
- **WHEN** teacher A lists with `from` "2026-01-01T00:00:00Z" and `to` "2026-03-04T00:00:00Z" (62 days), "2026-03-04T00:00:00.000999Z" (the same after the cut), "2026-03-04T00:00:00.001Z", "2026-01-01T00:00:00Z", "2026-01-01T00:00:00.000999Z" and "2025-12-31T00:00:00Z"
- **THEN** the first two are 200 and the other four are 400 `VALIDATION_FAILED` with `errors` exactly `[{to, INVALID_FORMAT}]`

#### Scenario: schedule/R2-S5 Missing, blank, repeated and malformed parameters are named
- **GIVEN** a logged-in teacher A
- **WHEN** teacher A lists with no parameters, with `from=` and `to=%20`, with each of `from` and `to` given twice, with `from` "2026-01-01T00:00:00+00:00" and `to` "1772359200000", and with a valid `from` and `to` "0000-01-01T00:00:00Z"
- **THEN** all are 400 `VALIDATION_FAILED`: `errors` exactly `[{from, REQUIRED}, {to, REQUIRED}]` for the first two, `[{from, INVALID_FORMAT}, {to, INVALID_FORMAT}]` for the next two cases, and `[{to, INVALID_FORMAT}]` for the last

#### Scenario: schedule/R2-S6 Only an active teacher lists, and role comes before the range
- **GIVEN** a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, and a client with no session
- **WHEN** each sends `GET /api/teacher/classes` with no parameters
- **THEN** the admin and the student get 403 `FORBIDDEN`, teacher A and the client get 401 `UNAUTHENTICATED`

#### Scenario: schedule/R2-S7 Removing a student and deactivating a teacher delete the classes for good
- **GIVEN** teacher A with the students "Anna" and "Boris" and teacher B with the student "Вера", each student with a past `HELD` class and a future class
- **WHEN** teacher A removes "Anna", the admin deactivates teacher B and then reactivates teacher B, and teacher A adds "Anna" again
- **THEN** no class of "Anna" or "Вера" is stored, teacher A's list holds only Boris's two classes, and teacher B logs in again and lists `[]`

### Requirement: R3 A student lists the classes they take part in
`GET /api/student/classes?from=&to=` SHALL return 200 with the classes of the caller's current teacher in which the caller takes part, with the range rule and order of R2, each exactly `{id, teacherName, startsAt, durationMinutes, meetingUrl, whiteboardUrl, status, rescheduled}`. `status` is `SCHEDULED` (none stored), `HELD` or `CANCELLED`. A student with no teacher gets `[]`. Role and session (403, 401) come first.

#### Scenario: schedule/R3-S1 A student reads own classes without the teacher's book-keeping
- **GIVEN** teacher "Мария Петрова" with the students "Anna" and "Boris", classes of "Anna" at `from`, at `to` and between with URLs, the comment "Повторить падежи", `rescheduled` true and an original start, and a class of "Boris" in the range, and the teacher then renamed to "Мария Иванова"
- **WHEN** "Anna" lists the range
- **THEN** the response is 200 with a `Cache-Control` containing `no-store` and her classes at `from` and between, in that order, each with exactly `{id, teacherName, startsAt, durationMinutes, meetingUrl, whiteboardUrl, status, rescheduled}`, `teacherName` "Мария Иванова", `.SSSZ` times and `rescheduled` as stored; the body contains neither the comment nor the original start

#### Scenario: schedule/R3-S2 The status is simplified for the student
- **GIVEN** a student with four classes whose rows are set directly to `status` null, `HELD`, `CANCELLED_IN_ADVANCE` and `CANCELLED_PAID`
- **WHEN** the student lists the range
- **THEN** the items hold `status` "SCHEDULED", "HELD", "CANCELLED" and "CANCELLED"

#### Scenario: schedule/R3-S3 A removed or moved student sees only the current teacher's classes
- **GIVEN** a student "Анна" of teacher A with a class in the range, and teacher B with another class for another student
- **WHEN** "Анна" lists the range after teacher A removes her, again after teacher B adds her and a class of hers with teacher B is stored, and again after teacher B removes her and teacher A adds her back
- **THEN** the first response is 200 `[]`, the second holds only teacher B's class of "Анна", and the third is 200 `[]`

#### Scenario: schedule/R3-S4 The student's range follows the same rules
- **GIVEN** a logged-in student with no teacher
- **WHEN** the student lists a valid range of 62 days, a range of 62 days and 1 ms, no parameters, and `from` given twice with a `to` that is not an instant
- **THEN** the responses are 200 `[]`, 400 at `to` (`INVALID_FORMAT`), 400 `[{from, REQUIRED}, {to, REQUIRED}]` and 400 `[{from, INVALID_FORMAT}, {to, INVALID_FORMAT}]`

#### Scenario: schedule/R3-S5 Only a student reads this list
- **GIVEN** a logged-in teacher, a logged-in admin, a logged-in teacher who is then deactivated, and a client with no session
- **WHEN** each sends `GET /api/student/classes` with no parameters
- **THEN** the teacher and the admin get 403 `FORBIDDEN`, the deactivated teacher and the client get 401 `UNAUTHENTICATED`
