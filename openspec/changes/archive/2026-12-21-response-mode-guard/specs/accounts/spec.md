## MODIFIED Requirements

### Requirement: R17 Delivery mode and the start-up guard
`teachdash.mail.delivery` SHALL be `smtp` (the default) or `response`. In `response` mode nothing is mailed and the endpoints that issue a set-password link (R16, R22, R23 and student-enrolment R1 and R12) return it, as does any other that uses the same mode check. The application MUST refuse to start with `response` unless the `APP_BASE_URL` scheme is `http` and its host, parsed as a URI, is `localhost`, `127.0.0.1` or `[::1]` (case-insensitive), and with a blank or unknown mode value. Scenarios of other requirements without a mode run in `response` mode.


#### Scenario: accounts/R17-S1 Response mode returns the links and mails nothing
- **GIVEN** `response` mode, a logged-in admin, and a logged-in teacher A with a student assigned to them
- **WHEN** the admin creates a teacher (`POST /api/admin/teachers`), reactivates a deactivated teacher with no password (`POST /api/admin/teachers/{id}/reactivate`) and requests a reset link (`POST /api/admin/users/{id}/reset-link`), teacher A registers a student with a new email (`POST /api/teacher/students`) and requests a reset link for the assigned student (`POST /api/teacher/students/{id}/reset-link`; student-enrolment R1, R12), and the worker runs due jobs
- **THEN** the admin's responses are 201 with `id` and `setPasswordLink`, 200 with `setPasswordLink` and 201 with `link`, teacher A's responses are 201 with `id` and `setPasswordLink` and 201 with `link`, none has `mailedTo`, and no mail is sent and no `mail.send` job exists

#### Scenario: accounts/R17-S2 The default mode is smtp
- **GIVEN** a configuration with no `teachdash.mail.delivery` value
- **WHEN** the delivery properties are bound
- **THEN** the mode is `smtp`

#### Scenario: accounts/R17-S3 Response mode with an https base URL stops start-up
- **GIVEN** `teachdash.mail.delivery=response`
- **WHEN** the application starts with `APP_BASE_URL` "https://teachdash.example", " HTTPS://teachdash.example", "https://localhost" and "HTTPS://127.0.0.1" in turn
- **THEN** all four starts fail with a message that names `teachdash.mail.delivery` and `APP_BASE_URL`

#### Scenario: accounts/R17-S4 Allowed combinations start
- **GIVEN** no other problem in the configuration
- **WHEN** the application starts with `response` and "http://localhost:5173", and with `smtp` and "https://teachdash.example"
- **THEN** both starts succeed

#### Scenario: accounts/R17-S5 An unknown or blank mode stops start-up
- **GIVEN** `teachdash.mail.delivery` set in turn to "mail" and to a blank value
- **WHEN** the application starts with each
- **THEN** the start fails

#### Scenario: accounts/R17-S6 The teacher's student endpoints return the link in every mode
- **GIVEN** `smtp` mode and a logged-in teacher
- **WHEN** the teacher registers a student with a new email and requests a reset link for that student (student-enrolment R1, R12), and the worker runs due jobs
- **THEN** the responses are 201 with exactly `id` and `mailedTo` and 202 with exactly `mailedTo`, neither has a link, and one set-password mail and one reset-password mail are sent to the student's address

#### Scenario: accounts/R17-S7 Response mode with a host that is not loopback stops start-up
- **GIVEN** `teachdash.mail.delivery=response`
- **WHEN** the application starts with `APP_BASE_URL` "http://school.example" and, in turn, "http://192.168.1.10:8081"
- **THEN** both starts fail with a message that names `teachdash.mail.delivery` and `APP_BASE_URL`

#### Scenario: accounts/R17-S8 A host that only looks like loopback stops start-up
- **GIVEN** `teachdash.mail.delivery=response`
- **WHEN** the application starts with `APP_BASE_URL` "http://localhost.evil.example" and, in turn, "http://localhost@evil.example"
- **THEN** both starts fail with a message that names `teachdash.mail.delivery` and `APP_BASE_URL`

#### Scenario: accounts/R17-S9 Loopback hosts start in response mode
- **GIVEN** `teachdash.mail.delivery=response` and no other problem in the configuration
- **WHEN** the application starts with `APP_BASE_URL` "http://127.0.0.1:5173", "http://[::1]:8081" and "HTTP://LOCALHOST:8081" in turn
- **THEN** all three starts succeed

#### Scenario: accounts/R17-S10 A base URL with no host or that cannot be parsed stops start-up
- **GIVEN** `teachdash.mail.delivery=response`
- **WHEN** the application starts with `APP_BASE_URL` "localhost:8081" (no scheme), a blank value, "http://school example" (cannot be parsed) and "http:///x" (no host) in turn
- **THEN** all four starts fail with a message that names `teachdash.mail.delivery` and `APP_BASE_URL`

