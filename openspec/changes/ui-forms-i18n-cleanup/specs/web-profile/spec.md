# Spec Delta

## MODIFIED Requirements

### Requirement: R2 Change name and time zone

The profile form SHALL have required name and time zone fields, filled with the user's current values, and a "Save" button. A teacher's form SHALL also have a required native language select, filled with the stored language, with options ordered by the shown name. On success the form, header and current-user state SHALL show the values the backend returned, with a translated success message. If the save fails, a translated message SHALL say so and the header SHALL not change.

#### Scenario: web-profile/R2-S1 Saved profile survives a reload
- **GIVEN** a logged-in teacher "Anna" on `/profile`
- **WHEN** the teacher sets name "Anna S." and time zone "Asia/Dubai", presses "Save" and reloads the page
- **THEN** the header shows "Anna S.", the name field holds "Anna S." and the select has "Asia/Dubai" selected

#### Scenario: web-profile/R2-S2 Form and header show what the backend returned
- **GIVEN** a logged-in teacher on `/profile`, and the backend answers a save with name "Anna S." and time zone "Asia/Dubai"
- **WHEN** the teacher types "  Anna S.  " as the name and presses "Save"
- **THEN** the name field and the header show "Anna S." without a reload, and a translated success message is shown
- **AND** the request carried the name, the time zone and the native language

#### Scenario: web-profile/R2-S3 Success message goes away on the next edit
- **GIVEN** the success message is shown after a save
- **WHEN** the teacher changes the name field, and in a second run the time zone select
- **THEN** in both runs the success message is no longer shown
- **AND** until that edit of the form the message stays

#### Scenario: web-profile/R2-S4 An empty name is not sent
- **WHEN** the name field is emptied and "Save" is pressed
- **THEN** no request is sent

#### Scenario: web-profile/R2-S5 Values the backend rejects
- **GIVEN** a logged-in teacher on `/profile`, and in a second run a logged-in student, and the backend answers a save with status 400 and code `VALIDATION_FAILED`
- **WHEN** the user presses "Save"
- **THEN** for the teacher a translated message asks to check the name, the time zone and the native language, and for the student it asks to check the name and the time zone
- **AND** the fields keep what the user typed, the header keeps the old name, and the form can be submitted again

#### Scenario: web-profile/R2-S6 Save that fails for another reason
- **GIVEN** a save fails with a network error, a 500, or a 403 with code `CSRF_INVALID`, one at a time
- **WHEN** the teacher presses "Save"
- **THEN** each time a translated error is shown, the login page is not shown, the header keeps the old name, and the form can be submitted again

#### Scenario: web-profile/R2-S7 Stored time zone the browser does not list
- **GIVEN** a logged-in teacher with stored time zone "Europe/Kiev", and a browser whose list of time zones (stubbed in the test) does not contain it
- **WHEN** `/profile` is rendered and the teacher changes only the name and presses "Save"
- **THEN** the select has "Europe/Kiev" selected, and the request carries time zone "Europe/Kiev"
- **AND** the time zone select always includes the stored time zone of the user

#### Scenario: web-profile/R2-S8 A second press while saving sends nothing
- **GIVEN** a save request is still running
- **WHEN** the same button, now labelled with its busy label (`profile.saving`, web-client R29), is pressed again
- **THEN** only one request is sent
- **AND** that button is disabled and has `aria-busy="true"`

#### Scenario: web-profile/R2-S9 A teacher changes the native language
- **GIVEN** a logged-in teacher with native language "ru" on `/profile`, and the backend lists the languages "de", "en" and "ru"
- **WHEN** the page is rendered, the teacher selects the language named "German" and presses "Save", and the page is reloaded
- **THEN** before the change the select has the language named "Russian" selected and offers exactly "English", "German" and "Russian", in this order
- **AND** the options are the codes returned by `GET /api/languages`, shown with names from the translation resources
- **AND** the request carried the native language "de", and after the reload the select has "German" selected

#### Scenario: web-profile/R2-S10 Students and admins have no language select
- **GIVEN** a logged-in student with native language "ru", and a logged-in admin, one at a time
- **WHEN** each opens `/profile`, changes the name and presses "Save"
- **THEN** neither page has a native language select, and each request carried the name and the time zone and no native language

#### Scenario: web-profile/R2-S11 A language the backend rejects
- **GIVEN** a logged-in teacher on `/profile`, and the backend answers a save with status 400, code `VALIDATION_FAILED` and `errors` `[{field: "nativeLanguage", code: "INVALID_FORMAT"}]`
- **WHEN** the teacher presses "Save"
- **THEN** the translated message for `INVALID_FORMAT` is shown at the language select (web-client R17), the select keeps the value the teacher chose, and the form can be submitted again

