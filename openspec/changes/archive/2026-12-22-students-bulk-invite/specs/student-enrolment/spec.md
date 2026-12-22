## ADDED Requirements

### Requirement: R17 A teacher adds students in bulk, line by line
`POST /api/teacher/students/bulk` SHALL add each of `students` as R1 does, on its own. It answers 200 `{created, failed, results}`, one entry per line (`index`, stripped `email`, `status`). A created line has `id` and `mailedTo` (`smtp`) or `setPasswordLink` (`response`). A failed line stores nothing and has `code` (that of the single path's 4xx error other than 401, as R1's; `INTERNAL_ERROR` for any other failure) and `errors` or `retryAfterSeconds`; in `smtp` mode a slot it took stays spent.

#### Scenario: student-enrolment/R17-S1 Lines are created and mailed in smtp mode
- **GIVEN** `smtp` mode, a logged-in teacher and a budget that covers the lines
- **WHEN** the teacher adds two lines with new emails and the worker runs due jobs
- **THEN** the response is 200 with `created` 2, `failed` 0 and `results` in request order with `index` 0 and 1, status `created`, each line's `id` and `mailedTo`, one mail sent to each address in the student's native language, and both students in the teacher's list

#### Scenario: student-enrolment/R17-S2 Lines carry the link in response mode
- **GIVEN** `response` mode and a logged-in teacher
- **WHEN** the teacher adds two lines with new emails and the link of the first line is used to set the password "new-password-1"
- **THEN** each created entry has `id` and a `setPasswordLink` that starts with the configured base URL and carries the token in the URL fragment, there is no `mailedTo`, no mail is queued, and the first student logs in with "new-password-1"

#### Scenario: student-enrolment/R17-S3 Refused lines carry the single-student code and the others run
- **GIVEN** a logged-in teacher A, an email of a teacher, an email of an admin, a student already assigned to A, and a student without a password assigned to teacher B
- **WHEN** teacher A adds lines in this order: the teacher's email, the admin's email, the assigned student's email, teacher B's student's email, and a new email
- **THEN** the response is 200 with `created` 1 and `failed` 4, the codes of lines 0 to 3 are `EMAIL_TAKEN`, `EMAIL_TAKEN`, `ALREADY_ENROLLED` and `STUDENT_EXISTS`, line 4 is `created`, and teacher B's student is still in teacher B's list only

#### Scenario: student-enrolment/R17-S4 An invalid line fails alone with its errors
- **GIVEN** a logged-in teacher
- **WHEN** the teacher adds lines with a blank name, an invalid email, a name of 201 characters, an email with an invisible character, a line with no `name` and a line with no `email`, and a valid line " anna@example.com " with a name of "Anna"
- **THEN** the response is 200 with `created` 1 and `failed` 6, each failed line has code `VALIDATION_FAILED` and `errors` naming the field `name` or `email` with the code of the single endpoint (`REQUIRED` for a missing field), the created entry shows the email "anna@example.com" and the account stores it without the whitespace, and no account exists for the failed lines

#### Scenario: student-enrolment/R17-S5 The same email twice creates one account
- **GIVEN** a logged-in teacher
- **WHEN** the teacher adds the lines "anna@example.com" and "ANNA@example.com", and a line with a new email between them
- **THEN** the first line is `created`, the repeated line fails with `ALREADY_ENROLLED`, the line between them is `created`, and there is exactly one account and one assignment for the email

#### Scenario: student-enrolment/R17-S6 Existing students with no teacher and no password are assigned
- **GIVEN** a logged-in teacher A, and a student without a password, with no teacher and native language "de"
- **WHEN** teacher A adds a line with that student's email in a batch with the native language "fr"
- **THEN** the line is `created`, the student is in teacher A's list, there is still exactly one account with that email, and the student's native language is still "de"

#### Scenario: student-enrolment/R17-S7 A line over the teacher budget fails and stores nothing
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour with one slot used, and a logged-in teacher
- **WHEN** the teacher adds three lines with new emails and the worker runs due jobs
- **THEN** the response is 200 with `created` 1 and `failed` 2, line 0 is `created`, lines 1 and 2 fail with `RATE_LIMITED` and `retryAfterSeconds` between 1 and the window in seconds, no account, assignment or link exists for them, only one mail is sent, and a later single registration is 429

#### Scenario: student-enrolment/R17-S8 Bulk and single calls share the budget
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour, and a logged-in teacher who has registered one student with `POST /api/teacher/students`, and a student assigned to the teacher
- **WHEN** the teacher adds two lines with new emails, and then requests a reset link for the assigned student
- **THEN** line 0 is `created`, line 1 fails with `RATE_LIMITED`, and the reset link request is 429 `RATE_LIMITED`