#### Scenario: accounts/R17-S12 A scheme other than http stops start-up
- **GIVEN** `teachdash.mail.delivery=response`
- **WHEN** the application starts with `APP_BASE_URL` "ftp://localhost" and, in turn, "//localhost"
- **THEN** both starts fail with a message that names `teachdash.mail.delivery` and `APP_BASE_URL`

#### Scenario: accounts/R17-S11 Smtp mode starts on any base URL
- **GIVEN** `smtp` mode and no other problem in the configuration
- **WHEN** the application starts with `APP_BASE_URL` "http://school.example" and, in turn, "https://teachdash.example"
- **THEN** both starts succeed

### Requirement: R18 A forgotten password is reset by a mailed link
`POST /api/password-resets` SHALL need no session (CSRF applies) and answer 202 for every well-formed address. In `smtp` mode an active account gets a mailed reset link (R7) using no mail R3 slot (R19 limits it); others get nothing. In `smtp` mode (R17) the body is empty, sent before the lookup. In `response` mode the body is empty too and, after the R19 limits, the endpoint does no lookup, stores no link and sends nothing, on any base URL response mode starts with (R17); it never returns a link or token. Bad input: 400 (R11).

#### Scenario: accounts/R18-S1 Known, unknown and deactivated addresses get the same answer
- **GIVEN** `smtp` mode, an active teacher with a password, a deactivated teacher with a password, and an address with no account
- **WHEN** a visitor with a CSRF token requests a password reset for each of the three addresses
- **THEN** all three responses are 202 with the same headers (apart from `Date`) and an empty body

#### Scenario: accounts/R18-S2 The mail carries an English reset link
- **GIVEN** `smtp` mode and an active teacher "anna.r18s2@example.com" with a password and the native language "en"
- **WHEN** a visitor requests a password reset for that address and the worker runs due jobs
- **THEN** the response is 202 with an empty body, one `reset-password` mail goes to that address with an English text and a link that starts with `APP_BASE_URL` followed by `/set-password#token=`

#### Scenario: accounts/R18-S3 A Russian-speaking account gets the Russian text
- **GIVEN** `smtp` mode and an active student with a password and the native language "ru"
- **WHEN** a visitor requests a password reset for the student's address and the worker runs due jobs
- **THEN** the mail's subject and body are in Russian and carry a set-password link

#### Scenario: accounts/R18-S4 The mailed link sets a new password
- **GIVEN** `smtp` mode and an active teacher with the password "old-password-1"
- **WHEN** a visitor requests a password reset, the worker runs due jobs, and the mailed link is used with `POST /api/password-links` to set the password "reset-password-1"
- **THEN** the use is 200 and the teacher logs in with "reset-password-1" and not with "old-password-1"

#### Scenario: accounts/R18-S5 A repeat request voids the earlier self-requested link only
- **GIVEN** `smtp` mode, an active teacher with a password and an unused link issued by an admin for that teacher
- **WHEN** a visitor requests a password reset twice with the worker running due jobs after each, the admin-issued link is checked with `POST /api/password-links/check`, then the link of the second mail is used and then the link of the first mail
- **THEN** two mails are sent, the check of the admin-issued link says it is valid, the use of the second link sets a password, and the first link gets 410 with code `LINK_INVALID`

#### Scenario: accounts/R18-S6 An account without a password and the admin account get a link
- **GIVEN** `smtp` mode, an active teacher who never set a password, and the admin account
- **WHEN** a visitor requests a password reset for each address and the worker runs due jobs
- **THEN** both responses are 202 with an empty body, one mail goes to each address, the teacher's link sets a password, the admin's mail is in English, and a second request by the admin voids the admin's earlier unused links

#### Scenario: accounts/R18-S7 A student removed by a teacher still gets a link while the account is active
- **GIVEN** `smtp` mode and an active student with a password whose teacher removed them from the teacher's list
- **WHEN** a visitor requests a password reset for the student's address and the worker runs due jobs
- **THEN** the response is 202 and one reset mail goes to the student's address

#### Scenario: accounts/R18-S8 Deactivated and unknown addresses store and mail nothing
- **GIVEN** `smtp` mode, a deactivated teacher with a password and an address with no account
- **WHEN** a visitor requests a password reset for each and the worker runs due jobs
- **THEN** both responses are 202, no link is stored for the teacher, no `mail.send` job exists for either address, and no mail is sent

