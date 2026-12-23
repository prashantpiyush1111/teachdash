# Spec Delta

## MODIFIED Requirements

### Requirement: R1 Teacher list

The admin page SHALL show one localized Teachers heading, the count of the last successful list response (its `total`), the search field and pager (R6) and a named table of the current page's teachers with name, email, time zone and status. It SHALL load one page per request from `GET /api/admin/teachers?page=&size=20&q=`. A failed or malformed answer SHALL show the load-error state, never an empty list. Each name SHALL link to the teacher's page (R7). The page SHALL fit a phone.

#### Scenario: web-admin-teachers/R1-S1 Each teacher is shown with their status
- **GIVEN** the backend returns an active teacher with a password, an active teacher without a password and a deactivated teacher
- **WHEN** the admin opens `/admin`
- **THEN** there is one main heading, "Teachers", with count 3, and a table named "Teachers" with Name, Status, Time zone and Actions column headers
- **AND** each teacher has a table row with their name, email and time zone
- **AND** their statuses read "Active", "Waiting for password" and "Deactivated"
- **AND** Active has the success tone and right icon, Waiting for password has the neutral tone and clock icon, and Deactivated has the neutral tone and ban icon, each icon decorative (hidden from assistive technology) beside its text
- **AND** each teacher's name is a link to `/admin/teachers/<id>` in accent text, whose accessible name is the teacher's name
- **AND** the name link comes before the row's badges and actions in the tab order, the rest of the row is unchanged, and the UI text comes from the translation resources

#### Scenario: web-admin-teachers/R1-S2 No teachers yet
- **GIVEN** the backend returns a page with no items and `total` 0
- **WHEN** the admin opens `/admin`
- **THEN** the localized heading shows count 0 and the primary "Add teacher" button, and the list area shows a translated "no teachers yet" message without an empty table, and the search field is shown and no pager

#### Scenario: web-admin-teachers/R1-S3 List fails to load
- **GIVEN** loading the list fails with a server error
- **WHEN** the admin opens `/admin`
- **THEN** the heading has no count yet, "Add teacher" remains available, and the list area shows a translated error alert with a separate secondary "Try again" button, and the search field is shown
- **AND** pressing it loads the list again and shows the teachers, and focus is on the search field, not on `<body>`, unless the admin moved focus to another control meanwhile
- **AND** while that retry is pending the alert and that same button stay, the button is marked `aria-disabled="true"` (not natively disabled), keeps focus and ignores presses
- **AND** a retry that fails too keeps the alert and the button, with focus still on "Try again"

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
- **AND** a 401 on any other request of the page goes through the same session-ended flow (web-auth R6)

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
- **AND** the page never loads the whole list at once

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
- **AND** no run shows a row with a missing value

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
- **AND** the name, email, time zone and native language fields are disabled while the request runs

#### Scenario: web-admin-teachers/R2-S6 Network failure on create
- **GIVEN** the create request fails without reaching the backend
- **WHEN** the admin submits the dialog
- **THEN** the dialog stays open with the translated generic error, the entered values stay and the submit button works again
- **AND** focus is on the control that had it when the request started, else on "Create teacher" (web-client/R29-S9)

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
- **AND** while the retry is pending the alert and the "Try again" button stay, and the button is marked `aria-disabled="true"` (not natively disabled), keeps focus and ignores presses
- **AND** a retry that fails too keeps the alert and the button, with focus still on "Try again", not on `<body>`
- **AND** after a successful retry focus is on the language select, unless the person moved focus to another control meanwhile, which then keeps it
- **AND** the language list of "Add student", the course dialogs, the profile form and the join page behaves alike while pending, on a repeated failure and on success; where two selects share one load, focus goes to the instruction language select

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

### Requirement: R6 Search and pager

The page SHALL show a labelled search field with `q` in the URL (a search replaces the entry and drops `page`) and, above and below the table when there are over 20 teachers, a pager with `page` in the URL (a press pushes). Old rows stay with `aria-busy` while loading; a failed change removes them and shows "Try again". The field follows the URL; a pager press cancels a pending search. Focus stays on a named control; each change, Back and Forward included, is announced once (web-client R36).

#### Scenario: web-admin-teachers/R6-S1 The search field is labelled and has an icon
- **GIVEN** the admin opens `/admin`
- **WHEN** the page is loaded
- **THEN** there is a landmark with role `search` holding a text field whose accessible name is "Search by name or email", with no placeholder and `maxLength` 200
- **AND** the label is visible above the field, the search icon is inside the field and decorative, and the typed text does not run under the icon