#### Scenario: student-enrolment/R17-S9 Refused lines spend no slot
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour, a student already assigned to the teacher and a logged-in teacher
- **WHEN** the teacher adds lines with an invalid email, the assigned student's email, a new email, and another new email
- **THEN** lines 0 and 1 fail with `VALIDATION_FAILED` and `ALREADY_ENROLLED`, and lines 2 and 3 are `created`

#### Scenario: student-enrolment/R17-S10 response mode spends no slot
- **GIVEN** `response` mode, a teacher budget of 2 per hour and a logged-in teacher
- **WHEN** the teacher adds three lines with new emails
- **THEN** all three lines are `created` with `setPasswordLink`, and none fails with `RATE_LIMITED`

#### Scenario: student-enrolment/R17-S11 A throttled address fails its line
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour, a recipient address that has used its mail throttle (mail R3), and a logged-in teacher
- **WHEN** the teacher adds a line with that address and a line with a new address, and then registers a student with a third address through `POST /api/teacher/students`
- **THEN** line 0 fails with `RATE_LIMITED` and `retryAfterSeconds`, nothing is stored for it, line 1 is `created`, no mail is sent to the throttled address, and the single registration is 429 `RATE_LIMITED` because the slot of line 0 stays spent

#### Scenario: student-enrolment/R17-S12 A refused address fails its line and spends its slot
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour, an address the mail queue refuses, and a logged-in teacher
- **WHEN** the teacher adds a line with that address, then a line with a new valid address, then another new valid address
- **THEN** line 0 fails with `EMAIL_NOT_DELIVERABLE` and nothing is stored for it, line 1 is `created`, and line 2 fails with `RATE_LIMITED`

#### Scenario: student-enrolment/R17-S13 An unexpected failure of one line fails only that line
- **GIVEN** `smtp` mode, a teacher budget of 4 per hour, a logged-in teacher and a failure whose message carries the line's address while the link mail of the second line is queued
- **WHEN** the teacher adds three lines with new emails, and then registers two students with new addresses through `POST /api/teacher/students`
- **THEN** the bulk response is 200 with `created` 2 and `failed` 1, line 1 fails with `INTERNAL_ERROR`, no account or assignment exists for line 1, lines 0 and 2 are `created` and stored, the first single registration is 201 and the second is 429 `RATE_LIMITED`, because the slot of line 1 stays spent, the entry of line 1 has only `index`, `email`, `status` and `code`, with no text of the failure, and no log line written by the calls contains an email address, a link or a student's id

