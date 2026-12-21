## ADDED Requirements

### Requirement: R22 An admin corrects a teacher's email while it has no password
`POST /api/admin/teachers/{id}/email` with `{email}` SHALL change a teacher's email while it has no password, void all its unused links and send a new set-password link to the new address by R16 and R17: 200 `{mailedTo}` (`smtp`) or `{setPasswordLink}` (`response`). The old address gets nothing, pending link mails included. The email follows R11. Errors: 409 `EMAIL_LOCKED`, `TARGET_ACCOUNT_DEACTIVATED`, `EMAIL_TAKEN` (any case); 404 for a non-teacher. Admin only. Rejections change nothing.

#### Scenario: accounts/R22-S1 A corrected address gets a set-password link and the old one nothing
- **GIVEN** `smtp` mode, a logged-in admin, a teacher "old.r22s1@example.com" with the native language "en" and no password, with an unused set-password link issued by the admin
- **WHEN** the admin corrects the email to "new.r22s1@example.com", the worker runs due jobs, the older link is used, and then the new mailed link is used to set the password "new-password-1"
- **THEN** the correction is 200 with exactly the property `mailedTo` ("new.r22s1@example.com"), one set-password mail in English goes to the new address with a link that starts with `APP_BASE_URL` followed by `/set-password#token=`, no mail goes to the old address, the older link gets 410 with code `LINK_INVALID`, the teacher logs in with the new email and "new-password-1" and not with the old email, and no log line written by the call contains either address

#### Scenario: accounts/R22-S2 A Russian-speaking teacher gets the Russian text
- **GIVEN** `smtp` mode, a logged-in admin and a teacher with the native language "ru" and no password
- **WHEN** the admin corrects the email and the worker runs due jobs
- **THEN** the response is 200 with `mailedTo` and the mail's subject and body are in Russian and carry a set-password link

#### Scenario: accounts/R22-S3 Response mode returns the link and mails nothing
- **GIVEN** `response` mode, a logged-in admin and a teacher with no password and an unused set-password link
- **WHEN** the admin corrects the email, the worker runs due jobs, the older link is used, and then the returned link is used to set the password "new-password-1"
- **THEN** the correction is 200 with exactly the property `setPasswordLink` and no `mailedTo`, the older link gets 410 with code `LINK_INVALID`, the teacher logs in with the new email and "new-password-1", and no mail is sent and no `mail.send` job exists

#### Scenario: accounts/R22-S4 A teacher with a password keeps the address
- **GIVEN** `smtp` mode, a logged-in admin and a teacher with a password and an unused reset link
- **WHEN** the admin corrects the email
- **THEN** the response is 409 with code `EMAIL_LOCKED`, the email is unchanged, the older link still sets the password, no new link is stored and no `mail.send` job exists

#### Scenario: accounts/R22-S5 A deactivated teacher keeps the address
- **GIVEN** `smtp` mode, a logged-in admin and a deactivated teacher with no password and an unused set-password link
- **WHEN** the admin corrects the email
- **THEN** the response is 409 with code `TARGET_ACCOUNT_DEACTIVATED`, the email is unchanged, the older link is still unused, no new link is stored and no `mail.send` job exists

#### Scenario: accounts/R22-S6 An address of another account is refused in any case
- **GIVEN** `smtp` mode, a logged-in admin, a teacher with no password and an unused set-password link, and another teacher, a student and the admin with their own addresses
- **WHEN** the admin corrects the email to each of the three addresses, once as stored and once in upper case
- **THEN** all six responses are 409 with exactly the `errors` `[{field: "email", code: "EMAIL_TAKEN"}]`, the email is unchanged, the older link still sets the password, no new link is stored and no `mail.send` job exists

