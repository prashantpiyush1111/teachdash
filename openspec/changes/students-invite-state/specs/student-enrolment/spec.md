## MODIFIED Requirements

### Requirement: R2 Teacher sees only own students
`GET /api/teacher/students` SHALL return a page `{items, total}` (list-paging R1) of the teacher's students, by name (ignoring case, per alphabet) then `id`; `q` matches name or email. Items, details and `PATCH` answers have id, name, email, time zone, active, native language and `hasPassword`: `false` until a password is set, never the hash. Any teacher request about an id that is not their assigned student, even malformed, MUST return 404. Teacher endpoints SHALL be allowed only for teachers.

#### Scenario: student-enrolment/R2-S1 List shows only own students
- **GIVEN** teacher A with students S1 and S2, and teacher B with student S3
- **WHEN** teacher A lists students
- **THEN** `items` contain S1 and S2 only, ordered by name, and `total` is 2

#### Scenario: student-enrolment/R2-S2 Another teacher's student is not found
- **GIVEN** a student assigned only to teacher B
- **WHEN** teacher A requests that student's details, and then the details of an id with no account
- **THEN** both responses are 404 with code `NOT_FOUND`

#### Scenario: student-enrolment/R2-S3 Student cannot call teacher endpoints
- **GIVEN** a logged-in student
- **WHEN** the student calls the teacher endpoint that lists students
- **THEN** the response is 403

#### Scenario: student-enrolment/R2-S4 Teacher reads own student's details
- **GIVEN** a student assigned to teacher A
- **WHEN** teacher A requests that student's details
- **THEN** the response is 200 with the student's id, name, email and time zone

#### Scenario: student-enrolment/R2-S5 Admin cannot call teacher endpoints
- **GIVEN** a logged-in admin
- **WHEN** the admin calls the teacher endpoint that lists students
- **THEN** the response is 403

#### Scenario: student-enrolment/R2-S6 Malformed id is not found
- **GIVEN** a logged-in teacher
- **WHEN** the teacher requests the details of the id "not-a-uuid"
- **THEN** the response is 404 with code `NOT_FOUND`

#### Scenario: student-enrolment/R2-S7 Students and admins cannot register or read details
- **GIVEN** a logged-in student and a logged-in admin
- **WHEN** each registers a student and requests a student's details
- **THEN** all responses are 403, and no account is created

#### Scenario: student-enrolment/R2-S8 Teacher endpoints require a session
- **GIVEN** no session
- **WHEN** a client calls the teacher endpoints that list students and read details
- **THEN** both responses are 401 with code `UNAUTHENTICATED`

#### Scenario: student-enrolment/R2-S9 Name order ignores case and follows the alphabet
- **GIVEN** a teacher with students "Boris", "anna", "Ёлка", "Анна" and "яна"
- **WHEN** the teacher lists students
- **THEN** the order of `items` is "anna", "Boris", "Анна", "Ёлка", "яна"

#### Scenario: student-enrolment/R2-S10 A teacher searches their students by name or email
- **GIVEN** teacher A with the students "Анна Петрова" (anna@example.com), "Boris Smith" (petrov.b@example.com) and "Clara Jones" (clara@example.com)
- **WHEN** teacher A lists students with `q` "ПЕТР", and then with `q` "petrov.b@"
- **THEN** the first response is 200 with `items` "Анна Петрова" only and `total` 1, and the second is 200 with `items` "Boris Smith" only and `total` 1

#### Scenario: student-enrolment/R2-S11 Search and paging never return another teacher's students
- **GIVEN** teacher A with the students "Anna 1", "Anna 2" and "Anna 3", and teacher B with the students "Anna B" and "Анна"
- **WHEN** teacher A lists students with `q` "anna", `size` 2 and `page` 0, then `page` 1, and then with no `q`
- **THEN** the first two responses hold two and one items, all assigned to teacher A, with `total` 3, and the third has `total` 3, so no student of teacher B is returned or counted

