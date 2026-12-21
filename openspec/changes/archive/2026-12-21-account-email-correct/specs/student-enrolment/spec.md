## MODIFIED Requirements

### Requirement: R16 Teacher-triggered mail is limited per teacher
In `smtp` mode each call of a teacher that would mail a link (R1 register or assign, R12 reset link, accounts R23 email correction) SHALL spend one slot of a budget per teacher, shared by these endpoints. The default is 30 per hour (`teachdash.rate-limit.teacher-mail.max`, `.window`). Over it the call MUST answer 429 `RATE_LIMITED` with `Retry-After` and change nothing. A 404 or 409 spends no slot, except the 409 `EMAIL_TAKEN` of accounts R23. `response` mode and other callers are not counted.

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
