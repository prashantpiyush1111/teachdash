# Spec Delta

## ADDED Requirements

### Requirement: R49 Link state counts only for the user who wrote it

The state a link passes to the student's lessons page, the results page, the lesson preview, the student's course page and the student's lesson page SHALL count only for the signed-in user who wrote it. Every link to these pages SHALL add that user's id, as the key `userId`, to the keys other scenarios list. A page SHALL take no name or title from a state of another user or with no user id: it reads the page as opened with none, and passes none on.

#### Scenario: web-client/R49-S1 Back after another teacher logs in shows nothing of the first teacher
- **GIVEN** (Playwright against the real backend, one tab, UI language `en`, at 64rem and wider and in a second run at 360 CSS px) teacher A's course "English B1" with the assigned student "Anna Smith" and the lesson "Greetings", and teacher B who owns none of them. A opens Anna Smith's lessons page from the course page, activates "Results: Greetings", goes to Courses (rail or tab bar) and logs out; B logs in on the login page that shows
- **WHEN** B presses the browser's Back button to the results page, and then Back again to the student's lessons page, each time with the page's requests held (`page.route`) and then released to the backend, which answers 404
- **THEN** on the results page, while held and after the answer, the `h1` reads "Results"; at 64rem and wider the back link reads "Back: Lessons", and below it the parent line reads "Lessons" and the back button is named "Back: Lessons"; after the answer the alert reads "These results are not available. The student may have been unassigned or the lesson removed." with the link "Go to the course"
- **AND** on the student's lessons page, while held and after the answer, the `h1` reads "Lessons"; at 64rem and wider there is no back link, and below it the parent line reads "Course" and the back button is named "Back: Course"; after the answer the alert reads "This student is no longer assigned to this course." with the link "Go to the course"
- **AND** at every one of these points the texts "Anna Smith", "Greetings" and "English B1" are nowhere in the page: not in visible or hidden text, not in an accessible name, not in an `alert` or `status` region and not in the document title, which stays "teachdash"

#### Scenario: web-client/R49-S2 A teacher's page takes nothing from another user's state or a state without a user id
- **GIVEN** (Vitest, below 64rem) for each of the student's lessons page, the results page and the lesson preview, the state that the real link wrote while teacher A was signed in, with the page's requests held, UI language `en`
- **WHEN** the page is mounted with that state while teacher B is signed in, and the requests then answer 404; and in a second run it is mounted with the same state without the key `userId` for B's own data, and the requests answer 200
- **THEN** in both runs, while the requests are held, no name or title of the state is shown: the student's lessons page reads "Lessons" with the back button "Back: Course" below 64rem and requests the course's students; the results page reads "Results" with "Back: Lessons"; the preview reads "Lesson" with "Back: Lesson" and, below 64rem, the parent line "Course"
- **AND** after the 404 each page shows its not-found state with the same generic `h1`, back link and parent line
- **AND** after the 200 the student's lessons page shows the name from the students list and the preview the titles from its own reads, while the results page, which has no lookup, keeps "Results" and "Back: Lessons"

#### Scenario: web-client/R49-S3 A student's page takes nothing from another user's state or a state without a user id
- **GIVEN** (Vitest, below 64rem) for each of the student's course page and lesson page, the state that the real link wrote while student A was signed in, with the titles "Old course title" and "Old lesson title", which the backend no longer holds, and the page's requests held, UI language `en`
- **WHEN** the page is mounted with that state while student B is signed in, and the requests then answer 404; and in a second run it is mounted with the same state without the key `userId` for B's own data, and the requests answer 200
- **THEN** in both runs, while the requests are held, neither title is shown: the course page reads "Course" and requests the student's courses for the title; the lesson page reads "Lesson" with "Back: Course"
- **AND** after the 404 each page shows its not-found state with "Course" or "Lesson" as the `h1` and no title of the state
- **AND** after the 200 the titles of B's own reads are shown
- **AND** in a third run B's courses read on the course page is still held while the lessons are shown, and the state of a lesson link that B follows holds B's user id and no course title of A

#### Scenario: web-client/R49-S4 The writer's own state still names the page
- **GIVEN** (Vitest) a signed-in user and, one by one, the links: the course link of the student's home, the student's name link on the course page, "Results" on the student's lessons page, "Preview" on the lesson page and the lesson link on the student's course page
- **WHEN** the link is activated, and the target page is mounted with the written state while its requests are held, a second time as after a reload, and a third time after that user has logged out and logged in again
- **THEN** every link writes the key `userId` with the signed-in user's id beside the names and titles
- **AND** every time the target page shows the name or title of the state at once, the student's lessons page makes no students request and the student's course page no courses request for the title