#### Scenario: student-enrolment/R2-S12 Name order holds across pages
- **GIVEN** teacher A with the students "Boris", "anna", "Ёлка", "Анна" and "яна"
- **WHEN** teacher A lists students with `size` 2 and `page` 0, 1 and 2
- **THEN** the pages hold "anna" and "Boris", then "Анна" and "Ёлка", then "яна", with `total` 5 each time

#### Scenario: student-enrolment/R2-S13 The admin's list of one teacher's students is not paged
- **GIVEN** a logged-in admin and a teacher with 25 students
- **WHEN** the admin lists that teacher's students (R3)
- **THEN** the response is 200 with a JSON array of all 25 students in name order, not an object with `items` and `total`

#### Scenario: student-enrolment/R2-S14 A student registered by the teacher has no password
- **GIVEN** a teacher A who registers a student with a new email
- **WHEN** teacher A lists students, requests the student's details, and changes the student's native language
- **THEN** the list item, the details and the `PATCH` answer are 200 and each has `hasPassword` `false`, and the other fields are as before

#### Scenario: student-enrolment/R2-S15 The flag turns true when the student sets the password
- **GIVEN** a student registered by teacher A, with an unused link
- **WHEN** the link is used to set the password "student-pass-1", and teacher A then lists students, requests the details and changes the native language
- **THEN** the link response is 200 and the list item, the details and the `PATCH` answer each have `hasPassword` `true`

#### Scenario: student-enrolment/R2-S16 A passwordless student assigned through registration shows false
- **GIVEN** a student without a password and with no teacher (made by registering the student with teacher B and then removing the student, R4), and teacher A
- **WHEN** teacher A registers a student with that student's email (R1) and then lists students and requests the details
- **THEN** the registration response is 201, and the list item and the details have `hasPassword` `false`

#### Scenario: student-enrolment/R2-S22 A student with a password joining through a join link shows true
- **GIVEN** a student with a password and no teacher, and an active join link of teacher A
- **WHEN** the student uses the join link (R10) and teacher A then lists students and requests the student's details
- **THEN** the join response is 200 and the list item and the details have `hasPassword` `true`

#### Scenario: student-enrolment/R2-S17 A reset link does not clear the flag
- **GIVEN** a student with a password, assigned to teacher A
- **WHEN** teacher A requests a reset link for the student (R12) and then lists students and requests the details
- **THEN** the reset-link response is 201 and the list item and the details have `hasPassword` `true`, and after the link is used to set a new password the details still have `true`

#### Scenario: student-enrolment/R2-S18 A deactivated student shows the real value
- **GIVEN** teacher A with two students, one with a password and one without, both deactivated by `update users set active = false`
- **WHEN** teacher A lists students and requests each student's details
- **THEN** both items have `active` `false`, and `hasPassword` is `true` for the first and `false` for the second, in the list and in the details

#### Scenario: student-enrolment/R2-S19 No response carries the hash
- **GIVEN** a student with a password and a student without one, both assigned to teacher A
- **WHEN** teacher A lists students, requests each student's details and changes each student's native language
- **THEN** no response body has a `passwordHash` property, and no body contains the `password_hash` value the test reads from the database; each answer has `hasPassword` `true` for the student with a password and `false` for the other

#### Scenario: student-enrolment/R2-S20 Admin student endpoints have no flag
- **GIVEN** a student with a password and a student without one, both assigned to teacher A, and a logged-in admin
- **WHEN** the admin lists teacher A's students (R3), lists each student's teachers (R3) and looks each student up by email (R6)
- **THEN** all responses are 200 and none has a `hasPassword` property, and no teacher entry in the lists of teachers has it

#### Scenario: student-enrolment/R2-S21 Another teacher cannot read or change the flag
- **GIVEN** a student without a password assigned only to teacher A, and teacher B with another student who has a password
- **WHEN** teacher B lists students, requests the student's details and changes the student's native language
- **THEN** the list holds teacher B's student only, with its own `hasPassword` true, the details and the `PATCH` responses are 404 with code `NOT_FOUND`, and the 404 bodies have no `hasPassword` property
