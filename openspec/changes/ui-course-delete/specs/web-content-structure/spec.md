# Spec Delta

## ADDED Requirements

### Requirement: R22 Delete a course from the list

Each row of the course list (R1) SHALL have a "Delete" action after "Rename". It SHALL open a confirmation dialog with the safe choice first and focused and the only danger button after it, and SHALL send `DELETE /api/teacher/courses/{courseId}` only on confirmation, once. While the request runs the dialog SHALL be locked. Closing it without confirming SHALL send nothing and return focus to the row's "Delete".

#### Scenario: web-content-structure/R22-S1 Every row has Delete after Rename
- **GIVEN** the backend returns the courses "English B1" and "Reading club"
- **WHEN** the teacher opens `/teacher`
- **THEN** each row has, in this order, the buttons "Rename" and "Delete", each with an icon and its word, with the accessible names "Rename: " and "Delete: " followed by the course title
- **AND** "Delete" has the same quiet look as "Rename" and no danger colour

#### Scenario: web-content-structure/R22-S2 The dialog states what is lost and puts the safe choice first
- **GIVEN** the list holds "English B1"
- **WHEN** the teacher presses "Delete" of "English B1"
- **THEN** a dialog titled "Delete “English B1”?" opens with the text "The course and everything in it are deleted, including students’ answers. Every student assigned to it loses access. This cannot be undone.", the count line of R23, and the buttons "Keep course" (secondary) and then "Delete course" (danger)
- **AND** focus is on "Keep course", "Delete course" is the only danger-coloured element of the dialog, and no `DELETE` is sent

#### Scenario: web-content-structure/R22-S3 Keeping the course closes the dialog without a request
- **GIVEN** the delete dialog of "Reading club" is open
- **WHEN** the teacher presses "Keep course", in a second run presses Escape and in a third run presses the close button
- **THEN** in every run the dialog closes, no `DELETE` is sent, the list is unchanged and focus is on the "Delete" button of "Reading club"

#### Scenario: web-content-structure/R22-S4 Confirming sends one request and locks the dialog
- **GIVEN** the delete dialog of the course with id `c1` is open and the `DELETE` request is held
- **WHEN** the teacher presses "Delete course" twice in a row
- **THEN** exactly one `DELETE /api/teacher/courses/c1` is sent
- **AND** the danger button is disabled, reads "Deleting…" and has `aria-busy="true"`, "Keep course" and the close button are disabled, and Escape does not close the dialog

### Requirement: R23 The course delete dialog shows the affected students

The course delete dialog SHALL read `GET /api/teacher/courses/{courseId}/delete-impact` on every open and show it in the count line of R13: a sentence for n ≥ 1 that names students with an open lesson, nothing for n = 0, and the loading and failure lines of R13. The count SHALL never disable "Delete course". Timing SHALL follow R14, and 404 and 401 SHALL follow R15, with the course gone path of R24.

#### Scenario: web-content-structure/R23-S1 The count is read on every open
- **GIVEN** every count request is held
- **WHEN** the teacher opens the delete dialog of the course `c1`, closes it with "Keep course" and opens it again
- **THEN** each open sends one `GET /api/teacher/courses/c1/delete-impact`, and the first read is aborted when its dialog closes
- **AND** each time the line reads "Counting students…" in a polite status region after the body text, "Delete course" is enabled and focus is on "Keep course"

#### Scenario: web-content-structure/R23-S2 One and several students
- **GIVEN** UI language `en` and the count answered 200 with 1, in a second run with 3
- **WHEN** the teacher opens the course delete dialog
- **THEN** the line reads "1 student with an open lesson loses access to this course." and in the second run "3 students with an open lesson lose access to this course.", with the number and the noun joined by U+00A0
- **AND** the line is announced by its polite status region, focus stays on "Keep course" and "Delete course" is enabled

#### Scenario: web-content-structure/R23-S3 No student with an open lesson
- **GIVEN** the count answered 200 with 0
- **WHEN** the teacher opens the course delete dialog
- **THEN** once the answer arrives no count line and no empty paragraph is shown
- **AND** the body text still says that every student assigned to the course loses access, and "Delete course" is enabled

#### Scenario: web-content-structure/R23-S4 A failed count does not block the delete
- **GIVEN** the count request answered 500, in a second run a network failure, and in a third run 200 with `{}`
- **WHEN** the teacher opens the course delete dialog
- **THEN** the line reads "Could not count the students who see this.", with no alert, and no second count request is sent while the dialog stays open
- **AND** "Delete course" is enabled and confirming sends one `DELETE`

#### Scenario: web-content-structure/R23-S5 A count answered 404 means the course is already gone
- **GIVEN** the list holds "English B1" and "Reading club", and "English B1" was deleted in another tab, so its count answers 404 `NOT_FOUND`
- **WHEN** the teacher presses "Delete" of "English B1"
- **THEN** no `DELETE` is sent, the dialog closes and the gone path of R24-S3 runs once

#### Scenario: web-content-structure/R23-S6 The session ends during the count read
- **GIVEN** a logged-in teacher and the count request answered 401
- **WHEN** the teacher opens the course delete dialog
- **THEN** the session-ended flow of web-auth R6 runs, no `DELETE` is sent, and the line is never replaced by the failure line