#### Scenario: accounts/R22-S7 Whitespace is trimmed and the same address in another case is accepted
- **GIVEN** `smtp` mode, a logged-in admin and a teacher "anna.r22s7@example.com" with no password
- **WHEN** the admin corrects the email to "  ANNA.R22S7@example.com  " and the worker runs due jobs
- **THEN** the response is 200 with `mailedTo` "ANNA.R22S7@example.com", the stored email is "ANNA.R22S7@example.com" with no surrounding whitespace, and one set-password mail goes to it

#### Scenario: accounts/R22-S8 An email that breaks the rule changes nothing
- **GIVEN** `smtp` mode, a logged-in admin and a teacher with no password and an unused set-password link
- **WHEN** the admin corrects the email to a blank value, to a value of 321 characters and to a value that is not an address, and sends a request with no email
- **THEN** all four responses are 400 with code `VALIDATION_FAILED`, the email is unchanged, the older link still sets the password and no `mail.send` job exists

#### Scenario: accounts/R22-S9 A throttled new address changes nothing
- **GIVEN** `smtp` mode, a logged-in admin, a teacher with no password and an unused set-password link, and a new address that has already used its 5 mails of the hour (mail R3)
- **WHEN** the admin corrects the email to that address
- **THEN** the response is 429 with code `RATE_LIMITED` and a `Retry-After` header, the email is unchanged, the older link still sets the password, no new link is stored and no mail is sent

#### Scenario: accounts/R22-S10 An address the mail queue cannot take changes nothing
- **GIVEN** `smtp` mode, a logged-in admin and a teacher with no password and an unused set-password link
- **WHEN** the admin corrects the email to `"c,d"@example.com`
- **THEN** the response is 422 with code `EMAIL_NOT_DELIVERABLE`, the email is unchanged, the older link still sets the password, no new link is stored and no `mail.send` job exists

#### Scenario: accounts/R22-S11 Ids that are not teachers are not found
- **GIVEN** `smtp` mode, a logged-in admin, a student and a second admin with an unused link each, and an id with no account
- **WHEN** the admin corrects the email of the student, of the second admin, of the unknown id and of the id "not-a-uuid"
- **THEN** all four responses are 404 with code `NOT_FOUND`, the two accounts keep their email and their unused link, and no `mail.send` job exists

#### Scenario: accounts/R22-S12 Only an admin with a session and a CSRF token may correct a teacher's email
- **GIVEN** `smtp` mode, a teacher with no password and an unused set-password link, a logged-in teacher, a logged-in student, an admin with no CSRF token and a client with a CSRF token and no session
- **WHEN** each of them calls `POST /api/admin/teachers/{id}/email` for that teacher
- **THEN** the teacher's and the student's responses are 403, the admin without the token gets 403 with code `CSRF_INVALID`, the client without a session gets 401, the email is unchanged, the older link still sets the password and no mail is sent

#### Scenario: accounts/R22-S13 A deactivated teacher with a password gets the deactivated error, a taken address on a teacher with a password gets the locked error
- **GIVEN** `smtp` mode, a logged-in admin, a deactivated teacher with a password and an unused reset link, and a teacher with a password and an unused reset link, and another account with its own address
- **WHEN** the admin corrects the email of the deactivated teacher to a new address, and of the other teacher to the address of the other account
- **THEN** the first response is 409 with code `TARGET_ACCOUNT_DEACTIVATED` and the second is 409 with code `EMAIL_LOCKED`, both emails are unchanged, both older links are still unused, no new link is stored and no `mail.send` job exists

#### Scenario: accounts/R22-S14 Response mode answers 404 for ids that are not teachers
- **GIVEN** `response` mode, a logged-in admin, a student and a second admin with an unused set-password link each, and an id with no account
- **WHEN** the admin corrects the email of the student, of the second admin and of the unknown id
- **THEN** all three responses are 404 with code `NOT_FOUND`, the two accounts keep their email and their unused link, no new link is stored and no body contains `setPasswordLink`

