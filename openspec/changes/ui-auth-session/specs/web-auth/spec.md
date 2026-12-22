# Spec Delta

## MODIFIED Requirements

### Requirement: R2 Routing by login state and role

On start the web client SHALL load the current user, showing a loading state meanwhile.
A failure other than 401, or no answer in 10 seconds, SHALL show an error with a retry
button, not anonymity. An anonymous user SHALL be sent to `/login` from `/` and cabinet
paths; a logged-in user from `/`, `/login` and another role's cabinet to their own.
After a 403 `FORBIDDEN` it SHALL check who is logged in: another role is routed by these
rules, else one message shows.

#### Scenario: web-auth/R2-S1 Anonymous user opening a cabinet goes to login
- **GIVEN** the current-user request returns 401
- **WHEN** the user opens `/teacher`
- **THEN** the login page is shown

#### Scenario: web-auth/R2-S2 Root path sends each role to its cabinet
- **GIVEN** the current user is an admin, a teacher or a student
- **WHEN** the user opens `/`
- **THEN** `/admin`, `/teacher` or `/student` is shown, respectively

#### Scenario: web-auth/R2-S3 Root path sends an anonymous user to login
- **GIVEN** the current-user request returns 401
- **WHEN** the user opens `/`
- **THEN** the login page is shown

#### Scenario: web-auth/R2-S4 Another role's cabinet sends the user to their own
- **GIVEN** the current user is a teacher
- **WHEN** the user opens `/admin`
- **THEN** `/teacher` is shown

#### Scenario: web-auth/R2-S5 Logged-in user opening login goes to the cabinet
- **GIVEN** the current user is a student
- **WHEN** the user opens `/login`
- **THEN** `/student` is shown

#### Scenario: web-auth/R2-S6 Nothing is shown before the user is known
- **GIVEN** the current-user request has not answered yet
- **WHEN** the user opens `/teacher`
- **THEN** a loading state is shown, and neither the cabinet nor the login page

#### Scenario: web-auth/R2-S7 Failure to load the user is not a logout
- **GIVEN** the current-user request fails with a network error or a 500 with code `INTERNAL_ERROR`
- **WHEN** the user opens `/teacher`
- **THEN** a translated error with a "Try again" button is shown, and not the login page
- **AND** after the backend recovers, pressing "Try again" shows `/teacher` for a logged-in teacher

#### Scenario: web-auth/R2-S8 A current-user request that never answers ends in the error
- **GIVEN** the current-user request gets no answer, or answers with headers and a body that never completes
- **WHEN** the user opens `/teacher`, and in separate runs `/`, `/login` and `/join#token=abc`, and 10 seconds pass
- **THEN** the loading state shown until then is replaced by the translated startup error with a "Try again" button (R2-S7), and not by the login page or form
- **AND** an answer that arrives later changes nothing, and after the backend recovers "Try again" loads the user

#### Scenario: web-auth/R2-S9 A 403 after the session became another role's opens that role's cabinet
- **GIVEN** an admin is on `/admin`, the session has meanwhile become a teacher's (another tab used a set-password link), and the check of who is logged in is held
- **WHEN** the admin presses "New invite link" and the answer is 403 `FORBIDDEN`
- **THEN** while the check is held the pressed button stays busy and no error message appears
- **AND** when it answers with the teacher, `/teacher` is shown without any error message or "session ended" notice, and focus is on its h1
- **AND** a 401 that later answers a request sent before the switch changes nothing

