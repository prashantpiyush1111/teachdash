## MODIFIED Requirements

### Requirement: R4 The answer frame sends an answer and keeps it

An item whose registry entry has an `AnswerResult` SHALL be a form: its `View` in controlled mode (`answer`, `onAnswer`, `disabled`, `errors`) and one "Send" button. The stored answers fill it after a reload. A send calls `PUT .../items/<itemId>/answer` with `answerBody(value)`, by default `{answer: value}`, and after a 200 reads the answers again. Errors show at the unit or as a banner. An entry's optional `check(value, content)` may stop the send with unit errors. Gap fill is the first type.

#### Scenario: web-student-content/R4-S1 An answerable item has a form with one Send button
- **GIVEN** a lesson holding a gap-fill item (an entry with `AnswerResult`), a theory item and an unregistered item
- **WHEN** the page is shown
- **THEN** the gap-fill item is one `<form>` holding its text, its inputs and one primary text-only button "Send" (Russian «Отправить») directly under the text, start-aligned at its natural width at 1280 and full width at 360 CSS px, with a hidden `role="status"` live region that is always rendered
- **AND** the theory item and the unregistered item have no form, no send button and no live region, and the page has one primary button per answerable item

#### Scenario: web-student-content/R4-S2 The gap-fill `View` in controlled mode
- **GIVEN** the gap-fill `View` over the content text "I ", gap, text " and ", gap, text "." (a component test) with `answer` `["go", "x"]`, `onAnswer`, `disabled` false and `errors` `{}`
- **WHEN** it is shown, the student types "y" at the end of "Gap 2", then `disabled` becomes true, then `errors` becomes `{1: ["TOO_LONG"]}`
- **THEN** the inputs "Gap 1" and "Gap 2" show "go" and "x" from `answer` and keep no value of their own, the typing calls `onAnswer` once with `["go", "xy"]`, and with `disabled` every input is natively disabled
- **AND** with `errors` the input "Gap 2" has `aria-invalid="true"` and `aria-describedby` naming a message under the text, "Gap 2: the answer is too long: at most 200 characters." (Russian «Пропуск 2: ответ слишком длинный: не больше 200 символов.», the number and the unit separated by U+00A0), with the alert icon, no `role="alert"`, and the input "Gap 1" is not marked
- **AND** a code other than `TOO_LONG` shows "Gap n: " followed by the text of `fieldErrors.<code>`
- **AND** `answer` missing or with another length than the gap count shows the first answers in the first inputs and empty inputs for the rest (extra answers are ignored), and the `View` reports the fitted array of one string per gap through `onAnswer` when it mounts and when the gap count changes, so a send with nothing typed has `""` for each gap
- **AND** without `onAnswer` it is the preview of web-content-items R11-S1, whatever the other props

#### Scenario: web-student-content/R4-S3 Stored answers fill the inputs after a reload
- **GIVEN** a lesson with a gap-fill item of two gaps whose `GET .../answers` entry holds `answer` `["go", "walk"]` with the result `wrong`, and a second gap-fill item with no entry, and `[]` in a second run
- **WHEN** the page is shown
- **THEN** the first item's inputs hold "go" and "walk" and the second item's inputs are empty, with no "unsaved" marker
- **AND** `[]` gives empty inputs for every item and no result, and the answers are read once with the lesson and never skipped

#### Scenario: web-student-content/R4-S4 Send sends the answer in gap order, blanks as empty strings
- **GIVEN** a gap-fill item of three gaps, with "kitty" typed into "Gap 1" and "Gap 3" left empty
- **WHEN** the student presses "Send"
- **THEN** exactly one `PUT /api/student/courses/<courseId>/lessons/<lessonId>/items/<itemId>/answer` is sent with the body `{"answer": ["kitty", "", ""]}` (the entry has no `answerBody`, the default `{answer: value}` is used), and the text typed is sent as typed, with no client check of the length
- **AND** the button is enabled whatever the inputs hold, including three empty gaps (sent as `["", "", ""]`), and the page sends nothing else for another item

#### Scenario: web-student-content/R4-S5 The frame is busy until the answers are read again
- **GIVEN** a gap-fill item with a typed answer, the `PUT` held, and in a second run the `PUT` answered and the re-read `GET .../answers` held
- **WHEN** the student presses "Send", and then, while the first send is in flight, a second submit of the form is dispatched in code (a test; a user cannot press Enter in a gap, as the `View` is disabled)
- **THEN** the button reads "Sending…" (Russian «Отправка…») with `aria-busy="true"` and is natively disabled, its width unchanged, the `View` is disabled (`--opacity-disabled`), and the old result block, if any, stays with `aria-busy="true"` and no dimming
- **AND** the frame stays busy through the `PUT` and the re-read, so in the second run the button still reads "Sending…" until the re-read has answered
- **AND** the second submit while busy sends nothing: one `PUT` only, as the ref guard of the frame ignores it