#### Scenario: web-admin-teachers/R6-S2 Typing searches after a pause
- **GIVEN** the list is shown and a request for the typed text is not yet sent
- **WHEN** the admin types "ann" one character at a time faster than 300 ms apart, then pauses
- **THEN** exactly one list request is sent, with `q=ann` and `page=0`, once the pause passes 300 ms
- **AND** the URL is `?q=ann` and the browser history has no extra entry for it

#### Scenario: web-admin-teachers/R6-S3 Enter searches at once
- **GIVEN** the admin has typed "ann" in the field and the timer has not fired
- **WHEN** the admin presses Enter
- **THEN** a list request with `q=ann` is sent at once, no second request follows when the timer would have fired, and the page did not reload
- **AND** focus is still in the field

#### Scenario: web-admin-teachers/R6-S4 The search is kept in the URL
- **GIVEN** the admin searched "ann", and then opened `/admin?q=ann` again by reloading, and by going Back to it
- **WHEN** the page loads
- **THEN** the field holds "ann", the list request carries `q=ann`, and the rows are those of that search

#### Scenario: web-admin-teachers/R6-S5 The search text is cleaned
- **GIVEN** the admin opens `/admin?q=%20%20`, then `/admin?q=` followed by 250 letters, and then `/admin?q=` followed by 199 letters and an emoji
- **WHEN** the page loads
- **THEN** for the blank value no `q` is sent, the field is empty and the URL has no `q`
- **AND** for the long value the request carries the first 200 characters (UTF-16 units, as the backend counts them), the field holds them and the URL is rewritten with replace, with no error text
- **AND** for the emoji value the cut would fall inside the emoji's surrogate pair, so the request carries the 199 letters only, never half of the emoji and never more than 200 units

#### Scenario: web-admin-teachers/R6-S6 The field stays when there are no teachers or the load fails
- **GIVEN** the backend answers with no items and `total` 0, and in a separate run with a server error
- **WHEN** the admin opens `/admin`
- **THEN** the search field is shown in the "No teachers yet" state and in the error state
- **AND** with no teachers no "No teachers match" text is shown

#### Scenario: web-admin-teachers/R6-S7 A search with no result
- **GIVEN** the list is shown and the backend answers `q=zzz` with no items and `total` 0
- **WHEN** the admin types "zzz"
- **THEN** the list area shows "No teachers match “zzz”." and a secondary "Clear search" button, with no table and no pager, and the heading's count is 0
- **AND** "No teachers yet" is not shown

#### Scenario: web-admin-teachers/R6-S8 Clear search
- **GIVEN** the no-match state for `/admin?q=zzz&page=2`
- **WHEN** the admin presses "Clear search"
- **THEN** the field is empty and has focus, the URL has no `q` and no `page`, and the list of page 1 without a search is loaded
- **AND** the "Clear search" button is gone, and the status region reads "N teachers found" for the whole list when the response arrives

#### Scenario: web-admin-teachers/R6-S9 A search is announced once
- **GIVEN** the page is loaded and the status region is empty
- **WHEN** the admin searches and the response has 3 teachers, and then searches again with no result
- **THEN** the status region reads "3 teachers found", and then "No teachers match the search"
- **AND** it stayed empty after the first load, after a row action and after Try again, and it is not an ancestor of the visible count or the no-match text
- **AND** in Russian the region reads «Найдено 3 учителя» for 3, «Найден 1 учитель» for 1 and «Найдено 5 учителей» for 5
- **AND** two searches in a row with the same result text announce it twice (the region is cleared between them), and a search that fails leaves the region empty

#### Scenario: web-admin-teachers/R6-S10 Old content stays while a new search loads
- **GIVEN** the list is shown and the response to a new search is held
- **WHEN** the admin types a new search text
- **THEN** the previous rows and count stay, the list area has `aria-busy="true"`, and no spinner, loading text or dimming appears
- **AND** when the response arrives the rows and count are replaced and `aria-busy` is removed
- **AND** when the previous state was the no-match text, it stays with its old query and "Clear search" while the response is held, with `aria-busy` on the same area

#### Scenario: web-admin-teachers/R6-S11 A failed search removes the stale rows
- **GIVEN** the list is shown and the next search request fails with a server error
- **WHEN** the admin searches
- **THEN** the old rows and the count are gone, a translated error alert with a secondary "Try again" button is shown, and the field keeps the typed text
- **AND** pressing "Try again" loads the list for that search, and when it succeeds focus is on the search field, not on `<body>`

