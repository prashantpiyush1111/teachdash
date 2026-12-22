# Spec Delta

## MODIFIED Requirements

### Requirement: R1 Teacher list

The admin page SHALL show one localized Teachers heading, the count from the last successful teacher list response, the search field (R6), the pager (R6) and a named table listing the teachers of the current page with name, email, time zone and status. The page SHALL load them from `GET /api/admin/teachers?page=&size=20&q=`, one page per request and never the whole list, with `page` 0-based and `q` and the page taken from the URL (R6), and the count SHALL be the response's `total` for the current search, not the number of rows; a failed request or a malformed answer (not a page `{items, total}`, or with a malformed item, R1-S13) SHALL show the load-error state, never an empty list or a row with a missing value. Every later load of the list (after a row action, after create, on Try again) SHALL use the `q` and page in the URL at the moment the request is sent, not those of the moment the action started (R1-S12). Each teacher's name SHALL be a link to that teacher's page (R7), with the name as its accessible name, before the row's badges and actions in the tab order, and the rest of the row unchanged. UI text SHALL come from translation resources. Status badges SHALL pair text with decorative icons. The page SHALL fit a phone screen without horizontal scrolling. A 401 on any of its requests SHALL go through the session-ended flow (web-auth R6). Loading SHALL show plain localized text.

#### Scenario: web-admin-teachers/R1-S1 Each teacher is shown with their status
- **GIVEN** the backend returns an active teacher with a password, an active teacher without a password and a deactivated teacher
- **WHEN** the admin opens `/admin`
- **THEN** there is one main heading, "Teachers", with count 3, and a table named "Teachers" with Name, Status, Time zone and Actions column headers
- **AND** each teacher has a table row with their name, email and time zone
- **AND** their statuses read "Active", "Waiting for password" and "Deactivated"
- **AND** Active has the success tone and right icon, Waiting for password has the neutral tone and clock icon, and Deactivated has the neutral tone and ban icon
- **AND** each teacher's name is a link to `/admin/teachers/<id>` in accent text, whose accessible name is the teacher's name

#### Scenario: web-admin-teachers/R1-S2 No teachers yet
- **GIVEN** the backend returns a page with no items and `total` 0
- **WHEN** the admin opens `/admin`
- **THEN** the localized heading shows count 0 and the primary "Add teacher" button, and the list area shows a translated "no teachers yet" message without an empty table, and the search field is shown and no pager

#### Scenario: web-admin-teachers/R1-S3 List fails to load
- **GIVEN** loading the list fails with a server error
- **WHEN** the admin opens `/admin`
- **THEN** the heading has no count yet, "Add teacher" remains available, and the list area shows a translated error alert with a separate secondary "Try again" button, and the search field is shown
- **AND** pressing it loads the list again and shows the teachers, and focus is on the search field, not on `<body>`

#### Scenario: web-admin-teachers/R1-S4 The page fits a phone screen
- **GIVEN** a teacher with a long email exists and a link has just been issued for them
- **WHEN** `/admin` is shown 360 pixels wide, and then the "Add teacher" dialog is opened
- **THEN** the page has no horizontal scroll and every row's buttons are visible, with each badge's icon and label together even when the badges wrap
- **AND** the dialog's fields and buttons fit the screen without horizontal scroll

#### Scenario: web-admin-teachers/R1-S5 Session ends during an action
- **GIVEN** a link is shown on `/admin`
- **WHEN** the admin presses "Deactivate" on a row, confirms, and the request gets 401
- **THEN** the login page is shown with the translated "your session has ended" message
- **AND** after logging in again `/admin` is shown without the old link

#### Scenario: web-admin-teachers/R1-S6 Loading the teacher list
- **GIVEN** the first teacher list response is held
- **WHEN** the admin opens `/admin`
- **THEN** the list area shows plain localized loading text, no count appears yet, and the Add teacher action remains available
- **AND** the search field is shown and no pager
- **AND** the empty message appears only if the response has no items

#### Scenario: web-admin-teachers/R1-S7 The new teacher's badge is neutral
- **GIVEN** the admin has just created a teacher and their row is pinned first (R2)
- **WHEN** the teacher's row is shown
- **THEN** the translated Just added badge uses the neutral tone and decorative check icon in the name cell with the teacher's name