#### Scenario: web-content-structure/R23-S7 A count that answers while the delete runs
- **GIVEN** the count request and the delete request are held
- **WHEN** the teacher presses "Delete course", the count answers 200 with 3, and the delete then answers 204, in a second run 500; in a third run the count answers 404 and the delete then answers 500; in a fourth run the count answers 404 and the delete then answers 404
- **THEN** while the delete runs the line still reads "Counting students…"
- **AND** in the first run the delete's success of R24 runs and the count is shown nowhere; in the second the dialog stays open and the line reads the sentence for 3; in the third the gone path of R24-S3 runs once after the delete's failure; in the fourth it runs once

#### Scenario: web-content-structure/R23-S8 A count that answers after the dialog closed is dropped
- **GIVEN** the count request of "English B1" is held, and the teacher closes its delete dialog and opens the one of "Reading club", whose count is held too
- **WHEN** the first count answers 200 with 3, in a second run 404
- **THEN** the dialog of "Reading club" still reads "Counting students…", nothing is removed from the list and no message is shown

#### Scenario: web-content-structure/R23-S9 The buttons do not move when the count arrives
- **GIVEN** the count request held, UI language `en` and in a second run `ru`, at 1280 CSS px and at 360 CSS px
- **WHEN** the course delete dialog is open and the count then answers 3, in other runs 0 and a failure
- **THEN** "Keep course" and "Delete course" stay where they were while the line read "Counting students…"

### Requirement: R24 After a course delete

On success, and on 404, the dialog SHALL close, the row SHALL leave the list without a new list read, and focus SHALL move to the next row's "Rename", else the previous row's, else "Add course", never `<body>`. A success SHALL be a status, a 404 an alert. Any other failure SHALL keep the dialog open with its banner and focus on "Keep course". After a course create, rename or delete, a list read in flight MUST NOT undo that change or leave "Try again" busy.

#### Scenario: web-content-structure/R24-S1 A deleted course leaves the list and focus moves to the next row
- **GIVEN** the list holds "Grammar", "English B1" and "Reading club", and the backend answers the delete request with 204
- **WHEN** the teacher deletes "English B1"
- **THEN** the dialog closes, the row "English B1" is removed, the other rows keep their order, and `GET /api/teacher/courses` is not sent again
- **AND** the status "Course “English B1” deleted." is shown above the table and focus is on the "Rename" button of "Reading club"

#### Scenario: web-content-structure/R24-S2 Deleting the last row or the only course
- **GIVEN** the list holds "English B1" and "Reading club", and the delete requests answer 204
- **WHEN** the teacher deletes "Reading club" and then "English B1"
- **THEN** after the first delete focus is on the "Rename" button of "English B1"
- **AND** after the second the table is gone, the text "No courses yet. Use the button above to add the first one." is shown with the status "Course “English B1” deleted.", and focus is on "Add course"

#### Scenario: web-content-structure/R24-S3 A course that is already gone
- **GIVEN** the list holds "Grammar", "English B1" and "Reading club", and the delete of "English B1" answers 404 `NOT_FOUND`
- **WHEN** the teacher confirms the delete
- **THEN** the dialog closes, the row "English B1" is removed with no new list read, and the alert "This course no longer exists. The list has been updated." is shown above the table, with no success status
- **AND** focus is on the "Rename" button of "Reading club", by the rule of R24-S1 and R24-S2

#### Scenario: web-content-structure/R24-S4 Other failures stay in the dialog and can be retried
- **GIVEN** the delete request answers 500, in other runs 403 `FORBIDDEN` with the teacher's role unchanged (web-auth R2), 403 `CSRF_INVALID` and a network failure
- **WHEN** the teacher presses "Delete course"
- **THEN** the dialog stays open with the translated error banner of that failure, focus is on "Keep course", the buttons are enabled again, the list is unchanged and no message is shown above the table
- **AND** pressing "Delete course" again sends a second `DELETE` and no second count request, and a 204 then runs the success of R24-S1

#### Scenario: web-content-structure/R24-S5 The session ends during the delete
- **GIVEN** a logged-in teacher and the delete request answered 401
- **WHEN** the teacher presses "Delete course"
- **THEN** the session-ended flow of web-auth R6 runs and the login page is shown

#### Scenario: web-content-structure/R24-S6 A list read in flight does not undo the change
- **GIVEN** the list is shown and the list read sent by an interface language switch is held
- **WHEN** the teacher deletes a course and the held read then answers with the old list, in a second run the delete answers 404
- **THEN** the deleted row does not come back
- **AND** in a further run the held read answers with the old list while the `DELETE` is still held, and the delete then answers 204: the deleted row is not in the list
- **AND** in a third run, where the re-read after a language switch failed and its "Try again" is pending, the delete removes the row, the alert and "Try again" stay, the button is not `aria-disabled`, and pressing it sends the list request again
- **AND** when the retry that was pending during that delete then answers with the old list, the answer is ignored and the row does not come back
- **AND** in further runs, a course added or renamed while that retry is pending leaves "Try again" the same way, not `aria-disabled` and working