#### Scenario: student-enrolment/R17-S14 Parallel requests create one account
- **GIVEN** two logged-in teachers
- **WHEN** both send several parallel bulk requests with a line for the same new email
- **THEN** exactly one line over all responses is `created`, every other line for that email fails with `ALREADY_ENROLLED` (same teacher as the winner) or `EMAIL_TAKEN` or `STUDENT_EXISTS` (the other teacher, depending on whether its insert lost the race or its read came after the winner's commit), and there is exactly one account, one assignment and one unused link

#### Scenario: student-enrolment/R17-S15 No log line carries an address or a link
- **GIVEN** a logged-in teacher
- **WHEN** the teacher adds lines that are created and lines that fail, in `response` mode and in `smtp` mode
- **THEN** no log line written by the calls contains an email address, a link or a student's id

#### Scenario: student-enrolment/R17-S16 A line refused with another client error keeps its code
- **GIVEN** `response` mode, a logged-in teacher, and the single-student path, for codes it does not use today, refusing line 1 with a 409 client error with code `STUDENT_LIMIT_REACHED` and one `errors` entry (field `email`), refusing line 2 with a 403 client error with another code and `retryAfterSeconds` 60, and failing line 3 with a 500 server error
- **WHEN** the teacher adds four lines with new emails
- **THEN** the response is 200 with `created` 1 and `failed` 3, line 1 fails with `STUDENT_LIMIT_REACHED` and that `errors` entry, line 2 fails with its code and `retryAfterSeconds` 60, line 3 fails with `INTERNAL_ERROR`, nothing is stored for lines 1 to 3, and line 0 is `created`

### Requirement: R18 The bulk request has one body and teacher-only access
The bulk body SHALL be `{timeZone, nativeLanguage, students: [{name, email}]}`, 1 to 30 lines, one time zone and language for all. A bad `timeZone`, `nativeLanguage`, `students` (missing, not an array, empty, over 30) or line (`null`, not an object, an unknown property, a non-string `name` or `email`) MUST be 400 `VALIDATION_FAILED`, nothing created; a missing or invalid string `name` or `email` fails only its line (R17). Only a teacher, with CSRF, may call it; its students are the caller's.

#### Scenario: student-enrolment/R18-S1 The batch time zone and native language apply to every line
- **GIVEN** a logged-in teacher
- **WHEN** the teacher adds two new students with the time zone "Europe/Belgrade" and the native language " sr "
- **THEN** both lines are `created`, and the teacher's student details show the time zone "Europe/Belgrade" and the native language "sr" for both

#### Scenario: student-enrolment/R18-S2 A bad time zone or native language rejects the whole request
- **GIVEN** a logged-in teacher
- **WHEN** the teacher sends one valid line with, in turn, no time zone, an unknown time zone, no native language, a blank native language and the native language "xx"
- **THEN** the responses are 400 with code `VALIDATION_FAILED` and `errors` with `timeZone` or `nativeLanguage` and the codes of R1 and R13 (`REQUIRED`, `INVALID_FORMAT`), and no account is created

#### Scenario: student-enrolment/R18-S3 A bad students value rejects the whole request
- **GIVEN** a logged-in teacher
- **WHEN** the teacher sends no `students`, `null`, a string, an object, an empty array, and an array of 31 valid lines
- **THEN** the responses are 400 with code `VALIDATION_FAILED` and `errors` with the field `students` and the code `REQUIRED`, `INVALID_TYPE`, `TOO_SHORT` or `TOO_LONG`, and no account is created

#### Scenario: student-enrolment/R18-S11 A bad line shape rejects the whole request
- **GIVEN** a logged-in teacher
- **WHEN** the teacher sends, in turn, requests of a valid line followed by `null`, by a string, by a number, by an object with an unknown property, by an object with `name` as a number, and by an object with `email` as an object
- **THEN** the responses are 400 with code `VALIDATION_FAILED` and `errors` naming `students[1]`, `students[1].name` or `students[1].email` with `INVALID_TYPE` (every case but the unknown property) or `UNKNOWN_FIELD`, and no account is created, not even for the valid line

#### Scenario: student-enrolment/R18-S4 Thirty lines are accepted
- **GIVEN** `response` mode and a logged-in teacher
- **WHEN** the teacher adds 30 lines with new emails
- **THEN** the response is 200 with `created` 30 and `results` of 30 entries with `index` 0 to 29

#### Scenario: student-enrolment/R18-S5 Every line failing still answers 200
- **GIVEN** a logged-in teacher and a student already assigned to the teacher
- **WHEN** the teacher adds two lines with the assigned student's email and an invalid email
- **THEN** the response is 200 with `created` 0, `failed` 2 and two failed entries in order

#### Scenario: student-enrolment/R18-S6 Request without a CSRF token is rejected
- **GIVEN** a logged-in teacher
- **WHEN** the teacher sends a valid bulk request without a CSRF token
- **THEN** the response is 403 with code `CSRF_INVALID`, and no account is created

#### Scenario: student-enrolment/R18-S7 Only a teacher may call it
- **GIVEN** a logged-in admin, a logged-in student and a client with no session
- **WHEN** each sends a valid bulk request
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, the third is 401 with code `UNAUTHENTICATED`, and no account is created

#### Scenario: student-enrolment/R18-S8 A deactivated teacher is refused
- **GIVEN** a teacher with an open session who is then deactivated
- **WHEN** the teacher sends a valid bulk request
- **THEN** the response is 401 with code `UNAUTHENTICATED`, and no account is created

#### Scenario: student-enrolment/R18-S9 A teacher deactivated while the request runs gets 401
- **GIVEN** `response` mode and a logged-in teacher who is deactivated after the first line of a batch of three has been created
- **WHEN** the batch runs on
- **THEN** the response is 401 with code `UNAUTHENTICATED`, the student of the first line stays created, the other lines create nothing, and no mail is queued for any line

#### Scenario: student-enrolment/R18-S10 Created students belong to the calling teacher only
- **GIVEN** teachers A and B, and an email that belongs to a teacher, an admin, a student of teacher B and a student of teacher A
- **WHEN** teacher A adds those four emails and a new one in one request
- **THEN** the lines fail with `EMAIL_TAKEN`, `EMAIL_TAKEN`, `STUDENT_EXISTS` and `ALREADY_ENROLLED`, the new line is `created`, the new student is in teacher A's list and not in teacher B's, and the student of teacher B is still in teacher B's list only

## MODIFIED Requirements

### Requirement: R16 Teacher-triggered mail is limited per teacher
In `smtp` mode a teacher's call mailing a link (R1 register or assign, R17 bulk line, R12 reset link, accounts R23) SHALL spend one slot of a budget per teacher, shared, not per student or address. Default: 30 per hour (`teachdash.rate-limit.teacher-mail.max`, `.window`). Over it a call MUST answer 429 `RATE_LIMITED` (a bulk line fails with it) with `Retry-After` and change nothing. A 404 or 409 spends no slot, except accounts R23's 409 `EMAIL_TAKEN`. `response` mode and other callers are free.

#### Scenario: student-enrolment/R16-S1 Registering over the budget is refused
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour and a teacher who has used it
- **WHEN** the teacher registers a student with a new email and the worker runs due jobs
- **THEN** the response is 429 with code `RATE_LIMITED` and a `Retry-After` between 1 and the window in seconds, no student with that email exists, no assignment and no link are stored, and no mail is queued or sent

#### Scenario: student-enrolment/R16-S2 A reset link over the budget is refused
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour, a student assigned to the teacher with an unused reset link issued by the teacher, and a teacher who has used it
- **WHEN** the teacher requests a reset link for the student and the worker runs due jobs
- **THEN** the response is 429 with code `RATE_LIMITED` and a `Retry-After` between 1 and the window in seconds, no new link is stored, the older link still sets the password, and no mail is queued or sent

#### Scenario: student-enrolment/R16-S3 Both endpoints share one budget
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour, and a teacher whose budget is used up by one registration of a first student and one reset link for a second student
- **WHEN** the teacher registers a student with a third address
- **THEN** the response is 429 with code `RATE_LIMITED`, and no student with the third address exists

#### Scenario: student-enrolment/R16-S4 Other callers are not counted
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour, teacher A who has used it, a student assigned to teacher A, teacher B and an admin
- **WHEN** teacher B registers a student with a new email, and the admin issues a reset link for A's student through `POST /api/admin/users/{id}/reset-link`
- **THEN** teacher B's response is 201 with `mailedTo` and a mail is sent, and the admin's response is 202 with `mailedTo`

#### Scenario: student-enrolment/R16-S5 Refused calls spend no slot
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour with one slot left, a student already assigned to the teacher, and a student assigned to another teacher
- **WHEN** the teacher registers the already assigned student's email, requests a reset link for the other teacher's student, and then registers a new student
- **THEN** the first response is 409 with code `ALREADY_ENROLLED`, the second is 404 with code `NOT_FOUND`, and the third is 201 with `mailedTo`

#### Scenario: student-enrolment/R16-S6 response mode is not limited
- **GIVEN** `response` mode, a teacher budget of 2 per hour and a teacher
- **WHEN** the teacher makes more register and reset-link calls than the budget allows
- **THEN** every register response is 201 with `setPasswordLink`, every reset-link response is 201 with `link`, and none is 429

#### Scenario: student-enrolment/R16-S7 The refused call logs no address or link
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour and a teacher who has used it
- **WHEN** the teacher registers a student with a new email and the call is refused with 429
- **THEN** no log line written by the call contains the address, a link or the student's id

#### Scenario: student-enrolment/R16-S8 Refusals before the budget check keep their answer
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour, a teacher who has used it, a student already assigned to the teacher, and a student of another teacher
- **WHEN** the teacher registers the assigned student's email and requests a reset link for the other teacher's student
- **THEN** the responses are 409 with code `ALREADY_ENROLLED` and 404 with code `NOT_FOUND`, and neither is 429

#### Scenario: student-enrolment/R16-S9 A refused address spends its slot
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour with one slot left, and an address the mail queue refuses
- **WHEN** the teacher registers a student with that address, and then registers a student with a new valid address
- **THEN** the first response is 422 with code `EMAIL_NOT_DELIVERABLE` and nothing is stored, and the second is 429 with code `RATE_LIMITED`

#### Scenario: student-enrolment/R16-S10 Assigning an existing student over the budget is refused
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour, a teacher who has used it, and an existing student account with no teacher and no password
- **WHEN** the teacher registers the student's email
- **THEN** the response is 429 with code `RATE_LIMITED` and a `Retry-After` between 1 and the window in seconds, the student is not assigned to the teacher, no new link is stored, and no mail is queued or sent