#### Scenario: web-admin-teachers/R1-S8 A failed refresh keeps the last list and count
- **GIVEN** the teacher list and its count are shown, and the admin successfully issues a new link for a teacher already in that list, triggering a refresh
- **WHEN** the refresh fails
- **THEN** the last successful list and its teacher count stay visible while an error alert and secondary Try again action appear in the list area
- **AND** the issued link is visible in a separate follow row after its teacher, and that additional row is excluded from the count

#### Scenario: web-admin-teachers/R1-S9 Long Russian badges fit the narrow table
- **GIVEN** the Russian admin page is 360 CSS px wide in desktop Chromium on Linux, with a long name, email and time zone on a newly created Waiting for password teacher and with ordinary Active and Deactivated rows
- **WHEN** the newly created teacher's pinned row is shown
- **THEN** its full «Только что добавлена» and «Ожидает пароля» badges are visible with their respective icons, and the overlong Just added label wraps onto multiple lines at word boundaries
- **AND** each badge fits inside its assigned track, and the full label and icon fit inside their badge without clipping or overlap
- **AND** the status badges start at the same horizontal position on every row, the time zones align with their emails, and row actions remain visible below
- **AND** neither the table nor the document scrolls horizontally

#### Scenario: web-admin-teachers/R1-S10 The list is one page and the count is the total
- **GIVEN** the backend has 25 teachers and answers `page=0&size=20` with 20 items and `total` 25
- **WHEN** the admin opens `/admin`
- **THEN** exactly one list request is sent, with `page=0`, `size=20` and no `q`
- **AND** the table has 20 rows and the heading's count is 25

#### Scenario: web-admin-teachers/R1-S11 A reload keeps the current search and page
- **GIVEN** `/admin?q=an&page=2` is shown, so the last list request had `q=an` and `page=1`
- **WHEN** the admin issues a new link for a teacher in the list, or presses Deactivate and confirms, or the request fails and the admin presses Try again
- **THEN** every list request that follows carries `q=an`, `page=1` and `size=20`, and the URL does not change

#### Scenario: web-admin-teachers/R1-S12 A reload after a view change carries the new view
- **GIVEN** `/admin?page=1` shows teachers and the admin presses "New link" (or "Reactivate") on a row, and the request is held
- **WHEN** the admin presses Next, so the URL is `?page=2`, and then the held request ends
- **THEN** the list request that follows the action carries `page=1` (the second page), `size=20` and no `q`, the URL stays `?page=2`, and page 2's rows are not replaced by page 1's
- **AND** the same holds for the reload after create, for Try again, and for a search typed while the action runs (the reload carries the new `q`)

#### Scenario: web-admin-teachers/R1-S13 A malformed answer is a load error
- **GIVEN** the list request is answered 200 with one of: `{items: [teacher]}` without `total`; `total` as the string `"5"`; a `null` item; an item that lacks `id`, `name`, `email`, `timeZone`, `active` or `hasPassword`, or has one with another type (`id` is a number or a non-empty string, `name`, `email` and `timeZone` are strings, `active` and `hasPassword` are booleans)
- **WHEN** the admin opens `/admin`
- **THEN** the list area shows a translated generic error alert with "Try again", with no table row and no "No teachers yet" message
- **AND** pressing "Try again", answered with a well-formed page, shows the list
- **AND** a list whose item has no `role` is shown with its row

### Requirement: R2 Create a teacher