#### Scenario: web-student-content/R4-S6 Enter in a gap sends the form once
- **GIVEN** a gap-fill item with typed gaps and focus in "Gap 2"
- **WHEN** the student presses Enter
- **THEN** the form submits as the "Send" button does, with one `PUT`, and a second submit of the form while the frame is busy sends nothing (R4-S5)
- **AND** no key handler is added to the button or the inputs: the submit is the native one of the form

#### Scenario: web-student-content/R4-S7 After a 200 the answers are read again, focus returns and the result is announced
- **GIVEN** a gap-fill item answered `wrong`, the `PUT` answering 200 `{itemId, result: "wrong", submittedAt}` and the re-read answering the entry with `result` `wrong`, `marks` and `acceptedAnswers`, with focus on "Send", and in a second run with focus in "Gap 2" when Enter sent it
- **WHEN** the student sends and the re-read answers
- **THEN** one `GET .../answers` is sent after the 200, and the result block, the marks and the right answers come from that read, not from the `PUT` response
- **AND** focus is on the control that had it when the send started ("Send", or "Gap 2" in the second run), and on "Send" when that control is gone; nothing is restored when the student moved focus to another control during the request
- **AND** the live region of the item is cleared and then written with the result word ("Not correct"), so an identical second result is announced again

#### Scenario: web-student-content/R4-S8 After a result the View stays editable and a new send replaces the answer
- **GIVEN** the item of R4-S7 with its result shown
- **WHEN** the student changes "Gap 2" and presses "Send" again
- **THEN** the inputs stayed editable after the result and hold what was typed, "Send" has the same label and is enabled, and the second `PUT` carries the new answer
- **AND** while it is held the result block of the last stored answer stays under the `View`; when the re-read returns, the result, marks and right answers are replaced together

#### Scenario: web-student-content/R4-S9 The re-read fails after a 200
- **GIVEN** a `PUT` answering 200 `{result: "correct"}` and the re-read `GET .../answers` failing with a server error
- **WHEN** the student sends
- **THEN** the item result of the `PUT` ("Correct") is shown alone, and under it the text "Your answer was sent, but the details of the result could not be loaded." (Russian «Ответ отправлен, но подробности результата не удалось загрузить.») with a secondary "Try again", and the button is idle again
- **AND** while the retry is pending the button keeps its label, is `aria-disabled="true"`, a press sends no second request and focus stays on it; a successful retry replaces the block with the stored result, marks and right answers and moves focus to the "Send" button; a failed retry keeps the text and focus on "Try again"; a retry answering 404 shows the not-available state of R3-S9, with focus on the h1

#### Scenario: web-student-content/R4-S10 A 400 at a gap is shown at that gap
- **GIVEN** a gap-fill item of three gaps and a `PUT` answering 400 `VALIDATION_FAILED` with `errors` `[{"field": "answer[1]", "code": "TOO_LONG"}, {"field": "answer[2]", "code": "INVALID_FORMAT"}]`
- **WHEN** the student sends
- **THEN** the inputs "Gap 2" and "Gap 3" are marked as R4-S2 says, with their messages under the text ("Gap 2: the answer is too long: at most 200 characters." and "Gap 3: This value is not valid. Please check it."), focus is on "Gap 2", the first invalid input in document order, and the typed answers stay
- **AND** no banner is shown and the field messages have no `role="alert"`; the marks and messages are cleared when the next send starts
- **AND** a mark and a message are shown only for an `answer[i]` with `i` below the current gap count; an `answer[i]` at or past it shows none (R4-S17)

#### Scenario: web-student-content/R4-S11 A 400 at the answer means the item changed
- **GIVEN** a gap-fill item whose gap count the teacher has changed, and a `PUT` answering 400 with `errors` `[{"field": "answer", "code": "TOO_SHORT"}]`, in a second run `TOO_LONG`
- **WHEN** the student sends
- **THEN** a danger banner "This item changed. Reload the lesson and answer again." (Russian «Элемент изменился. Загрузите урок заново и ответьте снова.») with `role="alert"` and a secondary "Reload" (Russian «Загрузить заново») is shown between the `View` and the send row, and focus stays on "Send"
- **AND** "Reload" reads the lesson and the answers again as a first open does (R3-S8), shows the lesson with the new content and the stored answers, and moves focus to the h1
- **AND** the typed answers stay until "Reload" is pressed, and a 400 that carries an `answer` code together with `answer[i]` codes is this outcome (R4-S16)