#### Scenario: accounts/R22-S15 A mail to the old address that waits for a retry is never sent
- **GIVEN** `smtp` mode, a logged-in admin, a teacher created by the admin as "old.r22s15@example.com" (no password) whose set-password mail failed once with a temporary error when the worker ran, so it is queued with a later retry time, a second pending set-password mail queued after that worker run, to the old address in another case ("OLD.R22S15@example.com"), that has not run, and a pending set-password mail of another account to its own address
- **WHEN** the admin corrects the email to "new.r22s15@example.com", the clock is moved past the retry delay and the worker runs due jobs
- **THEN** no mail goes to the old address in any case, exactly one set-password mail goes to the new address, the mail of the other account is still sent to its address, and no `mail.send` job for the old address is left

#### Scenario: accounts/R22-S16 A throttled correction keeps the pending mail to the old address
- **GIVEN** `smtp` mode, a logged-in admin, a teacher with no password and a pending set-password mail to its address, and a new address that has already used its 5 mails of the hour (mail R3)
- **WHEN** the admin corrects the email to that address, and then the worker runs due jobs
- **THEN** the response is 429 with code `RATE_LIMITED`, the email is unchanged, and the pending mail to the old address is still queued and is sent to it when the worker runs

### Requirement: R23 A teacher corrects an assigned student's email while it has no password
`POST /api/teacher/students/{id}/email` with `{email}` SHALL do for a student assigned to the caller what R22 does for a teacher, mailing in the student's language (student-enrolment R13). In `smtp` mode it spends one slot of the teacher budget (student-enrolment R16) after the 404, deactivated and locked checks and before the `EMAIL_TAKEN` check; over it: 429 `RATE_LIMITED`, nothing changes. A student not assigned to the caller MUST return 404 (student-enrolment R2). Teacher only.

#### Scenario: accounts/R23-S1 A corrected address gets a set-password link and the old one nothing
- **GIVEN** `smtp` mode, a logged-in teacher A and a student "old.r23s1@example.com" with the native language "en" and no password, assigned to teacher A, with an unused set-password link issued by teacher A and an older unused one issued by an admin
- **WHEN** teacher A corrects the email to "new.r23s1@example.com", the worker runs due jobs, both older links are used, and then the new mailed link is used to set the password "new-password-1"
- **THEN** the correction is 200 with exactly the property `mailedTo` ("new.r23s1@example.com"), one set-password mail in English goes to the new address with a link that starts with `APP_BASE_URL` followed by `/set-password#token=`, no mail goes to the old address, both older links get 410 with code `LINK_INVALID`, the student logs in with the new email and "new-password-1" and not with the old email, and no log line written by the call contains either address

#### Scenario: accounts/R23-S2 A Russian-speaking student gets the Russian text
- **GIVEN** `smtp` mode, a logged-in teacher and an assigned student with the native language "ru" and no password
- **WHEN** the teacher corrects the email and the worker runs due jobs
- **THEN** the response is 200 with `mailedTo` and the mail's subject and body are in Russian and carry a set-password link

#### Scenario: accounts/R23-S3 Response mode returns the link and mails nothing
- **GIVEN** `response` mode, a logged-in teacher and an assigned student with no password and an unused set-password link
- **WHEN** the teacher corrects the email, the worker runs due jobs, the older link is used, and then the returned link is used to set the password "new-password-1"
- **THEN** the correction is 200 with exactly the property `setPasswordLink` and no `mailedTo`, the older link gets 410 with code `LINK_INVALID`, the student logs in with the new email and "new-password-1", and no mail is sent and no `mail.send` job exists

#### Scenario: accounts/R23-S4 A student with a password keeps the address
- **GIVEN** `smtp` mode, a logged-in teacher and an assigned student with a password and an unused reset link
- **WHEN** the teacher corrects the email
- **THEN** the response is 409 with code `EMAIL_LOCKED`, the email is unchanged, the older link still sets the password, no new link is stored and no `mail.send` job exists