#### Scenario: web-content-structure/R24-S7 The message is replaced by the next action
- **GIVEN** the status "Course “Reading club” deleted." is shown, in a second run the alert that a course no longer exists
- **WHEN** the teacher presses "Add course", in other runs "Rename" or "Delete" of a row
- **THEN** the earlier message is gone
- **AND** after a later successful delete the only message above the table is the status of that delete

#### Scenario: web-content-structure/R24-S8 Leaving the page while the delete runs
- **GIVEN** the teacher came to `/teacher` from `/profile` and the delete request is held
- **WHEN** the teacher presses "Delete course", goes back with the browser, and the request then answers 204, in a second run 500
- **THEN** the profile page shows no dialog, message or error from the delete and its focus is not moved
- **AND** opening `/teacher` again reads the list from the backend and shows what it returns

### Requirement: R25 Course delete in Russian, on phones and by keyboard

With the UI language `ru` the row action, the dialog and its messages SHALL show Russian text that follows `design-code.md` "Copy and languages". The rows and the dialog SHALL fit 360 CSS px and 200% zoom in both languages with no label cut and no horizontal scroll. The whole delete SHALL work by keyboard, and its results SHALL be announced by a status region or an alert.

#### Scenario: web-content-structure/R25-S1 The delete reads in Russian
- **GIVEN** the UI language is `ru` and the list holds the course "Чтение"
- **WHEN** the teacher opens its delete dialog, confirms with the request held and then answered 204, and in a second run answered 404
- **THEN** the row button reads «Удалить» with the accessible name «Удалить: Чтение», the dialog is titled «Удалить «Чтение»?» with the text «Курс и всё его содержимое будут удалены, в том числе ответы учеников. Все ученики, которым он назначен, потеряют к нему доступ. Это действие нельзя отменить.», and the buttons read «Оставить курс», «Удалить курс» and, while busy, «Удаление…»
- **AND** the success reads «Курс «Чтение» удалён.», the gone alert «Этого курса больше нет. Список обновлён.», every one-letter word is followed by U+00A0, and no text is English

#### Scenario: web-content-structure/R25-S2 The Russian plural forms
- **GIVEN** UI language `ru` and the count answered 200 with 1, 2, 5, 11 and 21, one per run
- **WHEN** the teacher opens the course delete dialog
- **THEN** for 1 and 21 the line reads «N ученик с открытым уроком потеряет доступ к курсу.», for 2 «2 ученика с открытым уроком потеряют доступ к курсу.», and for 5 and 11 «N учеников с открытым уроком потеряют доступ к курсу.», where N is the count
- **AND** the number and the noun are joined by U+00A0

#### Scenario: web-content-structure/R25-S3 A phone in both languages
- **GIVEN** the UI language is `en` in one run and `ru` in another, at 360 CSS px, a course with a 200-letter Cyrillic title without spaces, and its count answered 5
- **WHEN** the teacher opens `/teacher` and then that course's delete dialog
- **THEN** the page has no horizontal scroll, the title wraps, and both row buttons are reachable with their labels not cut
- **AND** the dialog fits the screen and scrolls inside itself when taller than it, the title is not truncated, and the buttons are stacked with "Keep course" first

#### Scenario: web-content-structure/R25-S4 200% zoom
- **GIVEN** the same courses and count, in both languages, at 1280x800 with 200% zoom (640x400 CSS px)
- **WHEN** the teacher opens `/teacher` and then the delete dialog of the long title
- **THEN** there is no horizontal scroll, both row buttons are reachable with their labels not cut, and the dialog scrolls inside itself so that both its buttons can be reached, "Keep course" above "Delete course"

#### Scenario: web-content-structure/R25-S5 Russian actions on a narrow main area
- **GIVEN** the UI language is `ru` and the backend returns a course
- **WHEN** the teacher opens `/teacher` at 1024 CSS px and, in a second run, at 1920 CSS px
- **THEN** at 1024 px «Переименовать» and «Удалить» are on one line under the title, starting at the title's left edge, and at 1920 px they are beside it
- **AND** neither label is cut and the page has no horizontal scroll

#### Scenario: web-content-structure/R25-S6 The delete by keyboard
- **GIVEN** a teacher on `/teacher` with two courses, the delete answered 204
- **WHEN** the teacher tabs to the first row, opens "Delete" with Enter, presses Escape, opens it again, tabs to "Delete course" and presses Enter
- **THEN** the Tab order in a row is the title link, "Rename", "Delete"; focus is on "Keep course" when the dialog opens, does not leave the dialog by Tab, and returns to "Delete" after Escape
- **AND** after the delete focus is on the "Rename" button of the other course, with a visible focus ring

#### Scenario: web-content-structure/R25-S7 The results are announced
- **GIVEN** the list holds three courses
- **WHEN** one delete succeeds, another answers 404, and a third fails with 500
- **THEN** the success message is in an element with `role="status"`, the gone message in an element with `role="alert"`, and the failure banner in the dialog has `role="alert"`
- **AND** each message carries an icon and words, not colour alone