#### Scenario: web-student-content/R4-S12 A 404 on send is read again to tell a closed lesson from a lost item
- **GIVEN** a `PUT` answering 404, and the re-read of the lesson answering 404 in the first run, 200 in the second and a server error or a network failure in the third
- **WHEN** the student sends
- **THEN** in the first run the page shows the not-available state of R3-S9 (the typed answers are lost, as the lesson cannot be answered), and in the second and third runs the banner "The answer could not be sent. Try again." (Russian «Не удалось отправить ответ. Попробуйте ещё раз.») is shown with the typed answers kept; a failed re-read is not read as a closed lesson
- **AND** focus is on the h1 in the first run and on "Send" in the second and third

#### Scenario: web-student-content/R4-S13 A locked answer, a too large body and any other failure are banners
- **GIVEN** a `PUT` answering 409 `HOMEWORK_LOCKED`, in a second run 413 `FILE_TOO_LARGE`, in a third run 500, in a fourth run a network failure
- **WHEN** the student sends
- **THEN** the first run shows the danger banner "This answer can no longer be changed." (Russian «Этот ответ больше нельзя изменить.»), the second "The answer is too large to send. Shorten it and send again." (Russian «Ответ слишком большой для отправки. Сократите его и отправьте снова.») and the third and fourth "The answer could not be sent. Try again.", each `role="alert"` between the `View` and the send row
- **AND** the typed answers stay, focus stays on "Send", the button is idle again, the `locked` property of an answers entry is not read, and the banner clears when the next send starts
- **AND** a 400 whose errors map to no unit and carry no `answer` code shows the third banner too (R4-S17)

#### Scenario: web-student-content/R4-S14 The stored answers fail to load, so the frames are held
- **GIVEN** the lesson response succeeds and `GET .../answers` fails with a server error
- **WHEN** the page is shown
- **THEN** the lesson text is shown, and above the parts an alert "Your earlier answers could not be loaded." (Russian «Не удалось загрузить ваши прежние ответы.») with a secondary "Try again", and every answer frame is held: its `View` is disabled and its "Send" is natively `disabled` with no `busy` label, so a press sends nothing (no pending retry keeps focus there, so design-code "States / Disabled" holds without its exception)
- **AND** a successful retry fills the inputs, releases the frames and moves focus to the h1; a failed retry keeps the alert, and focus is on "Try again" while the retry is pending
- **AND** a retry answering 404 shows the not-available state of R3-S9, with focus on the h1, as a 404 of the answers read does on a first open

#### Scenario: web-student-content/R4-S15 Keyboard order and the phone
- **GIVEN** the lesson of R3-S1 with a result shown for one gap-fill item, at 1280 CSS px and in a second run at 360 CSS px
- **WHEN** the student tabs through the page
- **THEN** the order is the back link (wide only), then for each answerable item its inputs in the order of the text and then its "Send", and no result row, message or live region is a tab stop
- **AND** at 360 CSS px "Send" is full width and, when focused, is not hidden by the tab bar, and the page has no horizontal scroll

#### Scenario: web-student-content/R4-S16 A 400 with a code at the answer and codes at the units shows the changed item
- **GIVEN** a gap-fill item of three gaps whose gap count the teacher has changed, and a `PUT` answering 400 `VALIDATION_FAILED` with `errors` `[{"field": "answer", "code": "TOO_SHORT"}, {"field": "answer[1]", "code": "TOO_LONG"}]`
- **WHEN** the student sends
- **THEN** the banner and "Reload" of R4-S11 are shown, focus stays on "Send", and no input is marked and no unit message is shown
- **AND** the typed answers stay

#### Scenario: web-student-content/R4-S17 A 400 that maps to nothing is the generic banner
- **GIVEN** a gap-fill item of three gaps and a `PUT` answering 400 with `errors` `[{"field": "answer[5]", "code": "TOO_LONG"}]`, in a second run a 400 with no `errors` list
- **WHEN** the student sends
- **THEN** the banner "The answer could not be sent. Try again." with `role="alert"` is shown between the `View` and the send row, focus stays on "Send", and no input is marked
- **AND** the typed answers stay and the button is idle again