#### Scenario: accounts/R23-S5 A deactivated student keeps the address
- **GIVEN** `smtp` mode, a logged-in teacher and an assigned student with no password and an unused set-password link, created by fixture as deactivated
- **WHEN** the teacher corrects the email
- **THEN** the response is 409 with code `TARGET_ACCOUNT_DEACTIVATED`, the email is unchanged, the older link is still unused, no new link is stored and no `mail.send` job exists

#### Scenario: accounts/R23-S6 An address of another account is refused in any case
- **GIVEN** `smtp` mode, a logged-in teacher, an assigned student with no password and an unused set-password link, and another student, a teacher and an admin with their own addresses
- **WHEN** the teacher corrects the email to each of the three addresses, once as stored and once in upper case
- **THEN** all six responses are 409 with exactly the `errors` `[{field: "email", code: "EMAIL_TAKEN"}]`, the email is unchanged, the older link still sets the password, no new link is stored and no `mail.send` job exists

#### Scenario: accounts/R23-S7 Whitespace is trimmed and the same address in another case is accepted
- **GIVEN** `smtp` mode, a logged-in teacher and an assigned student "mia.r23s7@example.com" with no password
- **WHEN** the teacher corrects the email to "  MIA.R23S7@example.com  " and the worker runs due jobs
- **THEN** the response is 200 with `mailedTo` "MIA.R23S7@example.com", the stored email is "MIA.R23S7@example.com" with no surrounding whitespace, and one set-password mail goes to it

#### Scenario: accounts/R23-S8 An email that breaks the rule changes nothing
- **GIVEN** `smtp` mode, a logged-in teacher and an assigned student with no password and an unused set-password link
- **WHEN** the teacher corrects the email to a blank value, to a value of 321 characters and to a value that is not an address, and sends a request with no email
- **THEN** all four responses are 400 with code `VALIDATION_FAILED`, the email is unchanged, the older link still sets the password and no `mail.send` job exists

#### Scenario: accounts/R23-S9 A throttled new address changes nothing
- **GIVEN** `smtp` mode, a logged-in teacher, an assigned student with no password and an unused set-password link, and a new address that has already used its 5 mails of the hour (mail R3)
- **WHEN** the teacher corrects the email to that address
- **THEN** the response is 429 with code `RATE_LIMITED` and a `Retry-After` header, the email is unchanged, the older link still sets the password, no new link is stored and no mail is sent

#### Scenario: accounts/R23-S10 An address the mail queue cannot take changes nothing
- **GIVEN** `smtp` mode, a logged-in teacher and an assigned student with no password and an unused set-password link
- **WHEN** the teacher corrects the email to `"c,d"@example.com`
- **THEN** the response is 422 with code `EMAIL_NOT_DELIVERABLE`, the email is unchanged, the older link still sets the password, no new link is stored and no `mail.send` job exists

#### Scenario: accounts/R23-S11 Students that are not the caller's are not found
- **GIVEN** `smtp` mode, a logged-in teacher A, a student assigned to teacher B and a student with no teacher, each with no password and an unused set-password link, a student assigned to teacher B with a password and an unused reset link, a teacher B account, and an id with no account
- **WHEN** teacher A corrects the email of each of the three students, of teacher B, of the unknown id and of the id "not-a-uuid"
- **THEN** all six responses are 404 with code `NOT_FOUND`, the accounts keep their email and their unused link, and no `mail.send` job exists

#### Scenario: accounts/R23-S12 Only a teacher with a session and a CSRF token may correct a student's email
- **GIVEN** `smtp` mode, a student assigned to teacher A with no password and an unused set-password link, a logged-in admin, a logged-in student, teacher A with no CSRF token and a client with a CSRF token and no session
- **WHEN** each of them calls `POST /api/teacher/students/{id}/email` for that student
- **THEN** the admin's and the student's responses are 403, teacher A without the token gets 403 with code `CSRF_INVALID`, the client without a session gets 401, the email is unchanged, the older link still sets the password and no mail is sent

