# Spec Delta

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
- **THEN** in both runs the translated "created" or "off" message is a status inside the box that appears
- **AND** focus is on the link field or on "Create link"
- **AND** like this one, a message that arrives with its page, dialog body or block, or that replaces an alert, needs no status region there before it

#### Scenario: web-client/R31-S12 A retry banner fills its column
- **GIVEN** at 1280 and at 360 CSS px, in separate runs: `/teacher`, `/teacher/courses/c1` and `/student/courses/c1` with a failed load; the join-link panel whose link fails to load; and two stacked banners: a success banner over a failed list reload on `/teacher`, and a failed row action over a failed list reload on `/teacher/students`
- **WHEN** the failures are shown
- **THEN** each error banner with a "Try again" is as wide as its column, and two stacked banners have the same width and left edge
- **AND** in the join-link panel the banner is as wide as the panel's content
- **AND** "Try again" is below its banner, at the banner's left edge and at its own width, not stretched
- **AND** the page has no horizontal scroll

### Requirement: R42 Page header

The page header SHALL show title and muted count left, action right, capped to list width. The title SHALL be the page's `h1` (`tabindex="-1"`), the count separate. Below 64rem the `h1` has its own line, then count and action (wrapping under), with `--space-group` inline padding. From 64rem: one row if all fit, else count and action together below the title, action not narrowed. No outer margin. With `reserveCount`, below 64rem the count's line is kept while the count can still come (R42-S5).

#### Scenario: web-client/R42-S1 The header renders the h1, the count beside it and the action
- **GIVEN** a page header with a title, a count text and an action button, in a unit test
- **WHEN** it is rendered
- **THEN** there is one `h1` with `tabindex="-1"` and the title as its accessible name, which does not contain the count text
- **AND** the count text is in a separate element after the `h1`, and the action is a button that is the last item in the header

#### Scenario: web-client/R42-S2 On wide screens the header lines up with the table and is capped
- **GIVEN** the page header above the table in a browser fixture whose main column is offset by the rail width, in separate runs at 1280 px and at 1920 px, and in a further run at 1024 px with a title that leaves less than the action's own width beside it and still fits on one line
- **WHEN** it is rendered
- **THEN** in the 1280 and 1920 runs the title and the count are on one line at the left, and the action is at the right end of the capped header, vertically centred with the title
- **AND** the title's left edge equals the table's first content edge
- **AND** the header's right edge is at most 72rem from its left edge, and at 1920 px it is left-aligned beside the rail
- **AND** in the 1280 and 1920 runs the count is muted, in base-size type, and aligned to the title's baseline
- **AND** in the 1024 px run the count and the action are below the title with a gap, the action is at the right end of the header, and its label is on one line

#### Scenario: web-client/R42-S3 Below 64rem the header keeps the h1 and the action wraps
- **GIVEN** the page header above the table in a browser fixture at 360 CSS px with a long action label, in English and in Russian, and with a short action, and a run at 600 CSS px
- **WHEN** it is rendered
- **THEN** the `h1` is rendered and visible and its box bottom is above the count's box top (the `h1` is on its own line)
- **AND** with a short action the action's box top is above the count's box bottom (the action is on the count's line, after it), and with the long action the action's box top is at or below the count's box bottom (it wrapped under the count)
- **AND** the header's left content edge equals the table rows' text left edge at 360 and at 600 px, both being `--space-group` from the main column's edge
- **AND** the document has no horizontal scroll

#### Scenario: web-client/R42-S4 A title without the new option keeps its bottom margin
- **GIVEN** a title rendered without the option that drops its margin, and the title inside the page header, in a browser fixture
- **WHEN** their computed styles are read
- **THEN** the plain title's bottom margin equals the block space token
- **AND** the title inside the page header has no bottom margin
- **AND** the page header itself has a computed bottom margin of 0 and a bottom padding equal to the block space token

#### Scenario: web-client/R42-S5 The count's line is kept while the count can still come
- **GIVEN** at 360 CSS px, in English and in Russian, `/admin/teachers/<id>` and `/teacher/students` with the list request held and then answered with 12 students, and in further runs answered with status 500 and then, on "Try again", with the list; and at 1280 px the same pages
- **WHEN** the header is measured before and after each answer
- **THEN** below 64rem the header has the same height while loading, on the load error and with the count, so what is under it does not move when the count arrives
- **AND** while the count is not there the kept line shows no text and adds nothing to the header's accessible content, and the header's action, where there is one, stays usable
- **AND** on `/admin/teachers/<id>` answered 404 no line is kept for the count
- **AND** from 64rem no line is added: the header's height while loading equals its height with the count, within 1 px