#### Scenario: web-student-content/R4-S18 An entry's check stops the send and shows its unit errors, and an entry without one is unchanged
- **GIVEN** a lesson of a test registry with two answerable entries (a component test over stubbed requests): entry A has a `check(value, content)` that returns the errors `{1: ["REQUIRED"], 2: ["REQUIRED"]}` when units 1 and 2 of its value are blank and nothing when none is, and entry B, gap fill, has none; the frame of A with value `["x", "", ""]`
- **WHEN** the student presses "Send" in A, then fills the blank units and presses "Send" again, and then presses "Send" in B with its inputs empty
- **THEN** the first press sends no request: the units 1 and 2 of A's `View` get `errors` `{1: ["REQUIRED"], 2: ["REQUIRED"]}` as a 400 at those units would give them (R4-S10), focus goes to the first `[aria-invalid="true"]` control, no banner is shown, the live region is not written, "Send" keeps its label and is enabled, and the typed answers stay
- **AND** the second press calls `check` with the current value and the current content, finds nothing, clears the errors and sends `answerBody(value)` or `{answer: value}` as R4-S4 says
- **AND** a press whose `check` fails first clears a banner or unit errors left by an earlier send (a `check` result of `{}` or `undefined` counts as nothing: the send goes on), and errors that draw no control are the entry's duty: `check` returns only units its `View` marks, and the frame adds no behaviour for the case (its existing path of R4-S17 applies)
- **AND** the press in B sends `{"answer": ["", "", ""]}` at once: an entry with no `check` behaves exactly as R4-S4 says, with "Send" always enabled and blanks sent, and the gap-fill tests are unchanged

#### Scenario: web-student-content/R4-S19 The View stands apart from the banner and "Send"
- **GIVEN** a lesson with a gap-fill, a dropdown and a matching item, at 1280 CSS px and in a second run at 360 CSS px
- **WHEN** each form is shown idle, then with unit messages after a refused send (gap fill has no client `check`: a stubbed 400 `VALIDATION_FAILED` with `errors` `answer[0]` `TOO_LONG`), and then with a banner (a `PUT` answering 409 `HOMEWORK_LOCKED`)
- **THEN** without a banner the send row starts `--space-block` below the end of the `View`, the unit messages under a `View` being part of it, for every answer type
- **AND** with a banner the banner starts `--space-block` below the end of the `View` and the send row starts `--space-group` below the banner
- **AND** in a run where each item has a stored result, the result block starts `--space-block` below the send row

### Requirement: R5 The result view shows the marks and the right answers

An answered item SHALL show its result once as an icon and a word (correct, wrong, waiting for the teacher), then the `AnswerResult` of its entry over the stored `answer`, `marks` and `acceptedAnswers`. Gap fill gets a row per gap with its mark and, under a wrong gap, the right answers. `marks` null, or units that do not line up with the content, show the item result alone; `itemChanged` adds a note and drops the rows.

#### Scenario: web-student-content/R5-S1 The three results are an icon and a word
- **GIVEN** answers entries with the result `correct`, `wrong` and `unchecked` for three items of a test registry whose entries have an `AnswerResult` (a component test; gap fill never has `unchecked`)
- **WHEN** the page is shown, in `en` and in `ru`
- **THEN** the item result is one line under the send row: the `right` icon at `--icon-size` and "Correct" (Russian «Верно») in `--color-success-text`, the `wrong` icon and "Not correct" («Неверно») in `--color-danger-text`, the `clock` icon and "Waiting for the teacher" («Ждёт проверки учителем») in `--color-neutral-text`, the word at `--text-base` and weight 600, with no fill
- **AND** each result word is visible once for the item: a row of the per-unit result adds no second visible word

