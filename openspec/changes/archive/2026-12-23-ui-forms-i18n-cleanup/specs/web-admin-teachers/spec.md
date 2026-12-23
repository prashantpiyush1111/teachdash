# Spec Delta

## MODIFIED Requirements

### Requirement: R2 Create a teacher

An "Add teacher" button at the top of the page SHALL open a modal dialog with name, email, time zone and required native language. A 2xx answer SHALL close it, show a received link (R3) and, if a lookup finds the new teacher, pin them first in the current view with a "Just added" badge until the next search or page change. No pin is no error, a 401 aside. A 2xx with no usable link SHALL raise an error alert naming the email. A failed create SHALL keep the dialog open with its values.

#### Scenario: web-admin-teachers/R2-S1 Admin creates a teacher
- **GIVEN** a logged-in admin on `/admin`
- **WHEN** the admin presses "Add teacher", enters a name, a new email, a time zone and a native language, and submits
- **THEN** the dialog closes and the new teacher is the first row of the list; the lookup request carried `q` equal to the new email, `page=0` and `size=100`
- **AND** the set-password link is shown in a separate adjacent table row immediately after the new teacher, in one cell spanning all table columns

#### Scenario: web-admin-teachers/R2-S2 The browser's time zone is preselected
- **GIVEN** the browser's time zone is "Europe/Moscow"
- **WHEN** the admin opens the "Add teacher" dialog
- **THEN** the time zone select shows "Europe/Moscow" and also offers "UTC"
- **AND** the select offers the browser's time zones plus `UTC`, and no other

#### Scenario: web-admin-teachers/R2-S3 Email already in use
- **GIVEN** the backend answers the create request with 409 `EMAIL_TAKEN`
- **WHEN** the admin submits the dialog
- **THEN** the dialog stays open with the translated `EMAIL_TAKEN` message
- **AND** the entered name, email, time zone and language stay in the form

#### Scenario: web-admin-teachers/R2-S4 Backend rejects the fields
- **GIVEN** the backend answers the create request with 400 `VALIDATION_FAILED`
- **WHEN** the admin submits the dialog
- **THEN** the dialog stays open with a translated message asking the admin to check the fields or try another time zone, and the entered values stay

#### Scenario: web-admin-teachers/R2-S5 The form is not sent twice
- **GIVEN** a create request is in progress
- **WHEN** the admin presses the same submit button again (found, while the request runs, by its busy label, `adminTeachers.create.submitting`, web-client R29)
- **THEN** no second request is sent
- **AND** that button and "Cancel" are disabled, and the submit button has `aria-busy="true"`

#### Scenario: web-admin-teachers/R2-S6 Network failure on create
- **GIVEN** the create request fails without reaching the backend
- **WHEN** the admin submits the dialog
- **THEN** the dialog stays open with the translated generic error, the entered values stay and the submit button works again

#### Scenario: web-admin-teachers/R2-S7 Cancelling the dialog
- **GIVEN** the admin opened the "Add teacher" dialog and typed a name
- **WHEN** the admin presses "Cancel", or presses Escape
- **THEN** the dialog closes, no request is sent and focus returns to the "Add teacher" button
- **AND** opening the dialog again shows an empty form

#### Scenario: web-admin-teachers/R2-S8 The new teacher stays first until a reload
- **GIVEN** the backend returns the list sorted by name, with the new teacher "Zoe Young" last
- **WHEN** the admin creates "Zoe Young"
- **THEN** "Zoe Young" is the first row and is marked with a translated "Just added" badge beside the name
- **AND** a row action or another reload of the same view keeps "Zoe Young" first with the label, and after a reload of the page, or the next search or page change, the list is in the backend's order without the label
- **AND** she appears once, although the response of the view holds her too
- **AND** while the pin lasts, each reload of the view, "Try again" included, repeats the lookup, so the pinned row shows current data and actions

