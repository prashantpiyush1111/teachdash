# Spec Delta

## MODIFIED Requirements

### Requirement: R1 Login page

The web client SHALL show a login page at `/login` with email and password fields. On
success it SHALL open the user's cabinet. On failure it SHALL show the translated
message for the problem code, or the generic message, and keep the entered email. The
page SHALL always show a short text telling users without a working password to ask
their teacher or administrator for a link.
A submit with an empty field SHALL mark it and send nothing.

#### Scenario: web-auth/R1-S1 Valid credentials open the cabinet
- **GIVEN** an active teacher with password "teacher-pass-1"
- **WHEN** the teacher logs in on `/login` with that email and password
- **THEN** the teacher's cabinet `/teacher` is shown

#### Scenario: web-auth/R1-S2 Wrong credentials show the translated message
- **GIVEN** the backend answers the login with code `INVALID_CREDENTIALS`
- **WHEN** the user submits the login form
- **THEN** the translated message for `INVALID_CREDENTIALS` is shown
- **AND** the email field keeps its value and the password field is empty

#### Scenario: web-auth/R1-S3 Deactivated account shows its own message
- **GIVEN** the backend answers the login with code `ACCOUNT_DEACTIVATED`
- **WHEN** the user submits the login form
- **THEN** the translated message for `ACCOUNT_DEACTIVATED` is shown

#### Scenario: web-auth/R1-S4 Form is not sent twice
- **GIVEN** a login request is in progress
- **WHEN** the user presses the same submit button again (found, while the request runs, by its busy label, `login.submitting`, web-client R29)
- **THEN** no second login request is sent
- **AND** that button is disabled and has `aria-busy="true"`

#### Scenario: web-auth/R1-S5 Page explains how to get a link
- **WHEN** the login page is rendered, before any login attempt
- **THEN** it shows the translated text telling the user to ask their teacher or administrator for a link

#### Scenario: web-auth/R1-S6 Network error or rejected CSRF check
- **GIVEN** the login request fails with a network error, or the backend answers with code `CSRF_INVALID`
- **WHEN** the user submits the login form
- **THEN** the generic message or the translated message for `CSRF_INVALID` is shown
- **AND** the form can be submitted again

#### Scenario: web-auth/R1-S7 An empty submit marks each empty field
- **GIVEN** `/login` in `en` and in `ru`, with both fields empty; in a second run only the password filled; in a third run only the email filled; in a fourth run both empty after a failed login whose banner is shown
- **WHEN** the user submits the form
- **THEN** each empty field is `aria-invalid="true"` and shows "Fill this in." (Russian «Заполните это поле.») under it as its description, the browser's own validation message is not shown, the required fields keep `required` and no login request is sent in these four runs
- **AND** in those four runs focus is on the topmost marked field, no summary or banner is added (the banner of the fourth run is gone) and the submit button stays enabled
- **AND** typing in a marked field removes that field's message only
- **AND** in a fifth run, with the email filled and a password of spaces only, the password counts as filled: no field is marked and one login request is sent with that password

#### Scenario: web-auth/R1-S8 A malformed email is sent as a failed login
- **GIVEN** the email "anna" (no "@") and a password are entered, and the backend answers the login with `INVALID_CREDENTIALS`
- **WHEN** the user submits the form
- **THEN** one login request is sent with the email "anna" and no field is marked by the client
- **AND** the translated message for `INVALID_CREDENTIALS` is shown, the email field keeps its value and the password field is empty

#### Scenario: web-auth/R1-S9 Too many login attempts
- **GIVEN** the backend answers the login with status 429, code `RATE_LIMITED` and a `Retry-After` header of 120 seconds, with the UI in `en` and in `ru`
- **WHEN** the user submits the login form
- **THEN** the banner reads "Too many requests. Try again in a few minutes." (Russian «Слишком много запросов. Попробуйте через несколько минут.») with no wait time from the header
- **AND** the email field keeps its value, the password field is empty and the form can be submitted again

