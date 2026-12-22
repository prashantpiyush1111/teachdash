# Spec Delta

## MODIFIED Requirements

### Requirement: R14 New-password hints while typing
Forms asking for a new password twice (profile, set-password, join) SHALL show a translated hint while the user types: length under the new password, mismatch under the repeat. A hint SHALL go away once its rule is met; an empty field SHALL show none. The button SHALL stay enabled; a submit with a broken rule sends nothing and focuses the first field with a hint. A standing hint SHALL be announced once, 1 second after the last edit, unless the language changed or a submit moved focus to a hint.

#### Scenario: web-client/R14-S1 Short new password
- **GIVEN** the profile password form, and in a second run the set-password page, with empty fields
- **WHEN** the user types "abc" in the new password field
- **THEN** in both runs the translated "at least 8 characters" hint is shown under that field, without the button being pressed
- **AND** after the user types on to "abcdefgh" the hint is gone

#### Scenario: web-client/R14-S2 New password over 72 bytes
- **GIVEN** the profile password form, and in a second run the set-password page
- **WHEN** the user enters 40 Cyrillic letters (80 bytes) in the new password field
- **THEN** in both runs the translated "password is too long" hint is shown under that field
- **AND** after the user shortens it to 36 Cyrillic letters (72 bytes) the hint is gone

#### Scenario: web-client/R14-S3 Repeat that differs
- **GIVEN** the profile password form, and in a second run the set-password page, with "teacher-pass-2" in the new password field
- **WHEN** the user types "teacher" in the repeat field
- **THEN** in both runs the translated "passwords do not match" hint is shown under the repeat field
- **AND** after the user types on to "teacher-pass-2" the hint is gone

#### Scenario: web-client/R14-S4 New password edited after the repeat matched
- **GIVEN** the profile password form, and in a second run the set-password page, with "teacher-pass-2" in both the new password and the repeat field, and no hint shown
- **WHEN** the user adds "3" to the new password field
- **THEN** in both runs the "passwords do not match" hint is shown under the repeat field

#### Scenario: web-client/R14-S5 Empty fields show no hint
- **GIVEN** the profile password form, and in a second run the set-password page, just opened
- **WHEN** the user types "teacher-pass-2" in the new password field and leaves the repeat field empty, and then clears the new password field
- **THEN** in both runs no hint is shown at any moment

#### Scenario: web-client/R14-S6 Two hints at once
- **GIVEN** the profile password form, and in a second run the set-password page
- **WHEN** the user types "abc" in the new password field and "abd" in the repeat field
- **THEN** in both runs "at least 8 characters" is shown under the new password and "passwords do not match" under the repeat

#### Scenario: web-client/R14-S7 Submitting with a hint sends nothing
- **GIVEN** the profile password form with a current password entered, and in a second run the set-password page, each with "teacher-pass-2" as the new password, "teacher-pass-3" as the repeat and the "passwords do not match" hint shown
- **WHEN** the user looks at the submit button and then presses it
- **THEN** in both runs the button is enabled, no request is sent and the hint stays

#### Scenario: web-client/R14-S8 Hint belongs to its field
- **GIVEN** the profile password form, and in a second run the set-password page, with the "at least 8 characters" hint shown
- **WHEN** assistive technology reads the new password field
- **THEN** in both runs the field is marked invalid and the hint is its description, and the repeat field is not marked invalid

#### Scenario: web-client/R14-S9 Current password is not checked while typing
- **GIVEN** the profile password form
- **WHEN** the user types "x" in the current password field
- **THEN** no hint is shown under any field and the backend has received no request

#### Scenario: web-client/R14-S10 No hints after a successful change
- **GIVEN** the profile password form with a current password and a valid new password entered twice, and the backend answers the password change with status 204
- **WHEN** the form is submitted
- **THEN** the three fields are empty and no hint is shown

#### Scenario: web-client/R14-S11 A hint replaces an old backend error
- **GIVEN** the set-password page shows the translated message for `LINK_CONFLICT` after a submit
- **WHEN** the user changes the repeat field so that it differs and presses the button
- **THEN** the "passwords do not match" hint is shown, the `LINK_CONFLICT` message is gone and no second request is sent

