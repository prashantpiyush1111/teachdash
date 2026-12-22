# Spec Delta

## MODIFIED Requirements

### Requirement: R20 Add a lesson from the tree and rename it from the head

Once the lessons load, the tree SHALL show a quiet "Add lesson" below them, opening the R6 create dialog; the page stays on the open lesson. Once the page loads, the head SHALL show a quiet "Rename" under the `h1`, opening the R6 rename dialog. Quiet button groups of the lesson page, and "Assign student", SHALL be shifted so their label or icon glyph is on the content edge from 64rem, nearer it below, in the tree on the chevrons' centre line (S1, S12, S13). A 404 on either request SHALL show lesson not-found. Phones have no "Add lesson".

#### Scenario: web-content-structure/R20-S1 "Add lesson" sits below the lessons in the tree
- **GIVEN** the course "English B1" with the lessons "Greetings" (current, expanded with its parts), "At the market" and "Past simple", at 80rem and wider
- **WHEN** the lesson page has loaded
- **THEN** the tree shows, after the last lesson row and after any parts listed under it, one quiet button with the plus icon and the word "Add lesson", named "Add lesson"
- **AND** it does not touch the last lesson row: the tree's `--space-group` gap separates them
- **AND** it is inside the tree's navigation landmark "Lessons", and the page has no other "Add lesson" button
- **AND** the tree's "Hide" and "Add lesson" have no fill, and the centres of their icons are on the centre line of the lesson chevrons (within 1 CSS px), with a fine pointer and on touch, so their boxes start 4 CSS px left of the tree's content edge with a fine pointer and 2 CSS px right of it on touch (within 1 CSS px)
- **AND** with a fine pointer the left edge of the label "Add lesson" is within 3 CSS px of the left edge of the lesson names

#### Scenario: web-content-structure/R20-S2 "Add lesson" waits for the lessons
- **GIVEN** the lessons request is held, and in a second run it fails with a server error
- **WHEN** the teacher opens the lesson page at 80rem and wider
- **THEN** in both runs the tree shows no "Add lesson" button
- **AND** once the lessons are loaded, by the answer in the first run or by "Try again" in the second, "Add lesson" appears below the lessons

#### Scenario: web-content-structure/R20-S3 "Add lesson" opens the create dialog
- **GIVEN** the lesson page with its lessons loaded, at 80rem and wider
- **WHEN** the teacher presses "Add lesson" in the tree, and in a second run presses it twice quickly
- **THEN** one dialog titled "Add a lesson" opens with one empty Title field and the buttons Cancel and "Create lesson", and focus is on Title (as R6-S1)

