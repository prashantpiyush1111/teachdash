# Spec Delta

## MODIFIED Requirements

### Requirement: R1 Course list

The teacher's page `/teacher` SHALL be the Courses page: the `h1` "Courses", the primary "Add course" in the header and the teacher's own courses from `GET /api/teacher/courses` in a named table (Title, Language, Actions), newest first, each title a link to the course page, with a "Rename" row action. It SHALL show all the courses, and loading, empty and error states; a failed load SHALL never show an empty list. It SHALL fit a phone and take its text from the `en` and `ru` resources.

#### Scenario: web-content-structure/R1-S1 Each course is shown with its title and language
- **GIVEN** the backend returns, newest first, the course "English B1" (instruction language `en`, no target language) and the course "Russian for beginners" (instruction language `en`, target language `ru`)
- **WHEN** the teacher opens `/teacher` at 64rem and wider
- **THEN** there is one `h1` "Courses", the primary "Add course" button in the header, and a table named "Courses" with the column headers Title, Language and Actions
- **AND** the rows are in the order returned, "English B1" first, and each title is a link whose accessible name is the title and whose target is `/teacher/courses/` followed by that course's id
- **AND** the first row's Language cell reads "English" and the second row's reads "English" with a second muted line "Target language: Russian"
- **AND** every row has a "Rename" button whose accessible name is "Rename: " followed by the course title
- **AND** the rail item "Courses" has `aria-current="page"`

#### Scenario: web-content-structure/R1-S2 The teacher lands on the Courses page
- **GIVEN** a teacher, an admin and a student, one at a time, with a logged-in session
- **WHEN** each opens `/` and then, as the teacher, `/teacher`
- **THEN** the teacher is shown the Courses page at `/teacher`, with no redirect away from it and with no extra path
- **AND** the admin and the student see no "Courses" item in the rail or the phone tab bar, and a student opening `/teacher` is sent to `/student` as web-auth R2-S4 says

#### Scenario: web-content-structure/R1-S3 No courses yet
- **GIVEN** the backend returns a page with no items and `total` 0
- **WHEN** the teacher opens `/teacher`
- **THEN** the header shows the h1 and the primary "Add course" button, and the page body shows the text "No courses yet. Use the button above to add the first one." (Russian «Курсов пока нет. Добавьте первый курс кнопкой выше.») with no table and no second "Add course" button

#### Scenario: web-content-structure/R1-S4 Loading and a failed load
- **GIVEN** the course request is held, and in a second run it fails with a server error
- **WHEN** the teacher opens `/teacher`
- **THEN** while it is held, the body shows the plain text "Loading…" under the header, which already holds the h1 and "Add course", and no skeleton or spinner
- **AND** in the second run the body shows an alert "The courses could not be loaded." with a separate secondary "Try again" button, the header action stays, and pressing "Try again" loads the list and shows the courses
- **AND** while that retry is pending the alert and the "Try again" button stay, and the button is marked `aria-disabled="true"` (not natively disabled), keeps focus and ignores presses
- **AND** a retry that fails too keeps the alert and the button, with focus still on "Try again"
- **AND** after a successful retry focus is on the h1, not on `<body>`, unless the teacher moved focus to another control meanwhile
- **AND** the courses are loaded with `?page=&size=100`, page by page until there are as many as the response's `total`, and shown in the order received; a response that is not a page `{items, total}` is a failed load

#### Scenario: web-content-structure/R1-S5 The session ends during a request
- **GIVEN** a logged-in teacher on `/teacher`
- **WHEN** the course list request, in one run, and a create or rename request, in another, is answered with 401
- **THEN** in both runs the session-ended flow of web-auth R6 runs and the login page is shown