#### Scenario: web-student-content/R5-S2 The gap-fill result has a row for every gap
- **GIVEN** a gap-fill item of two gaps answered `["cat", "dog"]` with `marks` `["correct", "wrong"]` and `acceptedAnswers` `[["cat", "kitty"], ["mat", "rug"]]`, `itemChanged` false
- **WHEN** the result is shown (and in a component test of the entry's `AnswerResult` over `content`, `answer`, `marks`, `acceptedAnswers` and `lang`)
- **THEN** under the item result "Not correct" an ordered list named "Result per gap" (Russian «Результат по пропускам») has two rows, one for each gap, whatever the item result is, and a correct item shows its rows too
- **AND** each row has the mark icon (`right` or `wrong` at `--icon-size-small`, `aria-hidden`), the visually hidden word "Correct" or "Not correct", the label "Gap 1" or "Gap 2" in weight 600 and the answer sent in the content `lang`; the second row adds the line "Right answer: mat or rug" (Russian «Правильный ответ: mat or rug»), muted at `--text-base`, and the first row adds none
- **AND** an empty sent answer shows the label alone, and a wrong row of it still shows the right answers

#### Scenario: web-student-content/R5-S3 The right answers of a gap are listed in the content language
- **GIVEN** a wrong gap with `acceptedAnswers` `[["котёнок", "кот", "кошка"]]` in a course whose content language is `ru` with the UI language `en`, and in a second run one accepted answer, and in a third run an accepted answer of 200 characters without spaces at 360 CSS px
- **WHEN** the result is shown
- **THEN** the line reads "Right answer: котёнок, кот или кошка" (the list joined by `Intl.ListFormat` of the content language, type disjunction, in a span with `lang="ru"`), the second run "Right answer: кот", and the third wraps without a horizontal scroll
- **AND** the answers are never clipped or ended with an ellipsis, and a correct gap shows no right answer

#### Scenario: web-student-content/R5-S4 Units that do not line up, or marks that are null, show the item result alone
- **GIVEN** the `AnswerResult` of gap fill over content with two gaps (a unit test, one case per row): `marks` null; `marks` of one element; `acceptedAnswers` of three arrays; `answer` of one string; `marks` not an array; `marks` `["correct", 5]`; `acceptedAnswers` `[["a"], "b"]`; `answer` null; all of them null
- **WHEN** it is rendered for each case
- **THEN** it renders nothing and never throws, so the page shows the item result line alone (and the note, if `itemChanged` is true)
- **AND** with `marks` `["correct", "wrong"]`, `acceptedAnswers` of two arrays and `answer` of two strings it renders the rows of R5-S2

#### Scenario: web-student-content/R5-S5 A changed item shows a note
- **GIVEN** an entry with `itemChanged` true, `marks` and `acceptedAnswers` of one gap and `answer` of one string, while the item now has two gaps, and in a second run the item now has one gap, the same as the stored answer
- **WHEN** the page is shown
- **THEN** a neutral status message with the `info` icon and `role="status"`, "The teacher changed this item after your answer." (Russian «Учитель изменил этот элемент после вашего ответа.»), stands above the result block in both runs
- **AND** both runs show the item result line and no rows, although in the second the units line up; the inputs show the stored answer, in the first run fitted to two gaps (the second empty)
- **AND** with `itemChanged` false no note is shown

#### Scenario: web-student-content/R5-S6 The result belongs to the stored answer, not to what is typed
- **GIVEN** the item of R5-S2 shown with its result, and the student then types "dogs" into "Gap 2" without sending
- **WHEN** the typing happens
- **THEN** the rows keep the answers sent ("cat", "dog") and the marks, the result line and the right answers do not change, and the live region is not written

#### Scenario: web-student-content/R5-S7 The result fits a phone screen in Russian
- **GIVEN** a gap-fill item of 25 gaps all wrong with accepted answers of 20 characters each, in `ru`
- **WHEN** the result is shown at 360 and 320 CSS px
- **THEN** the labels «Пропуск n», the sent answers and the lines «Правильный ответ: …» wrap and are not clipped, the item result «Ждёт проверки учителем» or «Неверно» wraps whole, and the page has no horizontal scroll
- **AND** no row of the result is a tab stop

#### Scenario: web-student-content/R5-S8 A malformed language and an unknown result never break the result
- **GIVEN** a wrong gap with `acceptedAnswers` `[["cat", "kitty"]]` and a content `lang` that is malformed (`"e n"`), the UI language `en`, and in a second run an answers entry whose `result` is the string `"other"`
- **WHEN** the result is shown
- **THEN** in the first run the right answers are listed with the format of the UI language ("Right answer: cat or kitty") and nothing throws
- **AND** in the second run no item result line is shown, the rest of the item is shown as usual, and nothing throws

#### Scenario: web-student-content/R5-S9 The row text starts where the result word starts
- **GIVEN** answered gap-fill, dropdown and matching items with a `correct` and a `wrong` mark in each, on the student's lesson page and on the teacher's results page, at 1280 CSS px and in a second run at 360 CSS px
- **WHEN** the result is shown
- **THEN** in every row every line (the label line, matching's "Your match" line and, for a wrong mark, the right-answer line) starts at the same horizontal position as the word of the item result line above the rows
- **AND** each row's mark icon stays at `--icon-size-small` and is centred under the icon of the item result line

#### Scenario: web-student-content/R5-S10 A changed gap-fill item shows no rows
- **GIVEN** (Playwright against the real backend) a gap-fill item of two gaps answered `["cat", "dog"]`, and the teacher then swaps the two gaps, so the counts still line up
- **WHEN** the student opens the lesson
- **THEN** the note of R5-S5 and the item result line are shown, with no list "Result per gap" and no "Right answer" line
- **AND** the two inputs still hold "cat" and "dog"