#### Scenario: web-auth/R2-S10 A 403 with an unchanged role shows one message
- **GIVEN** a teacher's action is answered with 403 `FORBIDDEN`: a student's reset link, and in separate runs a move of a lesson, part or item
- **WHEN** the check of who is logged in answers with a teacher, and in separate runs fails with a network error, a 500, or gets no answer in 10 seconds
- **THEN** the teacher stays on the page, exactly one alert is shown at the action (the translated `FORBIDDEN` message for the link, the move's error for a move), focus is on the pressed control and the controls work again
- **AND** for the link the list keeps its rows and is not reloaded
- **AND** for a move the list is requested again, as web-content-structure/R7-S5 and R11-S11 and web-content-items/R3-S11 say, and when that succeeds no second alert appears

#### Scenario: web-auth/R2-S11 One check for several refusals, and none for other errors
- **GIVEN** a signed-in teacher whose page sends two requests that are both answered with 403 `FORBIDDEN` while the check of who is logged in is held
- **WHEN** the two answers arrive
- **THEN** exactly one current-user request is sent for both
- **AND** a 403 `CSRF_INVALID`, and a 403 `FORBIDDEN` received by a visitor who is not signed in, send no current-user request and show their message as before

#### Scenario: web-auth/R2-S12 The "Add teacher" dialog after a 403
- **GIVEN** an admin has the "Add teacher" dialog filled in, and the create request is answered with 403 `FORBIDDEN`
- **WHEN** the check answers with a teacher, and in a second run with an admin
- **THEN** in the first run `/teacher` is shown with no dialog and no error, and focus is on its h1
- **AND** in the second run the dialog stays open with the entered values, exactly one alert with the translated message and focus on its submit button

#### Scenario: web-auth/R2-S13 A join page whose signed-in student became staff
- **GIVEN** a signed-in student on `/join#token=abc`, and the session has meanwhile become a teacher's
- **WHEN** the student presses "Join" and the answer is 403 `FORBIDDEN`
- **THEN** the page stays on `/join` and shows the teacher or admin message with the "Go to your cabinet" link (R8-S6), with no error alert and focus on the page title

#### Scenario: web-auth/R2-S14 A role switch drops an unsaved draft
- **GIVEN** a teacher with unsaved changes in a lesson, and the session has meanwhile become a student's
- **WHEN** the teacher saves and the answer is 403 `FORBIDDEN`
- **THEN** `/student` is shown without a "Discard changes?" question, and the draft is gone

### Requirement: R5 Set-password page

The web client SHALL show a set-password page at `/set-password` that reads the `token`
parameter of the URL fragment and removes the fragment from the address bar. With a
token, the form SHALL wait for the current-user check (R2); a failed check offers a
retry instead. It SHALL ask for the password twice and check that both match, have at
least 8 characters and at most 72 bytes before sending. On success it SHALL open the
link account's cabinet, replacing any session.

#### Scenario: web-auth/R5-S1 Valid link sets the password and opens the cabinet
- **GIVEN** an admin created a teacher and got a set-password link
- **WHEN** the link is opened and the password "teacher-pass-1" is entered twice and submitted
- **THEN** `/teacher` is shown
- **AND** the teacher can later log in with "teacher-pass-1"

#### Scenario: web-auth/R5-S2 Token is removed from the address bar
- **WHEN** `/set-password#token=abc` is opened, with the page rendered in React strict mode
- **THEN** the address bar shows `/set-password` without the fragment
- **AND** the form is shown, and submitting it sends the token "abc"

#### Scenario: web-auth/R5-S3 Passwords that differ are not sent
- **WHEN** the two password fields differ and the form is submitted
- **THEN** a translated "passwords do not match" message is shown and no request is sent

#### Scenario: web-auth/R5-S4 A short password is not sent
- **WHEN** a 7-character password is entered twice and submitted
- **THEN** a translated "at least 8 characters" message is shown and no request is sent

#### Scenario: web-auth/R5-S5 A used, expired or replaced link shows a clear message
- **GIVEN** the backend answers with status 410 and code `LINK_INVALID`
- **WHEN** the form is submitted
- **THEN** the translated message for `LINK_INVALID` is shown, saying to ask for a new link

#### Scenario: web-auth/R5-S6 A link without a token
- **WHEN** `/set-password` is opened without a token in the fragment
- **THEN** a translated message says the link is incomplete, and no form is shown

#### Scenario: web-auth/R5-S7 Link for a deactivated account
- **GIVEN** the backend answers with code `ACCOUNT_DEACTIVATED`
- **WHEN** the form is submitted
- **THEN** the translated message for `ACCOUNT_DEACTIVATED` is shown

#### Scenario: web-auth/R5-S8 A password over 72 bytes is not sent
- **WHEN** a password of 40 Cyrillic letters (80 bytes) is entered twice and submitted
- **THEN** a translated "password is too long" message is shown and no request is sent

#### Scenario: web-auth/R5-S9 A link used at the same moment elsewhere
- **GIVEN** the backend answers with status 409 and code `LINK_CONFLICT`
- **WHEN** the form is submitted
- **THEN** the translated message for `LINK_CONFLICT` is shown and the form can be submitted again

#### Scenario: web-auth/R5-S10 A logged-in admin uses a teacher's link
- **GIVEN** an admin is logged in and holds a new teacher's set-password link
- **WHEN** the admin opens the link and sets a valid password
- **THEN** `/teacher` is shown with the teacher's name in the header
- **AND** the admin's session has ended

#### Scenario: web-auth/R5-S11 The form waits for the current-user check
- **GIVEN** the current-user request is held
- **WHEN** `/set-password#token=abc` is opened, and in a second run `/set-password` without a token
- **THEN** in the first run the page title and "Loading…" are shown, with no password field and no submit button, and the address bar has no fragment
- **AND** when the request answers 401, or with a signed-in admin, the form is shown, focus is not moved by the app, and submitting it sends the token "abc"
- **AND** in the second run the incomplete-link message is shown at once

#### Scenario: web-auth/R5-S12 The current-user check fails on the set-password page
- **GIVEN** the current-user request fails with a network error, with a 500, or gets no answer in 10 seconds
- **WHEN** `/set-password#token=abc` is opened
- **THEN** the page title and the startup error with a "Try again" button (R2-S7) are shown, with no form
- **AND** after the backend recovers, pressing "Try again" moves focus to the page title and then shows the form, which still sends the token "abc"

### Requirement: R6 Session ended during use

When any API request made by a logged-in page gets 401, the web client SHALL show the
login page with a translated "your session has ended" message. A late 401, profile or
role-check answer of a replaced session SHALL NOT change who is logged in; nor a Log out
answer after a newer sign-in (no banner). After a new login without a
reload it SHALL return to the sending page if the user's role has it or it is the profile
page (web-profile R4); else, and after a reload, to their own cabinet.

#### Scenario: web-auth/R6-S1 Session end sends the user to login
- **GIVEN** a teacher on `/teacher`
- **WHEN** an API request made through the web client's API client gets 401 (in this change, a test request; the cabinets send none yet)
- **THEN** the login page is shown with the translated "your session has ended" message

#### Scenario: web-auth/R6-S2 After logging in again the user returns to the page
- **GIVEN** the session of a teacher on `/teacher` ended and the login page is shown
- **WHEN** the teacher logs in again
- **THEN** `/teacher` is shown

#### Scenario: web-auth/R6-S3 A page of another role is not restored
- **GIVEN** the session ended on `/teacher` and the login page is shown
- **WHEN** a student logs in on that page
- **THEN** `/student` is shown

#### Scenario: web-auth/R6-S4 After a reload the return is not kept
- **GIVEN** the session ended on `/teacher` and the login page is shown
- **WHEN** the page is reloaded and the teacher logs in
- **THEN** `/teacher` is shown and no "your session has ended" message is left on the login page after the reload

#### Scenario: web-auth/R6-S5 A late 401 of an old session is ignored
- **GIVEN** a request of a signed-in teacher is held, the teacher logs out, and another person signs in
- **WHEN** the held request answers 401, with the new session started by a login, by a set-password link or by a visitor join, one run each, and also when it answers after the logout and before the next login
- **THEN** the new person stays on their page, or the login page stays as the logout left it, with no "your session has ended" message

#### Scenario: web-auth/R6-S6 The remembered page is the one that sent the request
- **GIVEN** a teacher's request sent on `/teacher/students` is held and the teacher moves to `/profile`
- **WHEN** the request answers 401 and the teacher logs in again
- **THEN** `/teacher/students` is shown
- **AND** when only the query string of the sending page changed while the request ran (another `?item` or `?page`), the teacher returns to that page with the latest query string

#### Scenario: web-auth/R6-S7 The check after a 403 finds no session
- **GIVEN** a teacher on `/teacher/students` whose action is answered with 403 `FORBIDDEN`
- **WHEN** the check of who is logged in answers 401
- **THEN** the login page is shown with the "your session has ended" message, and logging in again returns to `/teacher/students`

#### Scenario: web-auth/R6-S8 A late profile answer does not bring back the previous user
- **GIVEN** a teacher's profile save is held, the teacher logs out and another person signs in
- **WHEN** the held save answers 200 with the first teacher
- **THEN** the Profile menu head still shows the new person's name, and their cabinet is not left

#### Scenario: web-auth/R6-S9 A late 401 is ignored after signing in again without a Log out
- **GIVEN** two requests of a signed-in teacher are held
- **WHEN** the first answers 401, a person signs in (by a login, a set-password link or a visitor join, one run each), and only then the second answers 401
- **THEN** the new person stays on their page, with no "your session has ended" message
- **AND** the same holds when, with one request held, a password is set with another account's link while the teacher is still signed in

#### Scenario: web-auth/R6-S10 A late role-check answer does not sign anyone back in
- **GIVEN** a teacher's action is answered with 403 `FORBIDDEN` and the check of who is logged in is held
- **WHEN** the teacher logs out, in a second run another request gets 401, and in a third run another person then signs in, and only then the check answers with a teacher or an admin
- **THEN** the login page stays with nobody signed in, and in the third run the new person stays on their page
- **AND** a 403 `FORBIDDEN` that answers a request of the old session after the new sign-in sends no current-user request

#### Scenario: web-auth/R6-S11 A late Log out answer does not end a newer sign-in
- **GIVEN** a teacher's Log out request is held, another request gets 401, and a person signs in in the same tab (by a login, a set-password link or a visitor join, one run each)
- **WHEN** the held Log out request answers 204, and in separate runs 401, 500 or with a network error
- **THEN** the new person stays signed in on their page: no login page, no "Could not log out" banner and no "your session has ended" message

#### Scenario: web-auth/R6-S12 Log out still ends the session after a role switch
- **GIVEN** a teacher's action is answered with 403 `FORBIDDEN`, the check of who is logged in is held, and the teacher chooses "Log out", whose request is held too
- **WHEN** the check answers with an admin, and then the Log out request answers 204
- **THEN** `/admin` is shown after the check, and the login page without a "your session has ended" message after the Log out answer