#### Scenario: web-client/R14-S12 Submitting with a hint moves the focus to it
- **GIVEN** the profile password form with a current password entered, and in a second run the set-password page, each with "abc" as the new password and "abd" as the repeat, and the focus on the submit button
- **WHEN** the user presses the button
- **THEN** in both runs no request is sent and the focus is on the new password field, the first field that shows a hint, so assistive technology reads its hint
- **AND** after the user fixes the new password to "teacher-pass-2" and presses the button again, the focus is on the repeat field, the only field that still shows a hint

#### Scenario: web-client/R14-S13 A hint is announced once after a pause
- **GIVEN** the profile password form, and in separate runs the set-password page and the join form, each with an empty hint region (a visually hidden status region in the form)
- **WHEN** the user types "abc" in the new password field, less than 1 second between keys
- **THEN** in every run the hint region stays empty until 1 second after the last key
- **AND** it then holds exactly the translated "at least 8 characters" hint, its text changes no further while nothing is edited, and the hint stays under the field as before

#### Scenario: web-client/R14-S14 A gone or unchanged hint is not announced
- **GIVEN** the set-password page whose hint region holds "at least 8 characters" for the new password "abc"
- **WHEN** the user types "d" and waits 2 seconds
- **THEN** the text of the hint region has not changed
- **AND** after the user types on to "abcdefgh" the region is empty and stays empty
- **AND** after the user then deletes one letter and waits 1 second, the region holds "at least 8 characters" again

#### Scenario: web-client/R14-S15 Two hints at once
- **GIVEN** the profile password form, and in a second run the set-password page
- **WHEN** the user types "abc" in the new password field and "abd" in the repeat field, less than 1 second between keys, and waits 1 second
- **THEN** in both runs the hint region holds the "at least 8 characters" text, one space and the "passwords do not match" text
- **AND** when instead the "at least 8 characters" hint was announced before the repeat was typed, the region then holds only "passwords do not match"

#### Scenario: web-client/R14-S16 A submit does not announce a hint a second time
- **GIVEN** the set-password page and, in separate runs, the profile password form with a current password and the join form with its other fields filled, each with "abc" as the new password and "abd" as the repeat, typed less than 1 second ago
- **WHEN** the user presses the submit button, so that focus moves to the new password field
- **THEN** in every run the hint region is still empty 2 seconds later
- **AND** in a run with "teacher-pass-2" as the new password, "teacher-pass-3" as the repeat and Enter pressed in the repeat field at once, focus does not move and the region holds "passwords do not match" 1 second after the last edit
- **AND** a submit after that announcement leaves the text of the region unchanged
- **AND** in the first runs the repeat's hint counts as heard by that submit too, because the next submit reads it: after the new password is fixed to "teacher-pass-2", the region still holds no text 1 second later

#### Scenario: web-client/R14-S17 Only a new hint is put in the region
- **GIVEN** separate runs: a UI language switch after a hint was announced, and then a switch back; a UI language switch less than 1 second after a hint appeared; a successful password change; leaving the page less than 1 second after a hint appeared, then coming back; a submit of empty fields; and a backend error under the new password field
- **WHEN** 2 seconds pass after that event
- **THEN** in every run the hint region holds no text

### Requirement: R31 Shared page and form feedback
Each page or form banner SHALL show localized text and a decorative tone icon. Error banners SHALL use `role="alert"`; neutral and success ones `role="status"`. An offered retry SHALL be a separate action. Field descriptions SHALL follow R17 and R30. Guarded startup SHALL show plain localized loading text in the page body while the session is being checked. After an action, neutral and success messages SHALL use a status region already there, except R31-S10, S11. A repeated Copy is announced.

#### Scenario: web-client/R31-S1 Banner semantics follow the tone
- **GIVEN** a banner with a success, neutral or error tone
- **WHEN** the banner is rendered
- **THEN** the localized text remains available, with the shared check, info or alert icon respectively hidden from assistive technology
- **AND** only the error banner has `role="alert"`, and the other two have `role="status"`

#### Scenario: web-client/R31-S2 A page error is announced in its page
- **GIVEN** separate runs with login reachability failure, an incomplete set-password link, an admin row action failure, and logout failure on Profile or a role cabinet
- **WHEN** the page detects the failure
- **THEN** the existing localized message is an alert below the page heading or, for an admin row action, in the list's feedback area
- **AND** a login notice that the session ended is a neutral status when shown