#### Scenario: web-content-structure/R1-S6 The list fits a 360 px screen
- **GIVEN** the backend returns a course with a 200-letter Cyrillic title without spaces and a course with a short title and a target language, and the UI language is `en` in one run and `ru` in another
- **WHEN** the teacher opens `/teacher` at 360 CSS px
- **THEN** the page has no horizontal scroll, the long title wraps and is never truncated, and each row's "Rename" button is on its own line below the title and language
- **AND** the title bar holds the h1 and the "Add course" button sits under it, and the last row is not hidden by the fixed tab bar
- **AND** long titles wrap and the page has no horizontal scroll

#### Scenario: web-content-structure/R1-S7 Russian actions drop under the title on a narrow main area
- **GIVEN** the UI language is `ru` and the backend returns a course
- **WHEN** the teacher opens `/teacher` at 1024 CSS px and, in a second run, at 1920 CSS px
- **THEN** at 1024 px «Переименовать» sits on its own line directly under the title, starting at the title's left edge
- **AND** at 1920 px it sits beside the title on the same line
- **AND** in both runs the label is not truncated or clipped, and the page has no horizontal scroll

### Requirement: R5 Open a course and list its lessons

`/teacher/courses/{courseId}` SHALL list the lessons from `GET /api/teacher/courses/{courseId}/lessons` by position in a named table (Title, Actions) under the course title `h1`. "Add lesson" SHALL show only once the list loads; a 404 on either request SHALL give not-found. It SHALL show loading, empty and load-failed states and fit a phone. Rail "Courses" SHALL stay current; below 64rem a back button SHALL lead to `/teacher`. Link state titles SHALL count only for their writer.

#### Scenario: web-content-structure/R5-S1 A course title opens the course page
- **GIVEN** a logged-in teacher on `/teacher` with the course "English B1" (id `c1`), at 64rem and wider
- **WHEN** the teacher activates the title link "English B1"
- **THEN** the address is `/teacher/courses/c1`, the one `h1` reads "English B1" and has focus, and the primary "Add lesson" button is in the page header
- **AND** the rail item "Courses" has `aria-current="page"`, and no other page chrome is added

#### Scenario: web-content-structure/R5-S2 Each lesson is shown in order with its position and actions
- **GIVEN** the backend returns, by position, the lessons "Greetings" (position 1), "At the market" (2) and "Past simple" (3) for the course "English B1"
- **WHEN** the teacher opens `/teacher/courses/c1` at 64rem and wider
- **THEN** there is a table named "Lessons" with the column headers Title and Actions, and the rows are in the order returned
- **AND** each row shows its position number in muted text before the title, and the title is a link named by the lesson title to `/teacher/courses/c1/lessons/{lessonId}` that passes the lesson and course titles in the router state
- **AND** each row has, in this order, the word buttons "Rename", "Up", "Down" and "Delete", whose accessible names are "Rename: ", "Up: ", "Down: " and "Delete: " followed by the lesson title
- **AND** the position numbers are not part of the buttons' names and the page shows no lesson count beside the title

#### Scenario: web-content-structure/R5-S3 The title is shown at once on a deep link
- **GIVEN** the course request and the lesson request are held
- **WHEN** the teacher opens `/teacher/courses/c1` by typing the address, and in a second run opens it from the title link "English B1"
- **THEN** while held, the `h1` reads "Course" in the first run and "English B1" in the second, and "Loading…" is the only body text under the header, which holds no "Add lesson" button yet
- **AND** once `GET /api/teacher/courses/c1` answers, the `h1` reads the course title in both runs

#### Scenario: web-content-structure/R5-S4 A course without lessons
- **GIVEN** the backend returns an empty lesson list
- **WHEN** the teacher opens the course page
- **THEN** the header shows the `h1` and "Add lesson", and the body shows the text "No lessons yet. Use the button above to add the first one." (Russian «Уроков пока нет. Добавьте первый урок кнопкой выше.») with no table and no second "Add lesson" button