#### Scenario: web-content-structure/R20-S4 A lesson created from the tree appears last and the page stays
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=v2`, an item of "Vocabulary" selected and marked in the tree (R19), the tree listing "Greetings" and "At the market", and the backend answering `POST /api/teacher/courses/c1/lessons` with 201 and the lesson "Past simple" at position 3
- **WHEN** the teacher presses "Add lesson", enters "Past simple" and presses "Create lesson"
- **THEN** the request body holds only `title` "Past simple", the dialog closes, and the tree shows "Past simple" as the last lesson row, placed by the `position` the response returned, collapsed (its chevron has `aria-expanded="false"`), with its link
- **AND** the page stays on the open lesson: the address, the `h1`, the outline, the selected item, the editor pane and the marker on "Vocabulary" are unchanged
- **AND** while the dialog is open the page's hidden status region (`role="status"`) is in the page and empty, also on the first create of the visit with no earlier item action; after the create it reads "Lesson “Past simple” added.", and focus is on the "Add lesson" button
- **AND** in a further run a second create titled "Past simple" again (titles may repeat, R6-S5) empties the region when its dialog opens, and after that create the region reads "Lesson “Past simple” added." again
- **AND** with the UI language `ru` the status reads «Урок «Прошедшее время» добавлен.» for the title «Прошедшее время»

#### Scenario: web-content-structure/R20-S5 Cancel and Escape close the create dialog without a request
- **GIVEN** the create dialog opened from the tree with a title typed
- **WHEN** the teacher presses Cancel, and in a second run presses Escape
- **THEN** in both runs the dialog closes, no request is sent, the tree is unchanged, and focus is on the tree's "Add lesson"

#### Scenario: web-content-structure/R20-S6 Create errors stay in the dialog as on the course page
- **GIVEN** the create request answered with 400 `VALIDATION_FAILED` and the title codes `REQUIRED`, `TOO_LONG` and `INVALID_FORMAT` one per run, in another run 409 `LESSON_LIMIT_REACHED`, and in another run 500
- **WHEN** the teacher presses "Create lesson" in the dialog opened from the tree
- **THEN** the field-code runs show the translated message under Title with the field marked invalid and focus on it (as R6-S4), the limit run shows the banner "You have reached the lesson limit." (as R6-S6), and the 500 run shows the generic error banner (as R6-S7)
- **AND** in every run the dialog stays open with the entered title, and the tree and the page are unchanged

#### Scenario: web-content-structure/R20-S7 The create dialog is locked while the request runs
- **GIVEN** the create request is held
- **WHEN** the teacher presses "Create lesson", and presses it again
- **THEN** only one request is sent, the submit button is disabled, reads "Creating…", has `aria-busy="true"` and keeps its width, Cancel and the close control are disabled, and Escape does not close the dialog (as R6-S8)

#### Scenario: web-content-structure/R20-S8 A create answered 404 shows the lesson not-found state
- **GIVEN** the backend answers the create request with 404 `NOT_FOUND` (the course was deleted elsewhere)
- **WHEN** the teacher presses "Create lesson" in the dialog opened from the tree
- **THEN** the dialog closes, the page shows the lesson not-found state of R9-S6 with the link "Go to the course", there is no tree, and focus is on its `h1`

#### Scenario: web-content-structure/R20-S9 "Add lesson" in the drawer stacks the dialog over the drawer
- **GIVEN** the lesson page at 1024 CSS px and the drawer opened with "Show lessons"
- **WHEN** the teacher presses the drawer's "Add lesson", and then creates the lesson "Past simple", and in further runs closes the dialog with Cancel and with Escape
- **THEN** the create dialog opens over the open drawer with focus on Title
- **AND** after the create the dialog closes, the drawer stays open and lists "Past simple" last, and focus is on the drawer's "Add lesson"
- **AND** the status "Lesson “Past simple” added." is shown by a status region inside the drawer (`role="status"`, visually hidden), which is in the drawer and empty from the moment the drawer opens, because the page behind the drawer is inert (R9-S11); a second create with the same title from the same open drawer empties it when its dialog opens and then shows the status again
- **AND** after Cancel or one Escape the dialog closes, the drawer stays open, and focus is on the drawer's "Add lesson"; a further Escape closes the drawer and focus returns to "Show lessons" (R9-S11)

#### Scenario: web-content-structure/R20-S10 Focus never falls to the body when the drawer's "Add lesson" is gone
- **GIVEN** the create dialog opened from the drawer at 1024 CSS px
- **WHEN** the window widens to 1280 CSS px while the dialog is open, so the drawer is gone and the tree is in place, and the teacher then creates the lesson "Past simple", and in a second run presses Cancel
- **THEN** in both runs focus is on the in-place tree's "Add lesson", never on `<body>`
- **AND** when the tree is hidden at that width (an earlier "Hide"), focus is on "Show lessons"
- **AND** in a further run, where the window widens to 1280 CSS px and narrows back to 1024 CSS px while the dialog is open, so the drawer is closed and not reopened, focus is on "Show lessons" after the create and after Cancel
- **AND** after every create in this scenario the page's hidden status region (`role="status"`) reads "Lesson “Past simple” added.", and no drawer status region is in the page
- **AND** below 64rem focus goes to the `h1` (R20-S26); for the in-place "Add lesson" and the head's "Rename" gone under their dialogs see R20-S28 and R20-S27

#### Scenario: web-content-structure/R20-S11 Phones have no "Add lesson"
- **GIVEN** the lesson page at 360 CSS px with its lessons loaded, in the outline view and in a second run in the editor view
- **WHEN** the page is shown
- **THEN** in both runs the page has no tree and no button named "Add lesson"

#### Scenario: web-content-structure/R20-S12 "Rename" sits under the lesson title from 64rem
- **GIVEN** the lesson "Greetings" loaded, at 80rem and wider, and in a second run at 1024 CSS px
- **WHEN** the page is shown
- **THEN** in both runs the outline head shows, on its own row under the `h1`, the quiet button with the pencil icon and the word "Rename", named "Rename: Greetings"
- **AND** it does not touch the `h1`; the row wraps, with `--space-button-gap` between buttons, and the head link "Preview" (web-content-items/R21) stands on its right
- **AND** at 1024 CSS px "Show lessons" and the course line stay above the `h1`, as today
- **AND** the pencil icon's box starts `--button-icon-inset` left of the `h1`'s left edge, so the drawn icon is on that edge (within 1 CSS px)
- **AND** the outline's other quiet button groups start on the same edge: the icons of "Show lessons" (at 1024 CSS px), "Add item" and "Add part" measured as the pencil, and the label of the first head action of each part on the left edge of the part's name (within 1 CSS px)
- **AND** in a further run on the course screen at 80rem and wider, the icon of "Assign student" is on the left edge of the "Students" heading, measured the same way

#### Scenario: web-content-structure/R20-S13 On phones "Rename" sits under the title bar in the outline view only
- **GIVEN** the lesson "Greetings" loaded, at 360 CSS px
- **WHEN** the outline view is shown, and in a second run the editor view (`?item` naming an item)
- **THEN** in the outline view the first row under the title bar, before any banner and the parts, holds the quiet button with the pencil icon and the word "Rename", named "Rename: Greetings", with its label shown (never icon-only)
- **AND** in the editor view there is no "Rename" button for the lesson
- **AND** in the outline view the boxes of "Rename", of the first head action of each part, of "Add item" and of "Add part" start `--space-inline` left of the edge of the outline's `--space-group` gutter (within 1 CSS px), and so does "Assign student" on the course screen
- **AND** each of them, focused by keyboard, has its whole focus ring inside the viewport, and the page has no horizontal scroll

#### Scenario: web-content-structure/R20-S14 "Rename" waits for the page, keeps its row on a load error and is absent on not-found
- **GIVEN** the course, lessons and parts requests held, in a second run the parts request failing with a server error, in a third run the lessons request failing with a server error, and in a fourth run the lesson not found (R9-S6)
- **WHEN** the teacher opens the lesson page at 80rem and wider
- **THEN** while held there is no "Rename" button and the space of its row under the `h1` is kept, so the outline content does not move down when it appears (R9-S3 holds)
- **AND** in the second and third runs there is no "Rename" button while the load error is shown, the space of its row stays kept, so the alert starts where "Loading…" did, and "Rename" fills the kept row once "Try again" has loaded the page, with nothing under the `h1` moving
- **AND** in the fourth run there is no "Rename" button and no kept row

#### Scenario: web-content-structure/R20-S15 "Rename" opens the rename dialog with the current title
- **GIVEN** the lesson "Greetings" loaded
- **WHEN** the teacher presses the head's "Rename"
- **THEN** a dialog titled "Rename lesson" opens with one Title field holding "Greetings", the buttons Cancel and "Rename", and focus on Title (as R6-S10)

#### Scenario: web-content-structure/R20-S16 A renamed lesson changes in the head, the tree and the status
- **GIVEN** the lesson "Greetings" open at 80rem and wider, a part status "Part “Homework” added." shown above the parts, and the backend answering `PATCH /api/teacher/courses/c1/lessons/l1` with 200 and the title "Hello and goodbye"
- **WHEN** the teacher renames the lesson to "Hello and goodbye"
- **THEN** the request body holds only `title` "Hello and goodbye", the dialog closes, the `h1` and the tree's lesson link read "Hello and goodbye", and the address is unchanged
- **AND** the status "Lesson renamed to “Hello and goodbye”." is shown above the parts with `role="status"` in place of the earlier part status
- **AND** focus is on "Rename", now named "Rename: Hello and goodbye"
- **AND** the page replaces its history entry with the same path and search, whose router state `title` is now "Hello and goodbye" (the entry's other state kept, except titles and a part written for another account or with no user id), with no view change and no focus move, so a reload, or Back and then Forward to this entry, with the lessons request held shows "Hello and goodbye" in the `h1`, not "Greetings"
- **AND** at 360 CSS px the title bar's `h1` reads the new title, and with the UI language `ru` and the new title «Привет и пока» the status reads «Урок переименован: «Привет и пока».»

#### Scenario: web-content-structure/R20-S17 Cancel and Escape close the rename dialog without a change
- **GIVEN** the rename dialog opened from the head with the title edited
- **WHEN** the teacher presses Cancel, and in a second run presses Escape
- **THEN** in both runs the dialog closes, no request is sent, the `h1` and the tree keep the old title, and focus is on "Rename"

#### Scenario: web-content-structure/R20-S18 A rename to the unchanged title is sent as any rename
- **GIVEN** the rename dialog holding "Greetings" unchanged, and the backend answering the `PATCH` with 200 and the title "Greetings"
- **WHEN** the teacher presses "Rename"
- **THEN** the request is sent with `title` "Greetings" (the dialog runs no title rules), the dialog closes, the title stays "Greetings", the status "Lesson renamed to “Greetings”." is shown, and focus is on "Rename"

#### Scenario: web-content-structure/R20-S19 Rename errors stay in the dialog
- **GIVEN** the rename request answered with 400 `VALIDATION_FAILED` and the title codes `REQUIRED`, `TOO_LONG` and `INVALID_FORMAT` one per run, and in another run with status 500
- **WHEN** the teacher presses "Rename" in the dialog
- **THEN** the field-code runs show the translated message under Title with the field marked invalid and focus on it, and the 500 run shows the generic error banner (as R6-S12)
- **AND** in every run the dialog stays open with the entered title, and the `h1` and the tree keep the old title

#### Scenario: web-content-structure/R20-S20 The rename dialog is locked while the request runs
- **GIVEN** the rename request is held
- **WHEN** the teacher presses "Rename" in the dialog, and presses it again
- **THEN** only one request is sent, the submit button is disabled, reads "Renaming…" and has `aria-busy="true"`, and Cancel, the close control and Escape do nothing (as R6-S12)

#### Scenario: web-content-structure/R20-S21 A rename answered 404 shows the lesson not-found state
- **GIVEN** the backend answers the rename request with 404 `NOT_FOUND`
- **WHEN** the teacher presses "Rename" in the dialog
- **THEN** the dialog closes, the page shows the lesson not-found state of R9-S6, there is no "Rename" button and no tree, and focus is on its `h1`

#### Scenario: web-content-structure/R20-S22 The session ends during a create or rename
- **GIVEN** a logged-in teacher on the lesson page
- **WHEN** the create request from the tree, and in a second run the rename request from the head, is answered with 401
- **THEN** in both runs the session-ended flow of web-auth R6 runs and the login page is shown

#### Scenario: web-content-structure/R20-S23 A rename keeps the selected item and the marker
- **GIVEN** the address `?item=d2`, the item `d2` of "Dialogues" selected, the editor pane showing it, and the marker on "Dialogues"
- **WHEN** the teacher renames the lesson successfully
- **THEN** `?item=d2` stays, the editor pane still shows the item, and the marker stays on "Dialogues"

#### Scenario: web-content-structure/R20-S24 Keyboard order with the new buttons
- **GIVEN** the lessons "Greetings" (current, expanded) and "At the market", the parts "Vocabulary" and "Dialogues" of "Greetings", both empty, and no item selected
- **WHEN** the teacher tabs from the top of the page at 80rem and wider, in a second run at 1024 CSS px with the drawer open and in a third run at 360 CSS px
- **THEN** at 80rem and wider the order is the skip link, the rail item, the tree's "Hide", the chevron and the link of "Greetings", the part links "Vocabulary" and "Dialogues", the chevron and the link of "At the market", "Add lesson", then "Rename: Greetings", then "Preview: Greetings", then "Delete: Vocabulary", "Rename: Vocabulary", "Down: Vocabulary", "Add item", "Delete: Dialogues", "Rename: Dialogues", "Up: Dialogues", "Add item" and "Add part" (a disabled button skipped), as R9-S15 says
- **AND** at 1024 CSS px with the drawer closed the order is the skip link, the rail item, "Show lessons", "Rename: Greetings", "Preview: Greetings" and then the outline; inside the open drawer it is "Close the lessons", the lessons' chevrons and links and the part links of the expanded lesson, and "Add lesson" as the last stop
- **AND** at 360 CSS px the order is the title bar's back button, "Rename: Greetings", "Preview: Greetings", the outline's controls and then the tab bar's items, with no "Add lesson"

#### Scenario: web-content-structure/R20-S25 The buttons read in Russian and fit with a long title
- **GIVEN** the UI language `ru`, a lesson with a 200-letter Cyrillic title without spaces, at 1280 CSS px and in a second run at 360 CSS px
- **WHEN** the lesson page is shown, and the teacher opens the create dialog from the tree (1280 only) and the rename dialog from the head
- **THEN** the tree's button reads «Добавить урок», the head's button reads «Переименовать» with the accessible name «Переименовать: » and the lesson title, and the dialogs read «Новый урок» and «Переименовать урок» with the field «Название» and the buttons «Отмена», «Создать урок» and «Переименовать»
- **AND** in both runs the title wraps and is never truncated, «Переименовать» is on its own row under the title and touches neither the title nor another button, the page has no horizontal scroll, and no text is English

#### Scenario: web-content-structure/R20-S26 Focus goes to the h1 when the width drops below 64rem under the create dialog
- **GIVEN** the lesson "Greetings" with no item selected, and the create dialog opened from the drawer at 1024 CSS px
- **WHEN** the window narrows to 900 CSS px while the dialog is open, so neither the drawer's "Add lesson", nor a tree, nor "Show lessons" is in the page, and the teacher then creates the lesson "Past simple", and in a second run presses Cancel
- **THEN** in both runs the dialog stays open until the create or Cancel, then closes, and focus is on the lesson's `h1` "Greetings", never on `<body>`
- **AND** after the create the page stays on "Greetings", the page's hidden status region (`role="status"`) reads "Lesson “Past simple” added.", and no drawer status region is in the page

#### Scenario: web-content-structure/R20-S27 Focus goes to the h1 when "Rename" leaves the page under its dialog
- **GIVEN** the lesson "Greetings" at 1024 CSS px with `?item=d2` naming an item of "Dialogues", and the rename dialog opened from the head's "Rename"
- **WHEN** the window narrows to 900 CSS px while the dialog is open, so the page shows the phone editor view, which has no "Rename", and the teacher then presses Cancel, and in a second run renames the lesson to "Hello and goodbye"
- **THEN** in both runs the dialog stays open until Cancel or the save, then closes, and focus is on the lesson's `h1` in the title bar, never on `<body>`
- **AND** after the save the `h1` reads "Hello and goodbye" and `?item=d2` stays

#### Scenario: web-content-structure/R20-S28 Focus never falls to the body when the in-place "Add lesson" is gone
- **GIVEN** the lesson "Greetings" with no item selected at 1280 CSS px, and the create dialog opened from the in-place tree's "Add lesson"
- **WHEN** the window narrows to 1024 CSS px while the dialog is open, so the tree becomes a closed drawer, and the teacher then creates the lesson "Past simple", and in a second run presses Cancel; in two further runs the window narrows to 900 CSS px instead
- **THEN** in the two runs at 1024 CSS px focus is on "Show lessons", and in the two runs at 900 CSS px focus is on the lesson's `h1` "Greetings", never on `<body>`
- **AND** in every run the dialog stays open until the create or Cancel, and after a create the page stays on "Greetings", the page's hidden status region (`role="status"`) reads "Lesson “Past simple” added.", and no drawer status region is in the page

#### Scenario: web-content-structure/R20-S29 A lesson created during a held retry stays in the tree
- **GIVEN** the parts request failed and the lessons loaded (R9-S5, first run), the tree listing "Greetings" and "At the market" with "Add lesson", and the teacher has pressed "Try again", whose lessons request is held and will answer "Greetings" and "At the market" only
- **WHEN** the teacher creates the lesson "Past simple" from the tree, answered 201 at position 3, and then the held lessons request answers
- **THEN** after that older answer the tree still lists "Past simple" as the last lesson row, placed by its `position`
- **AND** once the retry has loaded the parts, the outline shows them and "Rename" fills its kept row (R20-S14)
