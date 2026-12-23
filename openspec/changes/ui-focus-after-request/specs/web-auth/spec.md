# Spec Delta

## MODIFIED Requirements

### Requirement: R2 Routing by login state and role

On start the web client SHALL load the current user.
A failure other than 401, or no answer in 10 seconds, SHALL show a retryable error, not
anonymity; except on `/set-password` and `/join`, a retry keeps it until the answer. From
`/` and cabinet paths an anonymous user SHALL go to `/login`; from `/`, `/login` and
another role's cabinet a logged-in one to their own. After a 403 `FORBIDDEN` it SHALL
recheck the user: another role is routed likewise, else one message shows.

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
- **AND** while that retry is pending on `/teacher`, `/`, `/login` or another guarded page, the error and the secondary "Try again" button stay with no loading text, and the button is marked `aria-disabled="true"` (not natively disabled), keeps focus and ignores presses; `/set-password` and `/join` behave as R5-S12 and R7-S15 say
- **AND** a retry that fails too keeps the error and the button, with focus still on "Try again"
- **AND** after a successful retry focus is on the h1 of the page that opens, also when `/` or `/login` redirects to it, unless the person moved focus to another control meanwhile
- **AND** a successful retry answered 401, pressed on `/login`, `/` or a cabinet path, opens the login page with focus on its h1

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