#### Scenario: accounts/R23-S13 Over the teacher budget nothing changes
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour, a teacher who has used it, and an assigned student with no password and an unused set-password link
- **WHEN** the teacher corrects the email to a new address and the worker runs due jobs
- **THEN** the response is 429 with code `RATE_LIMITED` and a `Retry-After` between 1 and the window in seconds, the email is unchanged, the older link still sets the password, no new link is stored and no mail is queued or sent

#### Scenario: accounts/R23-S14 Refused corrections spend no slot
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour with one slot left, a student assigned to another teacher, an assigned student with a password, and an assigned student with no password
- **WHEN** the teacher corrects the email of the other teacher's student, of the student with a password, and then of the student with no password
- **THEN** the responses are 404 with code `NOT_FOUND`, 409 with code `EMAIL_LOCKED` and 200 with `mailedTo`

#### Scenario: accounts/R23-S15 A deactivated student with a password gets the deactivated error, a taken address on a student with a password gets the locked error
- **GIVEN** `smtp` mode, a logged-in teacher, a deactivated assigned student with a password and an unused reset link, and an assigned student with a password and an unused reset link, and another account with its own address
- **WHEN** the teacher corrects the email of the deactivated assigned student to a new address, and of the other student to the address of the other account
- **THEN** the first response is 409 with code `TARGET_ACCOUNT_DEACTIVATED` and the second is 409 with code `EMAIL_LOCKED`, both emails are unchanged, both older links are still unused, no new link is stored and no `mail.send` job exists

#### Scenario: accounts/R23-S16 Response mode answers 404 for another teacher's student
- **GIVEN** `response` mode, a logged-in teacher A and a student assigned to teacher B with no password and an unused set-password link
- **WHEN** teacher A corrects the email of that student
- **THEN** the response is 404 with code `NOT_FOUND`, the email and the link are unchanged, no new link is stored and the body contains no `setPasswordLink`

#### Scenario: accounts/R23-S17 A taken address spends a slot
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour with one slot left, two assigned students with no password, and another account with its own address
- **WHEN** the teacher corrects the email of the first student to the address of the other account, and then of the second student to a new address
- **THEN** the first response is 409 with code `EMAIL_TAKEN` and the second is 429 with code `RATE_LIMITED`, the first student's email and unused set-password link are unchanged after the 409, the second student's email is unchanged and no mail is queued

#### Scenario: accounts/R23-S18 Over the budget a taken address answers 429
- **GIVEN** `smtp` mode, a teacher budget of 2 per hour, a teacher who has used it, an assigned student with no password and an unused set-password link, and another account with its own address
- **WHEN** the teacher corrects the email of the student to the address of the other account
- **THEN** the response is 429 with code `RATE_LIMITED` and a `Retry-After` between 1 and the window in seconds, not 409, the email and the link are unchanged, no new link is stored and no mail is queued or sent

#### Scenario: accounts/R23-S19 A mail to the old address that waits for a retry is never sent
- **GIVEN** `smtp` mode, a logged-in teacher A, a student registered by teacher A as "old.r23s19@example.com" (no password) whose set-password mail failed once with a temporary error when the worker ran, so it is queued with a later retry time, a second pending set-password mail queued after that worker run, to the old address in another case ("OLD.R23S19@example.com"), that has not run, and a pending set-password mail of another account to its own address
- **WHEN** teacher A corrects the email to "new.r23s19@example.com", the clock is moved past the retry delay and the worker runs due jobs
- **THEN** no mail goes to the old address in any case, exactly one set-password mail goes to the new address, the mail of the other account is still sent to its address, and no `mail.send` job for the old address is left

#### Scenario: accounts/R23-S20 A case-only correction sends only the new link
- **GIVEN** `smtp` mode, a logged-in teacher A and an assigned student "case.r23s20@example.com" with no password and a pending set-password mail to that address
- **WHEN** teacher A corrects the email to "Case.R23S20@example.com" and the worker runs due jobs
- **THEN** exactly one mail goes to the address, with the new link, and the older link gets 410 with code `LINK_INVALID`