#### Scenario: web-client/R31-S3 Form-level errors belong to the affected form
- **GIVEN** separate runs with a request failure requiring a form-level message in login, set-password, Add teacher, the profile details form or the profile password form
- **WHEN** that form is submitted and the request fails
- **THEN** the affected form shows its existing localized error as an alert and the other form on Profile does not receive that alert
- **AND** when a request yields only accepted field errors, the affected form shows no form-level alert or status message for that submission, and the focus and descriptions follow web-client R17 and R30

#### Scenario: web-client/R31-S4 Retry is outside the alert
- **GIVEN** separate runs where guarded startup, the admin list, or native-language choices in Add teacher or Profile fail to load
- **WHEN** the failure is shown
- **THEN** the localized error is an alert in the affected area and the Try again button is available outside the alert
- **AND** activating Try again repeats the failed operation and removes the error after a successful response

#### Scenario: web-client/R31-S5 Startup loading is plain text
- **GIVEN** a held current-user request on a role cabinet route (for example `/teacher`), `/profile`, `/login` and the root redirect `/`, in separate runs in English and Russian
- **WHEN** the route starts
- **THEN** the main page body shows `ui.loading` as “Loading…” or «Загрузка…» in plain text without a banner, spinner or skeleton

#### Scenario: web-client/R31-S6 Successful changes announce their own message
- **GIVEN** a logged-in user on Profile
- **WHEN** the details form is saved or the password form succeeds, one run per form
- **THEN** that form shows its existing localized success message as a status

#### Scenario: web-client/R31-S7 The status region is there before its message
- **GIVEN** separate runs on the profile details form, the profile password form, Courses, a Course's lesson list and its students list, Lesson parts, a student's Lesson access page, the assign student dialog while it loads, the issued-link box, and the join-link panel with a link
- **WHEN** the user's action ends with a success or neutral message: a save, a change, a create, rename, move or delete, an assign or unassign, an open or close, a dialog list that offers no student, a Copy, or a replaced join link
- **THEN** in every run a status element with no content is in the page or dialog before the action's first message
- **AND** that same element then holds the message; a progress status ("opening", "closing") is written over any earlier text and replaced by its result in that element
- **AND** on Courses, after a rename, pressing "Rename" again leaves that element empty while the dialog is open, and a rename with the same title puts the same text into it again

#### Scenario: web-client/R31-S8 A repeated Copy is announced again
- **GIVEN** an issued-link box showing its copy status, in separate runs "Copied" and the copy-by-hand text
- **WHEN** the user presses "Copy" again
- **THEN** in both runs the copy status region is empty at once and holds the same text again about 100 ms later
- **AND** on the first press the text shows without that wait, and in the copy-by-hand run the link field is focused and selected without it
- **AND** when within the 100 ms the box is closed, the link changes or the owner starts a request, no copy status appears; another press within it gives one text only, about 100 ms after that last press

#### Scenario: web-client/R31-S9 An empty region takes no space
- **GIVEN** Courses with a course, a Course with lessons and students, Lesson parts, a student's Lesson access page, Profile and an issued-link box, each with its empty status region and no status message
- **WHEN** the screen is shown
- **THEN** every one of these screens has at least one status element with no content, and removing its empty status regions from the page would move or resize no visible element
- **AND** those regions are hidden neither with `display: none` nor with `visibility: hidden`

#### Scenario: web-client/R31-S10 One of alert and status message at a time
- **GIVEN** the profile details form, and in a second run the profile password form, showing the error alert of a failed request
- **WHEN** the next submit succeeds, its response held for a moment
- **THEN** while it is held the form has no alert and has an empty status element, and that element then holds the success message
- **AND** when a later submit fails, the form shows the alert and no status message
- **AND** on Lesson access, a press after an error replaces the alert with the "opening" or "closing" status at once, and the success that follows is in that same element

#### Scenario: web-client/R31-S11 A join-link message arrives with its box
- **GIVEN** the join-link panel without a link, and in a second run with a link
- **WHEN** the teacher creates a link, or turns it off
- **THEN** in both runs the translated "created" or "off" message is a status inside the box that appears
- **AND** focus is on the link field or on "Create link"
- **AND** like this one, a message that arrives with its page, dialog body or block, or that replaces an alert, needs no status region there before it