#### Scenario: web-content-structure/R5-S5 A failed load can be retried
- **GIVEN** the lesson request fails with a server error, and in a second run the course request fails with a server error and the lesson request succeeds
- **WHEN** the teacher opens the course page, by the title link "English B1" in one check of each run and by typing the address in another
- **THEN** in the first run the `h1` reads the course title
- **AND** in the second run the `h1` reads "English B1" when opened by the link and "Course" when typed
- **AND** in both runs an alert "The lessons could not be loaded." with a separate secondary "Try again" button is shown under the header, and there is no "Add lesson" button and no table
- **AND** after the backend recovers, pressing "Try again" loads the course and the lessons, shows the table and the "Add lesson" button
- **AND** while that retry is pending the alert and the "Try again" button stay, and the button is marked `aria-disabled="true"` (not natively disabled), keeps focus and ignores presses
- **AND** a retry that fails too keeps the alert and the button, with focus still on "Try again"
- **AND** after a successful retry focus is on "Add lesson", not on `<body>`, unless the teacher moved focus to another control meanwhile
- **AND** when the reload after a lesson move or delete fails, and a lesson is created or renamed while its retry is pending, the late answer of that retry is ignored, the alert and the "Try again" button stay, the button is not marked `aria-disabled`, and pressing it sends the requests

#### Scenario: web-content-structure/R5-S6 An unknown or foreign course is not found
- **GIVEN** the backend answers `GET /api/teacher/courses/{id}` and the lesson request with 404 `NOT_FOUND` for the id of another teacher's course, in a second run for the id `not-a-uuid`, in a third run only the course request with 404 and the lesson request with 200, and in a fourth run only the lesson request with 404 and the course request with 200
- **WHEN** the teacher opens `/teacher/courses/` followed by that id
- **THEN** in every run the `h1` reads "Course", the page shows the message "This course could not be found. Go back to your courses and pick another one." and a link "Go to courses" to `/teacher`, and shows no "Add lesson" button, no table and no data of the course, even when the other request succeeded
- **AND** the runs look the same and pressing the link opens `/teacher` and focuses its `h1`

#### Scenario: web-content-structure/R5-S7 The session ends during a request
- **GIVEN** a logged-in teacher
- **WHEN** the course request, the lesson list request, a create, rename, move or delete request is answered with 401, one per run
- **THEN** in every run the session-ended flow of web-auth R6 runs and the login page is shown

#### Scenario: web-content-structure/R5-S8 The rail stays on Courses and the phone has a way back
- **GIVEN** a logged-in teacher on the course page, in a run at 64rem and wider and in a run at 360 CSS px
- **WHEN** the page is shown, and in the phone run the teacher activates the back button
- **THEN** at 64rem and wider the rail item "Courses" has `aria-current="page"` and there is no back button
- **AND** at 360 px the title bar shows a back button named "Back: Courses", the muted parent line "Courses" and the `h1` with the course title, and the fixed tab bar's "Courses" item has `aria-current="page"`
- **AND** the back button opens `/teacher`, whose `h1` "Courses" takes focus

#### Scenario: web-content-structure/R5-S9 The page fits a 360 px screen
- **GIVEN** a course with a 200-letter Cyrillic lesson title without spaces and a lesson with a short title, and the UI language is `en` in one run and `ru` in another
- **WHEN** the teacher opens the course page at 360 CSS px
- **THEN** the page has no horizontal scroll, the long title wraps and is never truncated, and each row's four word buttons are on their own line below the number and the title, wrapping to a second line when they do not fit
- **AND** "Add lesson" sits under the title bar and the last row is not hidden by the fixed tab bar
- **AND** the position number sits beside the first line of the title and a wrapped title continues under the title, not under the number

