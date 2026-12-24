## MODIFIED Requirements

### Requirement: R1 Student list

`/teacher/students`, opened from the Students item (web-client R36) by teachers only, SHALL show a Students heading with the count, "Add student" and a named table of the teacher's students in the backend's order: name, email, native language and time zone, with row actions (R3, R5) and no status column. It SHALL cover loading, empty and load-error states, fit a phone screen and send a 401 to the session-ended flow (web-auth R6).

#### Scenario: web-teacher-students/R1-S1 Each student is shown
- **GIVEN** the backend returns the students "Anna Smith" (language "en", zone "Europe/Berlin") and "Boris Ivanov" (language "ru", zone "Europe/Moscow")
- **WHEN** a teacher opens `/teacher/students` from the Students item in the rail
- **THEN** there is one main heading, "Students", with count 2, and a table named "Students" with Name, Native language, Time zone and Actions column headers and no Status column
- **AND** each student has a row with the name, the email, the language name ("English", "Russian") and the time zone, in the backend's order
- **AND** the Students item has the `people` icon and `aria-current="page"`, and the Courses item does not

#### Scenario: web-teacher-students/R1-S2 No students yet
- **GIVEN** the backend returns an empty list
- **WHEN** the teacher opens `/teacher/students`
- **THEN** the heading shows count 0 and the primary "Add student" button, and the list area shows a translated "no students yet" message without an empty table

#### Scenario: web-teacher-students/R1-S3 The list is loading
- **GIVEN** the first list response is held
- **WHEN** the teacher opens `/teacher/students`
- **THEN** the list area shows plain localized loading text, no count appears yet, "Add student" remains available, and the empty message appears only if the response is an empty list

#### Scenario: web-teacher-students/R1-S4 The list fails to load
- **GIVEN** loading the list fails with a server error
- **WHEN** the teacher opens `/teacher/students`
- **THEN** the heading has no count, "Add student" remains available, and the list area shows the translated "The students could not be loaded." alert with a separate secondary "Try again" button
- **AND** pressing it loads the list again and shows the students
- **AND** while that retry is pending the alert and the "Try again" button stay, and the button is marked `aria-disabled="true"` (not natively disabled), keeps focus and ignores presses
- **AND** a retry that fails too keeps the alert and the button, with focus still on "Try again"
- **AND** after a successful retry focus is on the h1, not on `<body>`, unless the teacher moved focus to another control meanwhile
- **AND** a first answer whose list holds a malformed student (a null entry, no usable id (a non-empty string or a number), or a name, email or time zone that is not a string) is the same load error: no student row and no count, never a partial list

#### Scenario: web-teacher-students/R1-S5 A failed refresh keeps the last list and count
- **GIVEN** the list and its count are shown and the teacher issues a link for a student, triggering a refresh
- **WHEN** the refresh fails
- **THEN** the last successful list and its count stay visible with an error alert and "Try again" in the list area, and the issued link row stays after its student and is not counted
- **AND** pressing that "Try again" keeps the alert, the button and focus on it while pending and after a repeated failure, and after success focus is on the h1, as in R1-S4
- **AND** when a student is added while that retry is pending, the old alert goes at once, and if the new load fails the alert returns with a "Try again" that is not marked `aria-disabled` and sends a request when pressed

#### Scenario: web-teacher-students/R1-S6 A student without a language
- **GIVEN** the backend returns a student without `nativeLanguage` and another with the code "sv", which the translation resources do not name
- **WHEN** the teacher opens `/teacher/students`
- **THEN** the first student's language cell is empty and the second shows "sv"

#### Scenario: web-teacher-students/R1-S7 The page fits a phone screen
- **GIVEN** a student with a 40-character email and the time zone "America/Argentina/ComodRivadavia", and a link just issued for them
- **WHEN** `/teacher/students` is shown 360 CSS px wide in English and Russian, and then the "Add student" dialog is opened
- **THEN** the page has no horizontal scroll and every row's action is visible with its icon and word
- **AND** the dialog's fields and buttons fit the screen without horizontal scroll

#### Scenario: web-teacher-students/R1-S8 Only a teacher reaches the page
- **GIVEN** a logged-in student, a logged-in admin and a signed-out visitor, one at a time
- **WHEN** each opens `/teacher/students`
- **THEN** each goes where the guard sends their role or the login page, as for `/teacher`, and no student request is sent

#### Scenario: web-teacher-students/R1-S9 Session ends during an action
- **GIVEN** a link is shown on `/teacher/students`
- **WHEN** the teacher presses "Password reset link" on a row and the request gets 401
- **THEN** the login page is shown with the translated "your session has ended" message, and after logging in again the page is shown without the old link

#### Scenario: web-teacher-students/R1-S10 A failed refresh of an empty list shows no empty text
- **GIVEN** the list answered empty and is shown, and the teacher adds a student, answered with a link
- **WHEN** the list request that follows fails
- **THEN** the link is shown above the list with the "The students could not be loaded." alert and "Try again", with no "no students yet" message and no table, and the count stays 0
- **AND** in a control run where "Try again" is then answered with an empty list, the alert is gone and the "no students yet" message is shown