#### Scenario: accounts/R18-S9 The address is matched in its normalised form
- **GIVEN** `smtp` mode and an active teacher "anna.r18s9@example.com" with a password
- **WHEN** a visitor requests a password reset for " Anna.R18S9@Example.com " and the worker runs due jobs
- **THEN** the response is 202 and one mail goes to "anna.r18s9@example.com"

#### Scenario: accounts/R18-S10 Response mode on a loopback base URL returns no link
- **GIVEN** `response` mode, `APP_BASE_URL` `http://localhost:5173`, an active teacher with a password, the admin account, a deactivated teacher and an address with no account
- **WHEN** a visitor requests a password reset for each of the four addresses
- **THEN** all four responses are 202 with the same headers (apart from `Date`) and an empty body, no link is stored for any of them, no `mail.send` job exists and no mail is sent

#### Scenario: accounts/R18-S11 The answer does not wait for the account work
- **GIVEN** `smtp` mode, an active teacher, an address with no account, and the background executor of the reset work held by the test so its tasks do not run
- **WHEN** a visitor requests a password reset for the teacher and for the unknown address
- **THEN** both responses are 202 with an empty body while no link is stored and no `mail.send` job exists, and after the executor is released the teacher has one new link and one mail job and the unknown address has nothing

#### Scenario: accounts/R18-S12 Public requests do not use the admin's mail slots
- **GIVEN** `smtp` mode and an active teacher with a password, visitors requested password resets for the teacher's address up to the R19 address limit, and the worker ran due jobs
- **WHEN** the admin requests a reset link for the teacher (R16) five times within the hour, then a sixth time
- **THEN** the five requests are 202 with `mailedTo`, each with one mail job, and the sixth is 429 with code `RATE_LIMITED` (the shared limit still holds for admin mail)

#### Scenario: accounts/R18-S13 An undeliverable address is swallowed
- **GIVEN** `smtp` mode and an active teacher with the email `"c,d"@example.com` and an unused link
- **WHEN** a visitor requests a password reset for that address and the worker runs due jobs
- **THEN** the response is 202 with an empty body, no new link is stored, the older link is unchanged, and no `mail.send` job exists

#### Scenario: accounts/R18-S14 A malformed or blank email gets 400 VALIDATION_FAILED
- **GIVEN** a visitor with a CSRF token
- **WHEN** the visitor requests a password reset with the email "not-an-email" and with a blank email
- **THEN** both responses are 400 with code `VALIDATION_FAILED` and an `errors` list naming `email`, nothing is stored and no mail is sent

#### Scenario: accounts/R18-S17 A missing body gets 400 MALFORMED_REQUEST
- **GIVEN** a visitor with a CSRF token
- **WHEN** the visitor requests a password reset with no body
- **THEN** the response is 400 with code `MALFORMED_REQUEST`, nothing is stored and no mail is sent

#### Scenario: accounts/R18-S15 No session is needed but the CSRF token is
- **GIVEN** `smtp` mode, an active teacher with a password and no session
- **WHEN** a client requests a password reset for the teacher without a CSRF token, and then with one
- **THEN** the first response is 403 with code `CSRF_INVALID` and nothing is stored, and the second is 202

#### Scenario: accounts/R18-S16 The address, link and token stay out of the logs
- **GIVEN** `smtp` mode, an active teacher with a password, an address with no account and a malformed address, and the application log captured
- **WHEN** a visitor requests a password reset for the three addresses and the worker runs due jobs
- **THEN** the captured log output holds none of the three addresses, the mailed link or its token

#### Scenario: accounts/R18-S18 A rejected background task is dropped with the same answer
- **GIVEN** `smtp` mode, an active teacher with a password, and the background executor of the reset work replaced by one that rejects every task
- **WHEN** a visitor requests a password reset for the teacher and the worker runs due jobs
- **THEN** the response is 202 with an empty body and the same headers as for an unknown address, no link is stored, and no `mail.send` job exists

#### Scenario: accounts/R18-S19 Response mode on a base URL that is not loopback returns no link
- **GIVEN** `response` mode, `APP_BASE_URL` `http://127.0.0.1:5173`, an active teacher with a password, the admin account, a deactivated teacher and an address with no account
- **WHEN** a visitor requests a password reset for each of the four addresses
- **THEN** all four responses are 202 with the same headers (apart from `Date`) and an empty body, no link is stored for any of them, no `mail.send` job exists and no mail is sent

#### Scenario: accounts/R18-S21 A self-service reset mails although the shared mail budget is spent
- **GIVEN** `smtp` mode and an active teacher whose address has used its 5 mails of the hour (mail R3) from admin-issued links
- **WHEN** a visitor requests a password reset for the address and the worker runs due jobs
- **THEN** the response is 202 with an empty body, a new link is stored and one `reset-password` mail is sent
