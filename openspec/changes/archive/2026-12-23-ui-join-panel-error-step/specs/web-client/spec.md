## MODIFIED Requirements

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
- **THEN** in both runs the translated "created" or "off" message is a status in the box that is already there
- **AND** focus is on the link field or on "Create link"
- **AND** a message that arrives with its page, dialog body or block, or that replaces an alert, needs no status region there before it

#### Scenario: web-client/R31-S12 A retry banner fills its column
- **GIVEN** at 1280 and at 360 CSS px, in separate runs: `/teacher`, `/teacher/courses/c1` and `/student/courses/c1` with a failed load; the join-link panel whose link fails to load; and two stacked banners: a success banner over a failed list reload on `/teacher`, and a failed row action over a failed list reload on `/teacher/students`
- **WHEN** the failures are shown
- **THEN** each error banner with a "Try again" is as wide as its column, and two stacked banners have the same width and left edge
- **AND** in the join-link panel the banner is as wide as the panel's content
- **AND** "Try again" is below its banner, at the banner's left edge and at its own width, not stretched
- **AND** the page has no horizontal scroll