### Requirement: R5 Set-password page

The web client SHALL show a set-password page at `/set-password` that reads the `token`
parameter of the URL fragment and removes the fragment from the address bar. With a
token, the form SHALL wait for the current-user check (R2); a failed check offers a
retry instead. It SHALL ask for the password twice and check that both are filled and match, have at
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

#### Scenario: web-auth/R5-S13 An empty submit marks both fields
- **GIVEN** `/set-password#token=abc` with the form shown and both fields empty, in `en` and in `ru`
- **WHEN** the form is submitted
- **THEN** each field is `aria-invalid="true"` and shows "Fill this in." (Russian «Заполните это поле.») under it as its description, the browser's own validation message is not shown and no request is sent
- **AND** focus is on the "New password" field, no length or mismatch hint and no banner is shown, and the submit button stays enabled
- **AND** typing in a marked field removes that field's message

#### Scenario: web-auth/R5-S14 The empty check comes before the password rules
- **GIVEN** the form is shown, and in separate runs: a valid new password with an empty repeat field; the new password "abc" with an empty repeat field; an empty new password with a filled repeat field
- **WHEN** the form is submitted
- **THEN** no request is sent and focus is on the first field from the top that has a message
- **AND** in the first run only the repeat field is marked, with the required message and not the mismatch hint
- **AND** in the second run the new password field shows the "at least 8 characters" hint and has focus, and the repeat field shows the required message
- **AND** in the third run the new password field shows the required message and has focus, and the repeat field keeps its mismatch hint (web-client R14); a field never shows the required message together with a hint

### Requirement: R7 Join page for a visitor

`/join`, open to all in the public frame (web-client R43), SHALL keep the URL token in the address bar, await the session check and ask for the link's teacher (student-enrolment R9). A visitor SHALL see the constant heading "Join your teacher", the teacher's name and a form with a required native language, none preselected, a hint and options sorted by shown name. Empty fields SHALL be marked and block sending. A join SHALL open `/student` with a one-time "You joined {teacher}." status.

#### Scenario: web-auth/R7-S1 A visitor joins and lands in the student cabinet
- **GIVEN** `/join#token=abc` is opened by a visitor, the preview answers 200 with the teacher name "Мария", and the join answers 201
- **WHEN** the visitor enters a name, an email, a time zone, the language "English" and the password "student-pass-1" twice, and submits
- **THEN** the join request carries the token "abc", the entered values (the email as typed) and the chosen language, and `/student` is shown for the new student
- **AND** a neutral status "You joined Мария." (Russian «Вы присоединились к учителю: Мария.») is shown under the cabinet title, and it is gone after the page is reloaded
- **AND** exactly one preview request and one join request were sent, and the signed-in student view of R8-S1 (the "You are signed in as" line and the "Join" button) was never shown between the answer and `/student`

#### Scenario: web-auth/R7-S2 The token stays in the address bar
- **WHEN** `/join#token=abc` is opened, with the page rendered in React strict mode, and then reloaded
- **THEN** the address bar still shows `/join#token=abc`, and before and after the reload the preview request carries the token "abc"

#### Scenario: web-auth/R7-S3 A link without a token
- **WHEN** `/join` is opened without a token in the fragment, or with an empty one, by a visitor, and in a second run by a signed-in teacher
- **THEN** for the visitor the title and a translated message that the link is incomplete are shown, with a "Sign in" link, no form is shown and no request is sent
- **AND** for the signed-in teacher the title and the same message are shown with a "Go to your cabinet" link to `/teacher` and no "Sign in" link, the staff message of R8-S6 is not shown, and no request is sent (the token check comes before the role check, for every role)

#### Scenario: web-auth/R7-S4 The check waits for the session check
- **GIVEN** the first `/api/me` request is held
- **WHEN** `/join#token=abc` is opened
- **THEN** the title and "Loading…" are shown and no preview request is sent until the session check ends
- **AND** after it ends with no session, exactly one preview request is sent and the form follows