#### Scenario: web-admin-teachers/R2-S9 The language select starts empty
- **GIVEN** the backend lists the languages "de", "en" and "ru"
- **WHEN** the admin opens the "Add teacher" dialog
- **THEN** the language select has no language selected and offers exactly "English", "German" and "Russian", in this order
- **AND** in a second run, with the UI language `ru`, it offers exactly «Английский», «Немецкий» and «Русский», in this order
- **AND** the options are the codes returned by `GET /api/languages`, shown with names from the translation resources

#### Scenario: web-admin-teachers/R2-S10 No language, no request
- **GIVEN** the "Add teacher" dialog with a name, an email and a time zone filled in and no language chosen
- **WHEN** the admin submits the dialog
- **THEN** no request is sent, and a translated message at the language select asks for a language

#### Scenario: web-admin-teachers/R2-S11 The request carries the language
- **GIVEN** the "Add teacher" dialog filled in with the language "German"
- **WHEN** the admin submits the dialog
- **THEN** the create request carried the native language "de"

#### Scenario: web-admin-teachers/R2-S12 A language the backend rejects
- **GIVEN** the backend answers the create request with 400 `VALIDATION_FAILED` and `errors` `[{field: "nativeLanguage", code: "INVALID_FORMAT"}]`
- **WHEN** the admin submits the dialog
- **THEN** the dialog stays open with the translated `INVALID_FORMAT` message at the language select, and the entered values stay

#### Scenario: web-admin-teachers/R2-S13 The language list does not load
- **GIVEN** loading the languages fails with a server error, and then succeeds
- **WHEN** the admin opens the "Add teacher" dialog, fills in the other fields and submits, and then presses "Try again"
- **THEN** a translated error with a "Try again" button is shown and no request is sent on submit, and after "Try again" the error is gone, the other values stay and the select offers the languages

#### Scenario: web-admin-teachers/R2-S14 A language with no name shows its code
- **GIVEN** the backend lists the languages "de" and "sv", and the translation resources have no name for "sv"
- **WHEN** the admin opens the "Add teacher" dialog
- **THEN** the language select offers "German" and "sv"

#### Scenario: web-admin-teachers/R2-S15 Adding a teacher keeps the search and the page
- **GIVEN** `/admin?q=an&page=2` is shown and the backend has no "Zoe Young" among its results for that search, and the lookup for her email returns her
- **WHEN** the admin creates "Zoe Young" with the email "zoe@example.com"
- **THEN** the URL is still `?q=an&page=2`, the search field still holds "an", and the pager still reads "Page 2 of" the same total
- **AND** "Zoe Young" is the first row with the Just added badge, followed by the rows of the response for `q=an` page 2, and the heading's count is that response's `total`
- **AND** one lookup is sent, and the pin goes to the view (the `q` and page in the URL) that was current when it was sent, whatever they are, without changing them
- **AND** the view may then hold one row more than the page size

#### Scenario: web-admin-teachers/R2-S16 The pin ends on the next search or page change
- **GIVEN** "Zoe Young" is pinned first with the Just added badge and her link is shown after her row
- **WHEN** the admin changes the search or presses the pager's Next
- **THEN** the list shows the response's rows only and no row carries the Just added badge

#### Scenario: web-admin-teachers/R2-S17 A row action on the pinned row shows its new data
- **GIVEN** "Zoe Young" is pinned first and her row is not in the response for the current view, and her Deactivate is available
- **WHEN** the admin deactivates her and the list reloads, with the lookup repeated
- **THEN** her pinned row shows "Deactivated" with the Reactivate action, still first and without having doubled, and focus is on her Reactivate button, not on `<body>`

#### Scenario: web-admin-teachers/R2-S18 A lookup that fails or finds nothing leaves no pin and no error
- **GIVEN** the create succeeds and the list reload succeeds
- **WHEN** the lookup fails with a server error, answers 200 with a malformed answer (R1-S13), or answers 200 without an item whose `id` is the created id
- **THEN** no row carries the Just added badge, no error alert is shown, and the issued link is shown above the list with its note
- **AND** the list is the response of the view only, and "Try again" is not shown
- **AND** if the lookup answers 401 instead, the login page is shown with the "your session has ended" message, as for any request