An "Add teacher" button at the top of the page SHALL open a modal dialog with name,
email, time zone and native language. The time zone SHALL be chosen from the browser's
time zones plus `UTC`, with the browser's own zone preselected. The native language SHALL
be a required select with no language preselected, whose options are the codes returned
by `GET /api/languages`, shown with names from the translation resources (a code with no name is shown as the code itself). Nothing SHALL
be sent until a language is chosen; if the list cannot be loaded, the dialog SHALL show a
translated error with a "Try again" button. On success (any 2xx answer, never treated as a failed create) the dialog SHALL close, a received
link SHALL be shown (R3), and, when a new id was received, the page SHALL send one lookup of the new teacher with `q` set to their email, `page=0` and `size=100`, pin the item whose `id` equals the created id first in the view that was current (the `q` and page in the URL) when the lookup was sent, whatever that `q` and page are and without changing them, with a translated Just added badge; the page SHALL load the list again with that `q` and page; the pinned row appears once and the view may then hold one row more than the page size. The lookup matches a substring of name or email, so other teachers may come back; only the item with the created id is pinned. The lookup has its own request sequence and never cancels, or is cancelled by, the list load. If the lookup is not sent (no id received, or an email longer than 200 characters, counted as the backend counts them, in UTF-16 units), fails (a malformed answer included, R1-S13), answers without the created id, or answers after the view changed, there SHALL be no pin, no badge and no error for it, and a received link is shown above the list (R3), as is always a link received without an id, even when the view holds the new teacher (R2-S23); a 401 is the exception and ends the session as for any request (R1). If the success answer has no usable link (until #489 this includes the mail mode answer `{id, mailedTo}`), the page SHALL show no link box for the new teacher, a link already shown stays (R3), and SHALL show an error alert naming the email (R2-S24). While the pin lasts, each reload of the view, Try again included, repeats the lookup, so the pinned row shows current data and actions; if a repeated lookup fails or no longer finds the created id while the pin lasts, the pin and the badge end, with no error, and focus that was on the pinned row, or would otherwise be lost, goes to "Add teacher". The pin SHALL end, and the badge with it, at the next search or page change. On failure of the create the dialog SHALL stay open with the entered values.

#### Scenario: web-admin-teachers/R2-S1 Admin creates a teacher
- **GIVEN** a logged-in admin on `/admin`
- **WHEN** the admin presses "Add teacher", enters a name, a new email, a time zone and a native language, and submits
- **THEN** the dialog closes and the new teacher is the first row of the list; the lookup request carried `q` equal to the new email, `page=0` and `size=100`
- **AND** the set-password link is shown in a separate adjacent table row immediately after the new teacher, in one cell spanning all table columns

#### Scenario: web-admin-teachers/R2-S2 The browser's time zone is preselected
- **GIVEN** the browser's time zone is "Europe/Moscow"
- **WHEN** the admin opens the "Add teacher" dialog
- **THEN** the time zone select shows "Europe/Moscow" and also offers "UTC"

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

#### Scenario: web-admin-teachers/R2-S9 The language select starts empty
- **GIVEN** the backend lists the languages "de", "en" and "ru"
- **WHEN** the admin opens the "Add teacher" dialog
- **THEN** the language select has no language selected and offers exactly "German", "English" and "Russian"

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

#### Scenario: web-admin-teachers/R2-S20 A very long email is not looked up
- **GIVEN** the admin creates a teacher whose email is 250 characters long
- **WHEN** the create succeeds and the list reloads
- **THEN** no lookup request is sent, no error is shown, and the issued link is shown above the list

#### Scenario: web-admin-teachers/R2-S21 A search before the lookup answers drops the pin
- **GIVEN** the create succeeded and the lookup response is held
- **WHEN** the admin types a new search text so that the URL changes, and then the lookup answers with the created teacher
- **THEN** the teacher is not pinned and has no badge, the view shows the rows of the new search only, and the issued link is shown above the list

#### Scenario: web-admin-teachers/R2-S22 A repeated lookup that fails ends the pin
- **GIVEN** "Zoe Young" is pinned first and her row is not in the response for the current view, her Deactivate is available and has focus
- **WHEN** the admin deactivates her, the list reload succeeds and the repeated lookup fails with a server error
- **THEN** her pinned row and the Just added badge are gone, no error alert is shown, the list is the response of the view only, and focus is on "Add teacher", not on `<body>`
- **AND** her issued link, if shown, is above the list (R3-S9)

#### Scenario: web-admin-teachers/R2-S23 A link without a usable id is still shown
- **GIVEN** the create request is answered 201 with a set-password link and no usable `id` (absent, an empty string, or neither a string nor a number), and the reloaded list holds the new teacher
- **WHEN** the admin submits the dialog
- **THEN** the dialog closes, the link is shown above the list with the teacher's name and its note, not after her row, and the list loads again
- **AND** no lookup request is sent, no row carries the Just added badge and no error alert is shown

#### Scenario: web-admin-teachers/R2-S24 A success answer without a link is reported
- **GIVEN** the create request is answered 2xx with no usable `setPasswordLink` (absent, an empty string or not a string), in one of: with a usable `id`; without one; with a body that is not JSON; with mail mode's `{id, mailedTo}`; with a usable `id` while the link box of another teacher is shown
- **WHEN** the admin submits the dialog with the email "zoe@example.com"
- **THEN** the dialog closes, the list loads again, no link box is shown for the new teacher, and focus is on "Add teacher"
- **AND** the link box of another teacher that was already shown stays
- **AND** a translated error alert above the list reads "No set-password link was received for zoe@example.com. Search for this address: if the teacher is listed, use “New invite link”."
- **AND** with a usable `id` the teacher is looked up and pinned first as after any create; without one no lookup is sent