#### Scenario: web-content-structure/R5-S10 A title written for another account is not shown
- **GIVEN** teacher B is logged in in a tab whose history entry `/teacher/courses/c1` holds the link state written when teacher A activated the title link "English B1", in a second run link state with that title and no user id, and the course request and the lesson request are held
- **WHEN** teacher B goes Back to that entry
- **THEN** while held, in both runs, the `h1` reads "Course" and "English B1" is nowhere on the page
- **AND** once both requests answer 404 `NOT_FOUND` the page shows the not-found state of R5-S6
- **AND** for teacher A, going Back to the entry A wrote, or reloading it, shows "English B1" in the `h1` while the requests are held

### Requirement: R7 Move and delete lessons

"Up" and "Down" SHALL move a lesson one position with `PATCH` on its `/position`, then reload the list while the rows stay on screen. Until the reload answers, other row actions and "Add lesson" SHALL be ignored. "Up" SHALL be disabled on the first row and "Down" on the last. "Delete" SHALL open a confirmation dialog with the safe choice first and send `DELETE` only on confirmation. Focus SHALL never fall to `<body>` after an action.

#### Scenario: web-content-structure/R7-S1 The first row cannot move up and the last cannot move down
- **GIVEN** a course with three lessons, in a second run with one lesson
- **WHEN** the teacher opens the course page
- **THEN** with three lessons the first row's "Up" and the last row's "Down" are disabled and the other move buttons are enabled
- **AND** with one lesson both "Up" and "Down" are disabled
- **AND** a disabled button is skipped by Tab and shown at reduced opacity

#### Scenario: web-content-structure/R7-S2 A lesson moves down by one position
- **GIVEN** the list holds "Greetings" (1), "At the market" (2) and "Past simple" (3), and the backend answers the position request with 200
- **WHEN** the teacher presses "Down" on "At the market"
- **THEN** the request body is `{"position": 3}`, the list is requested again and shows "Greetings", "Past simple", "At the market" with the position numbers 1, 2, 3
- **AND** the status "“At the market” moved to position 3 of 3." is shown above the table with `role="status"`
- **AND** focus is on the "Down" button of the moved lesson, or on its "Up" button when "Down" is now disabled

#### Scenario: web-content-structure/R7-S3 A lesson moves up and focus follows the enabled button
- **GIVEN** the list holds "Greetings" (1) and "At the market" (2)
- **WHEN** the teacher presses "Up" on "At the market"
- **THEN** the request body is `{"position": 1}` and the list shows "At the market" first, and its "Up" button is now disabled
- **AND** the status "“At the market” moved to position 1 of 2." is shown, and focus is on that row's "Down" button, not on `<body>`

#### Scenario: web-content-structure/R7-S4 Repeated presses while a move runs are ignored
- **GIVEN** the position request is held
- **WHEN** the teacher presses "Down" on a row and then presses it or any other move button again, and activates "Rename" or "Delete" of any row and "Add lesson"
- **THEN** only one position request is sent, and the buttons are not disabled while the request runs
- **AND** no dialog opens while the move runs and no other request is sent
- **AND** after the position answer the list is requested again, and presses on any row action or "Add lesson" are still ignored until that reload answers, whether it succeeds or fails
- **AND** after the reload answers the list and the status are updated once, focus is set as the move rules say, and row actions work again

#### Scenario: web-content-structure/R7-S5 A failed move shows an alert and reloads the list
- **GIVEN** the backend answers the position request with status 500, and in a second run with 404 `NOT_FOUND`
- **WHEN** the teacher presses "Down" on a row
- **THEN** in the first run the translated generic error is shown above the table as an alert, the list is requested again, and focus stays on the pressed button
- **AND** in the second run the message "This lesson no longer exists. The list has been updated." is shown as an alert, the reloaded list no longer holds that lesson, and focus is on the "Rename" button of the next lesson, else the previous one, else on "Add lesson"