#### Scenario: web-admin-teachers/R2-S19 A colliding email pins the created teacher only
- **GIVEN** the teachers "Joann Lee" with "joann+1@x.com" exists, and the admin creates "Ann Fox" with "ann+1@x.com"
- **WHEN** the lookup with `q=ann+1@x.com` (the `+` encoded as `%2B`) returns both teachers
- **THEN** "Ann Fox" is pinned first with the badge and the issued link after her row, and "Joann Lee" is not pinned and has no badge
- **AND** the lookup matches a substring of name or email, so it may return other teachers; only the item with the created id is pinned

#### Scenario: web-admin-teachers/R2-S20 A very long email is not looked up
- **GIVEN** the admin creates a teacher whose email is 250 characters long, and in a second run one of at most 200 code points but more than 200 UTF-16 units
- **WHEN** the create succeeds and the list reloads
- **THEN** no lookup request is sent, no error is shown, and the issued link is shown above the list
- **AND** in both runs no row carries the Just added badge: the limit is 200 characters, counted as the backend counts them, in UTF-16 units

#### Scenario: web-admin-teachers/R2-S21 A search before the lookup answers drops the pin
- **GIVEN** the create succeeded and the lookup response is held
- **WHEN** the admin types a new search text so that the URL changes, and then the lookup answers with the created teacher
- **THEN** the teacher is not pinned and has no badge, the view shows the rows of the new search only, and the issued link is shown above the list
- **AND** no error is shown for the lookup

#### Scenario: web-admin-teachers/R2-S22 A repeated lookup that fails ends the pin
- **GIVEN** "Zoe Young" is pinned first and her row is not in the response for the current view, her Deactivate is available and has focus
- **WHEN** the admin deactivates her, the list reload succeeds and the repeated lookup fails with a server error
- **THEN** her pinned row and the Just added badge are gone, no error alert is shown, the list is the response of the view only, and focus is on "Add teacher", not on `<body>`
- **AND** her issued link, if shown, is above the list (R3-S9)
- **AND** in a second run the repeated lookup answers 200 without the created id, with the same result
- **AND** focus goes to "Add teacher" when it was on the pinned row or would otherwise be lost

#### Scenario: web-admin-teachers/R2-S23 A link without a usable id is still shown
- **GIVEN** the create request is answered 201 with a set-password link and no usable `id` (absent, an empty string, or neither a string nor a number), and the reloaded list holds the new teacher
- **WHEN** the admin submits the dialog
- **THEN** the dialog closes, the link is shown above the list with the teacher's name and its note, not after her row, and the list loads again
- **AND** no lookup request is sent, no row carries the Just added badge and no error alert is shown

#### Scenario: web-admin-teachers/R2-S24 A success answer without a link is reported
- **GIVEN** the create request is answered 2xx with no usable `setPasswordLink` (absent, an empty string or not a string), in one of: with a usable `id`; without one; with a body that is not JSON; with mail mode's `{id, mailedTo}` (until #489); with a usable `id` while the link box of another teacher is shown
- **WHEN** the admin submits the dialog with the email "zoe@example.com"
- **THEN** the dialog closes, the list loads again, no link box is shown for the new teacher, and focus is on "Add teacher"
- **AND** the link box of another teacher that was already shown stays
- **AND** a translated error alert above the list reads "No set-password link was received for zoe@example.com. Search for this address: if the teacher is listed, use “New invite link”."
- **AND** with a usable `id` the teacher is looked up and pinned first as after any create; without one no lookup is sent
- **AND** in every case the 2xx answer counts as success and is never treated as a failed create

#### Scenario: web-admin-teachers/R2-S25 The lookup and the list load do not cancel each other
- **GIVEN** the create succeeded, and the reload of the list, which now holds a row the first load did not, is held while the lookup answers; in a second run the lookup is held while the reload answers
- **WHEN** the held answer arrives
- **THEN** in both runs the new teacher is first with the Just added badge, followed by the rows of the reloaded view