#### Scenario: web-profile/R2-S12 The language list does not load
- **GIVEN** a logged-in teacher with native language "ru" on `/profile`, and loading the languages fails
- **WHEN** the page is rendered, and the teacher changes the name and presses "Save"
- **THEN** a translated error with a "Try again" button is shown next to the select, the select offers only the stored language "ru", the rest of the form works, and the request carries the native language "ru"

#### Scenario: web-profile/R2-S13 Try again loads the list
- **GIVEN** a logged-in teacher with native language "ru" on `/profile`, loading the languages fails once and then lists "de", "en" and "ru"
- **WHEN** the page is rendered and the teacher presses "Try again"
- **THEN** the error is gone and the select offers exactly "English", "German" and "Russian", in this order, with "Russian" selected

#### Scenario: web-profile/R2-S14 A language with no name shows its code
- **GIVEN** a logged-in teacher with native language "sv" on `/profile`, the backend lists the languages "de" and "sv", and the translation resources have no name for "sv"
- **WHEN** the page is rendered
- **THEN** the select offers "German" and "sv", with "sv" selected
- **AND** a code with no name is shown as the code itself, and the stored language is offered whether or not the list holds it

#### Scenario: web-profile/R2-S15 The current-user state gets the new language
- **GIVEN** a logged-in teacher with native language "ru" on `/profile`, the backend lists "de", "en" and "ru" and answers a save with native language "de"
- **WHEN** the teacher selects "German", presses "Save", leaves `/profile` by a link inside the app and comes back, without a page reload
- **THEN** the select has "German" selected, and no new current-user request was made

#### Scenario: web-profile/R2-S16 Native language options follow the shown names
- **GIVEN** a logged-in teacher with native language "fr" on `/profile` in `en`, and the backend lists "de", "en", "es", "fr" and "ru" in this order
- **WHEN** the page is rendered
- **THEN** the options are "English", "French", "German", "Russian", "Spanish", in this order, with "French" selected
- **AND** after the teacher chooses "German" without saving and switches the UI language to `ru`, the options are «Английский», «Испанский», «Немецкий», «Русский», «Французский», in this order, and «Немецкий» is still selected

### Requirement: R6 Empty password fields show inline errors

The password form SHALL have `noValidate` and a `repeat` key in `useFieldErrors`. After a submit an empty field SHALL show `fieldErrors.REQUIRED` as its description (web-client R30), never together with the mismatch hint. No request SHALL be sent while a field is empty or has a hint, and the first field with any error (hook or hint) SHALL take focus. Editing a field clears its message. Login, set-password and join mark empty fields as web-auth R1, R5 and R7 say.

#### Scenario: web-profile/R6-S1 An empty submit marks all three fields
- **GIVEN** a logged-in teacher on `/profile` with the three password fields empty, in `en` and in `ru`
- **WHEN** "Change password" is pressed
- **THEN** each field is `aria-invalid="true"` and shows "Fill this in." (Russian «Заполните это поле.») under it as its description, no request is sent, the password form's `noValidate` is set so no browser bubble shows, and the focus is on the current password field

#### Scenario: web-profile/R6-S2 Only the empty fields are marked
- **GIVEN** the current password and the new password are filled (the new one valid) and the repeat field is empty
- **WHEN** "Change password" is pressed
- **THEN** only the repeat field shows the REQUIRED message and has focus, and no request is sent

#### Scenario: web-profile/R6-S3 A field's message goes away when it is edited
- **GIVEN** an empty submit has marked the three fields
- **WHEN** the teacher types a character into the current password field
- **THEN** that field's message and `aria-invalid` are gone, the other two fields keep theirs, and the focus stays on the current password field

#### Scenario: web-profile/R6-S4 Login and set-password keep the browser validation
- **GIVEN** the login page and the set-password page with a valid link, each with empty fields
- **WHEN** each form is submitted
- **THEN** the browser's own validation message is not shown, the fields keep `required`, each empty field shows `fieldErrors.REQUIRED` under it and no request is sent
- **AND** this replaces the old behaviour that the title names: since #559 neither form keeps the browser validation

#### Scenario: web-profile/R6-S5 An empty repeat field and a bad new password in one submit
- **GIVEN** the current password is filled, the new password is too short (for example "abc") and the repeat field is empty
- **WHEN** "Change password" is pressed
- **THEN** no request is sent, the focus is on the new password field (the first field with an error, web-client R14-S12) and the repeat field shows `fieldErrors.REQUIRED` (not the mismatch hint)
- **AND** with the current password empty as well, the focus is on the current password field, which shows REQUIRED, and the other two keep their messages