#### Scenario: web-content-structure/R7-S6 The delete dialog asks first and puts the safe choice first
- **GIVEN** the list holds "Past simple"
- **WHEN** the teacher presses the "Delete" button of "Past simple"
- **THEN** a dialog titled "Delete “Past simple”?" opens with the text "The lesson and everything in it are deleted. This cannot be undone." and the buttons "Keep lesson" (secondary) and then "Delete lesson" (danger), and focus is on "Keep lesson"
- **AND** no `DELETE` is sent, and on a screen below 64rem the buttons are stacked with "Keep lesson" first

#### Scenario: web-content-structure/R7-S7 Keeping the lesson closes the dialog without a request
- **GIVEN** the delete dialog is open
- **WHEN** the teacher presses "Keep lesson", and in a second run presses Escape
- **THEN** in both runs the dialog closes, no `DELETE` is sent, the list is unchanged, and focus is on the "Delete" button that opened it

#### Scenario: web-content-structure/R7-S8 A deleted lesson is removed and focus moves on
- **GIVEN** the list holds "Greetings" (1), "At the market" (2) and "Past simple" (3), and the backend answers the delete request with 204
- **WHEN** the teacher deletes "At the market"
- **THEN** the delete request is `DELETE /api/teacher/courses/c1/lessons/{id}`, the dialog closes, the row "At the market" is removed at once, "Greetings" (1) and "Past simple" (2) are shown with the status "Lesson “At the market” deleted.", and the list is then requested again and shows the same rows
- **AND** focus is on the "Rename" button of "Past simple", the lesson that took its place
- **AND** after deleting the last row, focus is on the "Rename" button of the lesson before it, and after deleting the only lesson, focus is on the "Add lesson" button and the empty text is shown

#### Scenario: web-content-structure/R7-S9 The delete dialog is locked while the request runs and failures stay in it
- **GIVEN** the delete request is held, and in a second run it fails with status 500
- **WHEN** the teacher presses "Delete lesson"
- **THEN** while held, "Delete lesson" is disabled, reads "Deleting…", has `aria-busy="true"` and keeps its width, "Keep lesson" and the close control are disabled and Escape does nothing
- **AND** in the second run the generic error banner is shown in the dialog, the dialog stays open, the list is unchanged and no status is shown above the table

#### Scenario: web-content-structure/R7-S10 A lesson that is already gone
- **GIVEN** the backend answers the delete request with status 404 and code `NOT_FOUND`
- **WHEN** the teacher confirms the deletion
- **THEN** the dialog closes, the row is gone after the list is requested again, and the message "This lesson no longer exists. The list has been updated." is shown above the table as an alert
- **AND** focus is on the "Rename" button of the next lesson, else the previous one, else "Add lesson"

#### Scenario: web-content-structure/R7-S11 A failed reload keeps the rows and focus
- **GIVEN** the list holds "Greetings" (1), "At the market" (2) and "Past simple" (3), the move or delete request is answered with success, and the following list request fails with status 500
- **WHEN** the teacher presses "Down" on "At the market", and in a second run deletes "At the market"
- **THEN** in the move run the rows that were on screen stay in place; in the delete run the deleted row is already removed and the remaining rows stay, with the status "Lesson “At the market” deleted." shown at once, replaced by the alert below when the reload fails; in both runs the table is not replaced by "Loading…", and an alert "The lessons could not be loaded." with a "Try again" button is shown above the table
- **AND** after the move focus is on the pressed row's "Down" button, or on its "Up" button when "Down" is disabled
- **AND** after the delete focus is on the "Rename" button of the lesson that was next, else the previous one, else "Add lesson", chosen on the local list, and never on `<body>`
- **AND** pressing "Try again" loads the list and replaces the rows
- **AND** while that retry is pending the alert and the "Try again" button stay, and the button is marked `aria-disabled="true"` (not natively disabled), keeps focus and ignores presses
- **AND** a retry that fails too keeps the alert and the button, with focus still on "Try again"
- **AND** after a successful retry focus is on "Add lesson", not on `<body>`, unless the teacher moved focus to another control meanwhile