#### Scenario: web-admin-teachers/R6-S12 Searching does not move focus to the heading
- **GIVEN** the admin has focus in the search field with a list shown
- **WHEN** the admin types a search text and presses Enter
- **THEN** focus stays in the field and the page heading does not take focus

#### Scenario: web-admin-teachers/R6-S13 The search fits a phone screen in both languages
- **GIVEN** `/admin` is shown 360 pixels wide in English and in Russian
- **WHEN** the page is loaded
- **THEN** the label (which may wrap in Russian) sits above a full-width field, and the page has no horizontal scroll
- **AND** with a 200-character search with no result the "No teachers match" text wraps and the page still does not scroll horizontally

#### Scenario: web-admin-teachers/R6-S14 The pager shows the page and is hidden for one page
- **GIVEN** the backend has 45 teachers
- **WHEN** the admin opens `/admin`, and then searches for text with 3 results
- **THEN** with 45 teachers two pagers (above and below the table) read "Page 1 of 3", Previous is disabled and Next is enabled
- **AND** with 3 results no pager is shown and no space is kept for it

#### Scenario: web-admin-teachers/R6-S15 Next shows the next page and the URL follows
- **GIVEN** the backend has 45 teachers and the admin is on page 1
- **WHEN** the admin presses Next in the top pager
- **THEN** a list request with `page=1` and `size=20` is sent, the URL is `?page=2`, the pager text reads "Page 2 of 3" at once, and the old rows stay with `aria-busy="true"` until the response replaces them
- **AND** pressing the browser's Back button shows page 1 again, with the URL without `page`

#### Scenario: web-admin-teachers/R6-S16 The buttons are disabled at the ends and keep focus
- **GIVEN** the admin is on page 2 of 3 and presses Next with the keyboard
- **WHEN** the new page is requested
- **THEN** at once Next is disabled with the pager text "Page 3 of 3", and focus is on Previous of the same pager, not on the page body
- **AND** pressing Previous with the keyboard from page 3 to page 2 leaves focus on Previous, which is still enabled; from page 2 to page 1 Previous is disabled and focus is on Next
- **AND** when the pressed button had no focus (a mouse click in a browser that does not focus a clicked button) nothing moves focus

#### Scenario: web-admin-teachers/R6-S17 A bottom pager press scrolls to the list top
- **GIVEN** the list of 20 rows is scrolled so that the bottom pager is in view and the top is not
- **WHEN** the admin presses Next in the bottom pager
- **THEN** the top of the list is scrolled into view with no animation
- **AND** when the press was made with the keyboard, focus stays on the pressed button

#### Scenario: web-admin-teachers/R6-S18 A page change does not move focus to the heading
- **GIVEN** the admin is on page 1 with focus on Next
- **WHEN** the admin presses Next, and then goes Back
- **THEN** the page heading does not take focus in either step (web-client R36)
- **AND** a navigation to another page path, such as `/profile`, still focuses that page's heading (web-client R36)

#### Scenario: web-admin-teachers/R6-S19 A page change is announced
- **GIVEN** the admin is on page 1 of 5 and the status region is empty
- **WHEN** the admin presses Next and the response arrives
- **THEN** the status region reads "Page 2 of 5", and in Russian «Страница 2 из 5»
- **AND** a row action afterwards leaves the region unchanged

#### Scenario: web-admin-teachers/R6-S20 A new search goes back to page 1
- **GIVEN** the admin is on `/admin?page=3`
- **WHEN** the admin types a search text
- **THEN** the URL is `?q=<text>` with no `page` and the request carries `page=0`

#### Scenario: web-admin-teachers/R6-S21 An invalid page reads as page 1
- **GIVEN** the admin opens `/admin?page=abc`, then `?page=0`, `?page=-1`, `?page=1.5`, `?page=%2B2`, `?page=02`, `?page=%202`, `?page=1e2` and `?page=1234567`
- **WHEN** each page loads
- **THEN** each request carries `page=0`, the URL is rewritten without `page` (replace, so Back does not return to the bad value) and no error text is shown
- **AND** `?page=2` and `?page=999999` are valid and are sent as `page=1` and `page=999998`