#### Scenario: web-auth/R7-S5 The form and its native-language hint
- **GIVEN** `/join#token=abc` with the preview answering 200, for a visitor, in `en` and in `ru`
- **WHEN** the form is shown
- **THEN** the title is "Join your teacher" (Russian «Присоединение к учителю») and a muted line names the teacher
- **AND** the fields are, in order, name, email, time zone (the browser's zone preselected), native language (the option "Choose a language" selected, none preselected), password and repeat, each with its label above it
- **AND** under the language select a hint reads "If your language is not listed, choose the one you understand best, usually English." (Russian text `join.languageHint`), the password fields carry the `new-password` autocomplete token, and the submit button is full width and reads "Create account and join"

#### Scenario: web-auth/R7-S6 No language chosen sends nothing
- **GIVEN** the form is filled except the native language
- **WHEN** the visitor submits
- **THEN** the translated `languages.required` message is shown under the language select, no request is sent, and focus goes to the language select

#### Scenario: web-auth/R7-S7 Password checks are those of set-password
- **GIVEN** the form is shown
- **WHEN** the visitor types "abc" in the password field and "abd" in the repeat, then submits, and in separate runs enters 40 Cyrillic letters
- **THEN** the hints and the submit refusal are those of web-client R14-S1, R14-S2, R14-S6 and R14-S7, the button stays enabled and no request is sent

#### Scenario: web-auth/R7-S8 A field the backend rejects is marked
- **GIVEN** the join answers 400 `VALIDATION_FAILED` with field errors for the email and the name
- **WHEN** the visitor submits
- **THEN** each message is shown under its field, focus goes to the topmost field with a message (web-client R17-S3), the entered values are kept and no summary is added

#### Scenario: web-auth/R7-S9 An email that has an account
- **GIVEN** the join answers 409 `EMAIL_TAKEN`
- **WHEN** the visitor submits
- **THEN** a danger banner (`role="alert"`) above the submit says that an account with this email exists, to sign in with it and then open this link again, or to use another email, and holds a "Sign in" link to `/login`
- **AND** the entered values are kept and focus goes to the email field

#### Scenario: web-auth/R7-S10 An invalid, used or replaced link
- **GIVEN** the preview answers 410 `LINK_INVALID`, and in a second run the preview answers 200 and the join answers 410
- **WHEN** the page shows the result
- **THEN** in both runs the title stays, a danger banner shows the translated message of `LINK_INVALID` (ask the teacher for a new link), a "Sign in" link follows it and no form is shown
- **AND** in the second run the form that was shown is replaced by the banner
- **AND** in the second run focus is on the page title, because the pressed submit is gone

#### Scenario: web-auth/R7-S11 A failed check can be retried
- **GIVEN** the preview fails with a network error, in a second run with 429 `RATE_LIMITED`, and in a third with 500
- **WHEN** the page shows the result
- **THEN** each run shows a danger alert with the translated message of the error (for 429 the new `errors.RATE_LIMITED` text, "Too many requests. Try again in a few minutes.") and a secondary "Try again", and no form
- **AND** pressing "Try again" asks again and, when the answer is 200, the form is shown
- **AND** after "Try again" focus is on the page title, both when the answer is a new failure and when the form is shown

#### Scenario: web-auth/R7-S12 A failed join keeps the entered values
- **GIVEN** the form is filled and the join request itself fails: it answers 429 `RATE_LIMITED`, in a second run 500 (a failure of the session load after a successful join is R7-S16)
- **WHEN** the visitor submits
- **THEN** a danger banner (`role="alert"`) above the submit shows the translated message, every entered value is kept, the form is enabled again and a second submit sends a new request

#### Scenario: web-auth/R7-S13 While the join runs
- **GIVEN** the join request is held
- **WHEN** the visitor submits
- **THEN** the submit button shows its busy label ("Creating account…", Russian «Создание учётной записи…»), is disabled, has `aria-busy="true"` and keeps its minimum width, and one request is sent even when the form is submitted twice

#### Scenario: web-auth/R7-S14 A visitor with an account is pointed to Sign in
- **GIVEN** the form is shown
- **WHEN** the page is read
- **THEN** a muted line under the form reads "Already have an account? Sign in", with "Sign in" a link to `/login`

#### Scenario: web-auth/R7-S15 The session check fails
- **GIVEN** the first `/api/me` request fails with a network error, and in a second run with a 500
- **WHEN** `/join#token=abc` is opened
- **THEN** the band, the title and the startup error with a "Try again" button (web-auth R2-S7) are shown, no form, no teacher name and no preview request
- **AND** after the backend recovers, pressing "Try again" shows the form for a visitor (one preview request)
- **AND** when "Try again" shows the form, focus is on the page title

#### Scenario: web-auth/R7-S16 A join that worked but the session load fails
- **GIVEN** the form is filled, the join answers 201 and the following `/api/me` fails
- **WHEN** the visitor submits
- **THEN** the title and the startup error with "Try again" are shown, the join form is never shown again and no second join request is sent
- **AND** after the backend recovers, pressing "Try again" loads the new student and opens `/student` with the status "You joined Мария."

#### Scenario: web-auth/R7-S17 The language list fails or is slow
- **GIVEN** the form is shown and `/api/languages` is held, and in a second run it fails
- **WHEN** the form is read
- **THEN** while the list is held the language select shows only its first option and the other fields work
- **AND** when it fails the form shows the select's own error "The list of languages could not be loaded." with a secondary "Try again" (`languages.loadFailed`), submitting sends no request and shows `languages.required` under the select, and pressing "Try again" loads the list again and the select offers the languages

#### Scenario: web-auth/R7-S18 An empty join submit marks each empty field
- **GIVEN** `/join#token=abc` for a visitor, in `en` and in `ru`, with nothing entered or chosen (the time zone stays preselected)
- **WHEN** the visitor submits
- **THEN** the name, email, password and repeat fields are `aria-invalid="true"` with "Fill this in." (Russian «Заполните это поле.») and the language select shows "Choose a native language." (Russian «Выберите родной язык.»), each as the field's description, the language hint staying in the select's description
- **AND** focus is on the name field, no request is sent, the browser's own validation message is not shown, no banner is added and the submit button stays enabled
- **AND** after a join answered with status 429, whose banner is shown, a submit with an emptied field removes the banner and sends nothing
- **AND** editing a marked field removes its message, the repeat field included
- **AND** with a name of spaces only, a password and repeat of eight spaces each and the rest valid, only the name is marked: a name of spaces counts as empty, a password of spaces as filled
- **AND** with only the repeat field empty and the rest valid, only that field is marked and focused, with no mismatch hint
- **AND** with the password "abc" and an empty repeat field, the password field shows the length hint and the repeat field the required message

#### Scenario: web-auth/R7-S19 A malformed email is checked by the backend
- **GIVEN** the form is filled with the email "anna" (no "@"), and the join answers 400 `VALIDATION_FAILED` with `errors` `[{field: "email", code: "INVALID_FORMAT"}]`
- **WHEN** the visitor submits
- **THEN** one join request is sent with the email "anna"
- **AND** "This value is not valid. Check it." (Russian «Значение недопустимо. Проверьте его.») is shown under the email field, which takes focus, and the entered values are kept

#### Scenario: web-auth/R7-S20 Native language options follow the shown names
- **GIVEN** `/join#token=abc` for a visitor, and `/api/languages` lists "de", "en", "es", "fr" and "ru" in this order
- **WHEN** the form is read in `en`
- **THEN** after "Choose a language" the options are "English", "French", "German", "Russian", "Spanish", in this order
- **AND** after the visitor chooses "German" and switches the UI language to `ru`, the options are «Английский», «Испанский», «Немецкий», «Русский», «Французский», in this order, and «Немецкий» is still selected