#### Scenario: web-admin-teachers/R6-S22 A page past the end goes to the last page
- **GIVEN** the backend has 45 teachers and answers `page=8` with empty items and `total` 45
- **WHEN** the admin opens `/admin?page=9`
- **THEN** "Loading…" is shown and "No teachers" and "No teachers match" are never shown
- **AND** the URL is replaced with `?page=3`, the request for `page=2` is sent and the last page is shown with no message

#### Scenario: web-admin-teachers/R6-S23 A failed page load removes the stale rows
- **GIVEN** the admin is on page 1 and the request for page 2 fails with a server error
- **WHEN** the admin presses Next with the keyboard
- **THEN** the rows and the count are gone, the translated error alert with a secondary "Try again" button is shown, the search field is unchanged, and focus is on "Try again"
- **AND** pressing "Try again" loads page 2, and when it succeeds focus is on the search field, not on `<body>`, unless the admin moved focus to another control meanwhile
- **AND** while that retry is pending the alert and that same button stay, marked `aria-disabled="true"` (not natively disabled), with focus kept and presses ignored
- **AND** a retry that fails too leaves focus on that same button
- **AND** a search, a page change or any other reload started while the alert is shown removes it at once: only a "Try again" press keeps it

#### Scenario: web-admin-teachers/R6-S24 The pager fits a phone screen
- **GIVEN** the backend has 45 teachers and `/admin` is shown 360 pixels wide, in English and in Russian
- **WHEN** the page is loaded
- **THEN** each pager is a full-width row with Previous at the start, the text "Page 1 of 3" centred and Next at the end, each button at least as tall as the control height, and no horizontal scroll

#### Scenario: web-admin-teachers/R6-S25 Back and Forward keep focus in the pager
- **GIVEN** the admin pressed Next to page 2 of 3 and then Next to page 3 with the keyboard, so focus is on Previous of that pager
- **WHEN** the admin goes Back to page 2 with the browser's Back, and then Back to page 1
- **THEN** after the second Back Previous is disabled and focus is on Next of the same pager, not on `<body>`
- **AND** after the first Back focus is still on Previous, which is enabled
- **AND** each Back is announced once after its response: the status region reads "Page 2 of 3" after the first and "Page 1 of 3" after the second (a Back or Forward between searches reads "N teachers found", like a search)

#### Scenario: web-admin-teachers/R6-S26 A pager press or Back during the typing pause wins
- **GIVEN** the backend has 45 teachers, the admin is on page 1, types "ann" in the field and the 300 ms pause has not passed
- **WHEN** the admin presses Next, and in a separate run goes Back (or follows the rail link) instead
- **THEN** after Next the pending search is cancelled, the URL is `?page=2`, the field returns to the URL's `q` (empty) and no request with `q=ann` is sent
- **AND** after Back or the rail link the pending search is cancelled too and the URL is the one navigated to

#### Scenario: web-admin-teachers/R6-S27 The field follows the URL and its own commit leaves it alone
- **GIVEN** the admin searched "ann" and then opened the rail link "Teachers" to `/admin`, and in a separate run typed "ann " and, after the commit, went on typing "smith"
- **WHEN** the location changes
- **THEN** after the rail link or Back to a URL without `q` the field is empty, and after Forward it holds "ann" again
- **AND** the commit of "ann " as `q=ann` does not trim or replace the text in the field, so "ann smith" is kept as typed

#### Scenario: web-admin-teachers/R6-S28 A search equal to the URL does nothing
- **GIVEN** `/admin?q=ann&page=3` is shown
- **WHEN** the admin presses Enter with "ann" in the field, or types a character and deletes it again within the pause
- **THEN** no list request is sent and the URL and the page stay as they are

#### Scenario: web-admin-teachers/R6-S29 A page past the end with no total shows the empty state
- **GIVEN** the backend answers `/admin?page=3&q=zzz` and `/admin?page=3` with empty items and `total` 0
- **WHEN** each page loads
- **THEN** the URL is replaced without `page`, page 1 is requested, and the page shows "No teachers match “zzz”." with "Clear search" for the first and "No teachers yet" for the second

#### Scenario: web-admin-teachers/R6-S30 The pager disappears with a named focus
- **GIVEN** the admin presses Next on page 1 of 2 with the keyboard and the answer for page 2 has empty `items` and a `total` of 20, which fits one page
- **WHEN** the response arrives
- **THEN** "Loading…" replaces the list and both pagers go, and focus is moved to the search field at that moment, not on `<body>`
- **AND** after the replace to page 1 and its response, focus does not move again
- **AND** when the same Next was a mouse or touch press that left focus on `<body>`, focus is not moved to the search field
