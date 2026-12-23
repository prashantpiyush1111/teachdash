## ADDED Requirements

### Requirement: R5 The student sends a true-false answer

The `View` of `true-false` SHALL be controlled by `answer`, `onAnswer`, `disabled` and `errors` over `(string | null)[]`, one code per statement (`null` for none). It reports the fitted array on mount, `check` marks every unanswered statement, a statement is a `<fieldset disabled>` while busy or held, and a 400 at `answer[i]` marks that statement's fieldset with a message.

#### Scenario: web-item-true-false/R5-S1 The controlled View shows the answer by statement and reports the fitted array
- **GIVEN** the `View` of a true-false content of three statements with `allowNotStated` true and `onAnswer` given (a component test), UI language `en`, and in a second run `ru`
- **WHEN** it is shown with `answer` `undefined`, then with `["true", null, "not-stated"]`, then with `["false", "maybe", 5, "true", "false"]`, then on a fresh mount with `["not-stated", null, null]` and `allowNotStated` false, then on a fresh mount with a content of two statements and an `answer` of that length that fits it, and then rendered again with a content of four statements
- **THEN** with `undefined` nothing is checked and `onAnswer` is called once, on mount, with `[null, null, null]`; with `["true", null, "not-stated"]` "True" of statement 1 and "Not stated" of statement 3 are checked, statement 2 has no pick, and `onAnswer` is not called
- **AND** with `["false", "maybe", 5, "true", "false"]` only "False" of statement 1 is checked (a value that is no offered code, and a non-string, is no pick) and `onAnswer` is called once with the fitted `["false", null, null]`; with `allowNotStated` false the stored `"not-stated"` is fitted to `null`, nothing is checked in statement 1 and `onAnswer` is called once with `[null, null, null]`; a rerender with a misfit `answer` calls nothing
- **AND** on a fresh mount with a fitting `answer` `onAnswer` is not called, and a rerender with a content of four statements calls it once with the answer fitted to the statement count (missing statements `null`, extra ones dropped), never twice for the same value, and only when `answer` does not already fit; the picks live only in `answer`: the `View` keeps no picks of its own while `onAnswer` is given, and a press before the report effect is not overwritten by the old answer

#### Scenario: web-item-true-false/R5-S2 A press reports the whole array and a statement holds one pick
- **GIVEN** the controlled `View` of R5-S1 with three statements, `allowNotStated` true and `answer` `[null, null, null]` (a component test)
- **WHEN** the student presses "False" of statement 1, then "True" of statement 1, then "Not stated" of statement 3, and then, in a browser test at 1280 CSS px on `desktop-chromium`, focuses a group and presses ArrowDown
- **THEN** `onAnswer` is called after each press with the whole array: `["false", null, null]`, `["true", null, null]` and `["true", null, "not-stated"]`; the other statements keep their codes and a radio holds one pick per statement
- **AND** the groups keep their native keys (Tab one stop per group, ArrowDown moves the checked radio and changes it once, Space checks a focused unchecked radio), the `View` has no key handler, and the codes are `true`, `false` and `not-stated`, never the localized words

#### Scenario: web-item-true-false/R5-S3 Send sends one code per statement, and the stored array comes back
- **GIVEN** a lesson page with a true-false item of three statements (`allowNotStated` true; statements "The sun is a star.", "A whale is a fish." and "Water boils at 100 degrees at any height.", right answers `true`, `false` and `false`, none "not stated", so the setting can be switched off later) over the real backend and a log of the requests (a browser test; its component part is over a stubbed lesson), UI language `en`
- **WHEN** the student picks "True", "False" and "Not stated" for the three statements in the stored order and presses "Send"
- **THEN** one `PUT` goes to the item's answer path with the body `{"answer": ["true", "false", "not-stated"]}`, the codes of the stored order, the item shows the result of R6, and the entry has no `answerBody`, so the body is the default `{answer: value}`
- **AND** the body is never `{answer: undefined}`, and a statement the student has not answered is never sent (R5-S4)

#### Scenario: web-item-true-false/R5-S4 Send with an unanswered statement sends nothing and marks every unanswered one
- **GIVEN** a lesson page with the item of R5-S3, "False" picked in statement 2 and statements 1 and 3 left unanswered, a log of every request, UI language `en`, in a second run `ru`, in a third run all three unanswered, and in a fourth run a stored `"not-stated"` in statement 3 with `allowNotStated` now false (a component test over a stubbed lesson, and a browser test over the real backend with the setting switched off by the teacher through the API after the answer was stored; the edit bumps the item version, so on a fresh load the frame also shows the item-changed note of R6-S7, and the run asserts the marks, the message and that no banner is shown, whatever the note)
- **WHEN** the student presses "Send" with the mouse
- **THEN** no request is sent and the item's `check` returns `REQUIRED` at every unanswered statement and nothing else (a statement with a pick, including a pick of the real "Not stated", is not refused); the fieldsets of statements 1 and 3 are marked, each with `aria-invalid="true"`, `tabindex="-1"` and an `aria-describedby` naming its message, and the message "Choose an answer." («Выберите ответ.») stands under that statement's boxes (inside the fieldset, via `ui/UnitMessages` with `inset`: the alert icon and danger `--text-small` text, no number, no `role="alert"`), while statement 2 is not marked
- **AND** focus is on the fieldset of statement 1, the first marked one, by the frame's unit focus; the test asserts the focus and the message and does not assert a focus ring, since `:focus-visible` shows a ring on a script focus only after a keyboard press, so the message is the visible cue and never colour alone (icon and text); the boxes get no danger border, the picks stay, no banner is shown and the live region is not written
- **AND** in the third run all three are marked and focus goes to the first, and in the fourth run the stored `"not-stated"` is fitted to `null` (R5-S1) so statement 3 is marked "Choose an answer."

#### Scenario: web-item-true-false/R5-S5 A pick clears the mark of its statement only, and the next send checks everything again
- **GIVEN** the item of R5-S4 after a failed send, with statements 1 and 3 marked, and in a component test the `View` with `errors` `{0: ["REQUIRED"], 2: ["REQUIRED"]}`
- **WHEN** the student picks "True" in statement 1, and then presses "Send" with statement 3 still unanswered
- **THEN** after the pick statement 1 has no `aria-invalid`, no `tabindex` and no message, its `aria-describedby` is gone, statement 3 stays marked with its message, and no request is sent by the pick
- **AND** the second send finds statement 3 unanswered, sends nothing, marks it again (the frame gives the `View` a new `errors` value and the `View` resets its record of changed statements in the render that receives it, derived from the identity of `errors`, never in an effect, so the frame's focus in the commit that applies the errors finds the marked fieldset) and moves focus to it; a pick in statement 3 and a third send then sends the body of R5-S3
- **AND** the same holds for a message that came from a 400 (R5-S7): it goes as soon as the pick of its statement changes

#### Scenario: web-item-true-false/R5-S6 While busy or held every statement is disabled and focus comes back
- **GIVEN** the item of R5-S3 on the lesson page with the `PUT` held (a browser test; the component part is over a stubbed lesson), and in a second run the answers read failing so that the frame is held
- **WHEN** the student focuses a radio and sends with Enter on it (as R5-S9), while the request is pending, and after it ends; in another run the student presses "Send" with the mouse
- **THEN** while the `PUT` is held every statement is a natively disabled `<fieldset>` and its boxes have `--opacity-disabled`, `cursor: not-allowed` and no hover change, with the checked look kept, "Send" is disabled and reads "Sending…" («Отправка…») at its kept width, and the old result block is `aria-busy` and not dimmed
- **AND** after the Enter send ends focus returns to the radio that had it (enabled again), and after the mouse send it stays on "Send", which a mouse press focuses in Chromium and not in WebKit, so that run asserts focus on "Send" only in Chromium; in the held run the fieldsets and "Send" are natively disabled with no busy label; the boxes use `ChoiceInput` unchanged, since the disabled state comes from the fieldset, and there is no "Clear choice" button, since every statement has a right answer and a pick can always be changed

#### Scenario: web-item-true-false/R5-S7 A 400 at a statement marks its fieldset and shows its message
- **GIVEN** a lesson page with a true-false item of three statements with `allowNotStated` true, a student who loaded it, and then the teacher switches "Allow “not stated”" off through the API (real backend; the item of R5-S3, whose right answers are `true`/`false` only, since the backend refuses the edit with a right answer "not stated"); the student has picked "Not stated" in statement 2 and an answer in each of the others and presses "Send" with the mouse (a browser test), UI language `en`, and in a second run `ru`
- **WHEN** the 400 arrives at `answer[1]`
- **THEN** only the fieldset of statement 2 is marked: it has `aria-invalid="true"`, `tabindex="-1"` and an `aria-describedby` naming its message, and the message stands under that statement's boxes, in the place and look of R5-S4, and reads "This answer is no longer available. Reload the lesson and choose again." («Этот ответ больше недоступен. Загрузите урок заново и выберите ответ снова.»)
- **AND** every code at `answer[i]` (INVALID_TYPE, INVALID_FORMAT and any unknown code) reads this text, with no branch per code (a component test with `errors` of each code); focus is on that fieldset by the frame, with no focus ring asserted, the picks stay, no banner is shown and no other statement is marked
- **AND** in a component test `errors` `{5: ["INVALID_FORMAT"]}` on three statements marks no fieldset and draws nothing at any statement (web-student-content R4-S17), and a 400 that carries both `answer` and `answer[i]` shows only the frame's banner (R4-S16), no statement marked

#### Scenario: web-item-true-false/R5-S8 A 400 at the answer, a missing item, a locked answer and any other failure are the frame's banners
- **GIVEN** the item of R5-S3 and the failures: a 400 at `answer` (the teacher added a statement after the load, so the length is wrong), a 404, a 409 locked answer, a 413 and a network error, on the real backend or stubs
- **WHEN** the student presses "Send" with every statement answered
- **THEN** a 400 at `answer` shows the frame's item-changed banner with "Reload" (web-student-content R4-S11), no fieldset is marked and no message is shown; the other failures show the banners of web-student-content R4-S12 and R4-S13
- **AND** the picks stay in every case, and the entry adds no text of its own for these

#### Scenario: web-item-true-false/R5-S9 Enter on a radio sends natively and the entry adds no key handler
- **GIVEN** the lesson page of R5-S3 with every statement answered, in Chromium and in WebKit (a browser test)
- **WHEN** the student focuses a radio and presses Enter
- **THEN** the form submits as it does for "Send" (a request is sent with the picks as they stand) and a result line appears, since the native radio submits a form on Enter; with an unanswered statement the same press is refused by `check` as in R5-S4 and sends nothing
- **AND** the entry has no `keydown` handler on the boxes, and Space and ArrowDown behave as in R5-S2

#### Scenario: web-item-true-false/R5-S10 The statements, messages and Send fit a phone in English and Russian
- **GIVEN** a true-false item of 25 statements, one of 500 characters and one with a word of 100 letters with no space, with `allowNotStated` true, and a student page at 360 CSS px and at 320 CSS px, UI language `en` and `ru`, with Send pressed with nothing picked (a browser test, `phone-chrome` and `phone-safari`)
- **WHEN** the page is shown and the check has marked every statement
- **THEN** the fieldsets are full width in one column, the boxes wrap as R4-S5 says, the messages wrap, "Send" is full width below 64rem, the page has no horizontal scroll, and the marked fieldset that has focus is not hidden by the tab bar
- **AND** a touch pointer shows no sticky hover border and the boxes keep at least `--control-height`

### Requirement: R6 The result and the stored answer of a true-false item

The `AnswerResult` of `true-false` SHALL draw one stacked row per statement with `ui/ResultRows`: the mark icon with a hidden word, the statement text, "Your answer: <word>" or "No answer", and for a wrong statement "Right answer: <word>". After a reload the stored picks are checked; a changed item shows the frame's note and no rows. The teacher's results page shows the same rows.

#### Scenario: web-item-true-false/R6-S1 A correct result has a row for every statement
- **GIVEN** a lesson page with a true-false item (statement 1 "London is the capital of France." right answer false; statement 2 "Water boils at 100 degrees Celsius at sea level." right answer true; statement 3 "The guide speaks Italian." right answer not stated, `allowNotStated` true), an answer sent with "false", "true" and "not-stated", UI language `en`, and in a second run `ru` with a Russian item (a component test over a stubbed lesson, and a browser test over the real backend)
- **WHEN** the result is read back
- **THEN** the frame shows the item line "Correct" (icon and word) and under it an ordered list named "Result per statement" («Результат по утверждениям») of three rows, laid out by `ui/ResultRows` with `layout="stacked"` and one `ResultRow` each: a `right` icon with the hidden word "Correct", the statement text in weight 600 with the content `lang`, no statement number, and "Your answer: False", "Your answer: True" and "Your answer: Not stated" («Ваш ответ: Неверно», «Ваш ответ: Верно», «Ваш ответ: Не указано»)
- **AND** no row has a "Right answer" line, the words are the existing `items.trueFalse.answer.*` texts shown in the UI language, the statement texts go through `PlainText` with the content `lang` and are shown literally, and `src/items/true-false/` holds no CSS rule for rows or messages: the rows and the messages are the CSS of `ui/ResultRows` and `ui/UnitMessages`

#### Scenario: web-item-true-false/R6-S2 A wrong result marks each statement and gives the right answer under a wrong one
- **GIVEN** the item of R6-S1 with the answer "true", "true" and "false", a real backend, UI language `en` and in a second run `ru`
- **WHEN** the result is read back
- **THEN** the item line is "Not correct" and the rows are drawn for every statement whatever the item result is: statement 1 is a `wrong` row (danger text, hidden word "Not correct"), "Your answer: True" and the muted line "Right answer: False"; statement 2 is a `right` row with "Your answer: True" and no right-answer line; statement 3 is `wrong`, "Your answer: False" and "Right answer: Not stated"
- **AND** the right answer is the word of `acceptedAnswers[i][0]` and the mark is the backend's `marks[i]`, the client compares nothing, and the item is `correct` only when every mark is `correct`; the rows are `--space-group` apart (computed style), the lines inside a row at most `--space-adjacent` apart, the text wraps anywhere and is never clamped

#### Scenario: web-item-true-false/R6-S3 A missing or unknown answer reads "No answer" or shows no answer line
- **GIVEN** the `AnswerResult` of the entry over a content of three statements with `marks` `["wrong", "correct", "wrong"]`, `acceptedAnswers` `[["true"], ["false"], ["true"]]`, UI language `en`, in a second run `ru`, and the answers `[null, "false", "maybe"]`, `[null, "false", 7]` and a stored answer with an unknown code in `acceptedAnswers` `[["true"], ["false"], ["perhaps"]]` (component tests over the entry, and a browser test over the real backend for a stored `null`)
- **WHEN** it is rendered
- **THEN** a `null` element of `answer` reads "No answer" («Нет ответа») and, on its wrong mark, "Right answer: True"; an answer code that is none of `true`, `false` and `not-stated` (or not a string) shows no "Your answer" line and never the raw code, and a right-answer code that is none of the three shows no "Right answer" line
- **AND** the row keeps its mark from `marks` whatever the answer text is, and a stored `null` in a wrong item still draws a row for that statement

#### Scenario: web-item-true-false/R6-S4 After a result the picks stay editable, the boxes carry no marks, and a new send replaces the rows
- **GIVEN** the wrong result of R6-S2 on the lesson page
- **WHEN** the student changes a pick in statement 1 and then presses "Send" again
- **THEN** after the change the rows, the marks and the item line are unchanged (they belong to the stored answer, web-student-content R5-S6), the boxes carry no result mark, and no message is shown
- **AND** after the new send is read back the rows and the line follow the new answer, and the old block stays `aria-busy` while the request runs

#### Scenario: web-item-true-false/R6-S5 Rows that do not line up are not drawn
- **GIVEN** the `AnswerResult` of the entry (a component test) with a content of three statements, UI language `en`
- **WHEN** it is given `marks` of two entries, then `acceptedAnswers` of two arrays, then `answer` of two entries, then `answer` that is not an array, then a mark that is neither `correct` nor `wrong`, then an accepted list that is not a list of strings, then valid inputs of three statements
- **THEN** each of the first six renders nothing (the item line alone stays, the frame's), and the last renders three rows
- **AND** the check uses `isMarkList` and `isAcceptedList` of `items/resultUnits.ts`, and the component never throws for a content with no statement

#### Scenario: web-item-true-false/R6-S6 A reload shows the stored picks and the result
- **GIVEN** a lesson page whose stored answer for the true-false item is `["true", null, "not-stated"]` with its result (a component test over the page, and a browser test over the real backend after a reload)
- **WHEN** the page is shown
- **THEN** "True" of statement 1 and "Not stated" of statement 3 are checked, statement 2 has no pick, no message or banner is shown, nothing is announced for the picks, and the result block is as stored: the item line and the rows ("No answer" for statement 2)
- **AND** the `View` is editable, a stored code that is not offered (a `"not-stated"` while `allowNotStated` is false, an unknown code) is fitted to no pick with no message until Send, and the fitted array is reported on mount (R5-S1)

#### Scenario: web-item-true-false/R6-S7 A changed item shows the note and no rows, and the picks that no longer exist are dropped
- **GIVEN** a stored answer sent before the teacher rewrote a statement and switched "Allow “not stated”" off, with `itemChanged` true and the marks and the accepted answers of the snapshot (a component test over the page, and a browser test over the real backend with two sessions), UI language `en` and `ru`, and the merged frame
- **WHEN** the page is shown
- **THEN** the frame shows the neutral note "The teacher changed this item after your answer." above the item line and draws no rows, since it renders `AnswerResult` only when the item is not changed (web-student-content R4), while the `View` shows the stored picks that are still offered
- **AND** a stored `"not-stated"` that is no longer offered is dropped silently (nothing checked, no message until Send), and the entry has no `itemChanged` prop

#### Scenario: web-item-true-false/R6-S8 The rows fit a phone screen in English and Russian
- **GIVEN** a wrong result of a true-false item of 25 statements, one of 500 characters and one with a word of 100 letters, a student page at 360 CSS px and at 320 CSS px, UI language `en` and `ru` (a browser test, `phone-chrome` and `phone-safari`)
- **WHEN** the result is shown
- **THEN** the rows are one column, the statement texts, the answers and the right-answer lines wrap anywhere and are never clamped, the text of a row starts under the result word, and the page has no horizontal scroll
- **AND** "Send" is full width below 64rem

#### Scenario: web-item-true-false/R6-S9 The teacher's results page shows the same rows, with no content language when the course read failed
- **GIVEN** a student's wrong answer to a true-false item and the teacher's results page `/teacher/courses/<courseId>/students/<studentId>/lessons/<lessonId>` at 1280 and 360 CSS px, UI language `en` and `ru`, with the course read failed so the page passes `lang` `''` (a component test over `AnswerResultItem` with `lang` `''`, and a browser test that stubs the course read), and in a second run the course language `en`
- **WHEN** the page is shown
- **THEN** the item shows the same rows as the student's page (marks with hidden words, the statement, "Your answer" or "No answer", "Right answer" for a wrong statement), the content is `project(payload)` of the stored payload, and no `lang` attribute is set on the texts when the language is `''`; in the second run the texts carry `en`
- **AND** no code of the page changes, the `web-course-students` requirements are not modified since the page renders the entry's `AnswerResult` generically, and a statement that no longer lines up draws no rows

## MODIFIED Requirements

### Requirement: R1 The True or false type, its draft and its row

The client SHALL register the item type `true-false` ("True or false", short name "T / F") as the eighth registry entry, in the picker group "Questions" after Multiple choice. A new item opens as a draft (`initialPayload` is `null`, `draftPayload` is one statement answered True with "Allow “not stated”" off) and the first Save creates it. `project` gives the student's shape and `outlineText` the first line of the first statement.

#### Scenario: web-item-true-false/R1-S1 The true-false entry
- **GIVEN** the application's registry, the UI language `en` and in a second run `ru` (unit tests of the entry)
- **WHEN** the entry of the code `true-false` is read and its functions are called with the content language `"en"` and again with `"ru"`
- **THEN** it is the eighth entry of the registry (index 7), after Theory, gap fill, the list choice, Matching, Multiple choice (web-item-test R1), Number answer (web-item-numeric R1) and Written answer (web-item-free-text R1, the seventh entry, which stays so), and the picker lists it second in the group "Questions", after Multiple choice and before Number answer, because the picker takes its order from the catalogue; its names are the keys `items.types.trueFalse.short`, `.full` and `.description` of the catalogue ("T / F", "True or false", "Statements the student marks true or false."; «Верно?», «Верно или неверно», «Утверждения, которые ученик отмечает верными или неверными.»), and its icon is `tTrueFalse`
- **AND** `initialPayload("en")` and `initialPayload("ru")` return `null`, and `draftPayload("en")` and `draftPayload("ru")` return `{"allowNotStated": false, "statements": [{"text": "", "answer": "true"}]}`, a new object on each call, whatever the content language is
- **AND** the entry has an `AnswerResult` (web-item-true-false R6) and a `check` (R5) and no `answerBody`: the student's answer is sent as the default body `{answer: value}`

#### Scenario: web-item-true-false/R1-S2 `project` gives the student's shape in the stored order and never the answer
- **GIVEN** the `true-false` entry (a unit test) and the payload of the three statements of R2-S1 with their answers and `allowNotStated` true, and the payloads: a statement with a blank (whitespace-only) text between two good ones; a statement whose text is a no-break space alone; two statements with the same text; `allowNotStated` absent, `null`, `"yes"` and `false`; `null`; `{"statements": "x"}`; statements holding a `null`, a number, an array and a statement with a non-string text
- **WHEN** `project` is called with each, twice with the first
- **THEN** the first result is an object with the keys `allowNotStated` and `statements` only: `allowNotStated` the boolean `true`, and `statements` an array of `{"text"}` in the stored order, the same in both calls, never shuffled or rotated, with no `answer` anywhere in its JSON
- **AND** a statement with a blank or non-string text and every element that is not an object are left out, a no-break space alone is kept (it is not blank, as `items/isBlank.ts` reads it), and two statements with the same text are both kept as typed
- **AND** `allowNotStated` is `true` only when the payload holds the boolean `true`, so absent, `null`, `"yes"` and `false` give `false`; `null`, a non-array `statements` and a payload with nothing left give `{"allowNotStated": false, "statements": []}` without throwing

#### Scenario: web-item-true-false/R1-S3 `outlineText` gives the first line of the first statement and never throws
- **GIVEN** the `true-false` entry (a unit test), and the payloads: the statements "Water boils at 100 degrees Celsius at sea level." and "The Earth is flat."; a first statement with a blank text and a second with "Pick"; a first statement whose text is "line one", a newline and "line two"; a first statement whose text is a newline, a newline and "late line"; `{"statements": []}`; `null`; `{"statements": "x"}`; `{"statements": [null, {"text": "go", "answer": "true"}]}`; `{"statements": [{"text": 5}]}`
- **WHEN** `outlineText` is called with each
- **THEN** the results are "Water boils at 100 degrees Celsius at sea level.", "" (the first statement is blank, so nothing, with no look at the later ones), "line one", "late line" (the first non-blank line, `firstLine` of `items/text.ts`), "", "", "", "go" (a `null` statement is skipped) and "" (a non-string text counts as blank)
- **AND** the result is never clamped or ended with an ellipsis, and the function never throws, since the rows call it for every item, a corrupt one too

#### Scenario: web-item-true-false/R1-S4 The row shows the icon, the short name and the statement, wrapped, and the picker the new entry
- **GIVEN** a part with a theory item "Hello, my name is Anna." and a true-false item whose first statement is "Water boils at 100 degrees Celsius at sea level, which is why mountaineers need more time to cook rice high in the mountains.", at 80rem and wider and at 360 CSS px, UI language `en`, and in a second run `ru` with the first statement «Вода кипит при ста градусах Цельсия на уровне моря, поэтому в горах рис варится дольше, чем в долине.» (a browser test against the real backend); and, in a stubbed component run (a stubbed `GET`: states the backend refuses to store), a third true-false item whose first statement is blank, a fourth whose payload is corrupt (`{"statements": 5}`), and four items whose first statements are `<b>x</b>`, `**a**`, `$$a$$` and `[l](u)`
- **WHEN** the teacher opens the lesson page, and chooses the true-false row, and in a further step opens the picker
- **THEN** the row has the muted icon `tTrueFalse` and the short name "T / F" (Russian «Верно?») in the type column, which fits `--type-label-width` without breaking the word (web-content-items R13-S1), and the whole first line of the first statement wrapped on as many lines as it needs, never clamped; in the stubbed run the rows of the blank and of the corrupt item show the short name alone
- **AND** in the stubbed run the outline rows of the four literal items show the text as the characters `<b>x</b>`, `**a**`, `$$a$$` and `[l](u)`, with no `b`, `strong`, `a` or formula element made from them: the outline row and the View legend (R4-S1) are the places where a statement's text is shown, and both show it literally
- **AND** the accessible name of the row is "T / F, " followed by the whole text of the row, the selected row is marked as the other rows are, the editor heading of the item is "True or false" («Верно или неверно»), and the page has no horizontal scroll at 360 CSS px
- **AND** the picker shows the group "Questions" («Вопросы») with the entries "Multiple choice", "True or false" (600, with the muted line "Statements the student marks true or false.", Russian «Утверждения, которые ученик отмечает верными или неверными.»), "Number answer" and "Written answer", before the group "Order and match" (web-content-items R2-S2), and the entry has its icon `tTrueFalse`

#### Scenario: web-item-true-false/R1-S5 A pick of "True or false" opens the draft and the first Save creates the item, against the real backend
- **GIVEN** the real backend, a teacher with a course whose target language is `en`, a lesson with a part holding no item, and the picker open, at 1280 CSS px (`desktop-chromium`) and in a second and a third run at 360 CSS px (`phone-chrome` and `phone-safari`)
- **WHEN** the teacher activates the entry "True or false", types "Water boils at 100 degrees Celsius at sea level." into the statement, and presses "Save" once
- **THEN** after the pick no request of any kind has been sent, the editor shows one statement with its text empty and the radio "True" checked, "Allow “not stated”" unchecked, the counter "Statements: 1 of 25", "Up", "Down" and "Remove statement" natively `disabled`, and the muted preview line "Appears here after you save the item." stands in place of the box (web-content-items R15-S1, R15-S2)
- **AND** at 1280 CSS px the part holds one row "T / F, Not saved yet" with `?item=new`; at 360 CSS px no draft row is shown, since the outline is not shown (R15-S3), and `?item=new` is in the address
- **AND** after "Save" exactly one `POST` is sent with the body `{"type": "true-false", "payload": {"allowNotStated": false, "statements": [{"text": "Water boils at 100 degrees Celsius at sea level.", "answer": "true"}]}}` and no `title` key (R16-S1)
- **AND** the answer 201 gives the new id in the address, the note "Saved", the preview box with the View, and focus on the editor heading (R16-S2); at 1280 CSS px the part holds exactly one row "T / F, Water boils at 100 degrees Celsius at sea level." with the new id, and at 360 CSS px the editor view stays (R16-S3), and after the title bar's back button the outline shows that one row

#### Scenario: web-item-true-false/R1-S6 Discarding an edited true-false draft sends nothing, against the real backend
- **GIVEN** the draft of R1-S5 open and edited with text in the statement, at 1280 CSS px and in two runs at 360 CSS px
- **WHEN** the teacher presses "Discard", and then "Discard changes"
- **THEN** "Discard changes?" is asked first (web-content-items R17-S2), and after "Discard changes" focus is on the part's "Add item" and the part holds no item: at 1280 CSS px the draft row is gone, at 360 CSS px the outline is shown (R17-S7) with no draft row
- **AND** no `POST` and no other request of the item was sent during the run

### Requirement: R4 The interactive view and the preview

The `View` SHALL show each statement as a fieldset with the statement as its legend and native radios "True" and "False" (and "Not stated" when allowed) under it, in a wrapping row of option boxes, in the stored order, over its own state without `onAnswer`. Without `onAnswer` (the preview and the lesson preview page) it sends nothing and has no "Send" button; on the student page it is controlled and sent (R5, R6).

#### Scenario: web-item-true-false/R4-S1 The view shows a fieldset per statement with the legend and the option boxes
- **GIVEN** a true-false content `{"allowNotStated": true, "statements": [{"text": "London is the capital of France."}, {"text": "Water boils at 100 degrees Celsius at sea level."}, {"text": "The guide speaks Italian."}]}` (a component test of the `View`), UI language `en`, content language `en`; in a second run `allowNotStated` false; in a third run the UI language `ru` with «Москва — столица России.» and «Гид говорит по-итальянски.»; and in a fourth run the texts `<b>x</b>`, `**a**`, `$$a$$` and `[l](u)` as statements, and a statement of two lines
- **WHEN** the `View` is shown with no `answer`, `onAnswer`, `disabled` or `errors` prop
- **THEN** three fieldsets stand in the stored order, each with a `<legend>` that holds the statement text through the shared plain text component (in the content language as `lang`, line breaks kept, wrapping anywhere), and no statement number
- **AND** under each legend stand the labels "True", "False" and "Not stated" (Russian «Верно», «Неверно», «Не указано»), each a `<label>` holding a native `<input type="radio">` unchecked and the word, in a wrapping row; in the second run only "True" and "False"
- **AND** in the fourth run each text is shown literally: the text nodes hold the characters `<b>x</b>`, `**a**`, `$$a$$` and `[l](u)`, and the markup has no `b`, `strong`, `a` or formula element made from them; the statement text is shown in two places, the View's legend and (through it) the preview, the lesson preview page and the student page, and the outline row (R1-S4), both literal, so a later change of the text rendering is made in those two places
- **AND** there is no hint line per statement, no live region, no `correct` or `answer` flag and no `data-*` attribute that tells a right answer in the DOM, and no key handler of the page

#### Scenario: web-item-true-false/R4-S2 One answer per statement, and the keys are the browser's
- **GIVEN** the `View` of R4-S1 with three statements and `allowNotStated` true, UI language `en`, in a component test and, for the keys, a browser test on Linux Chromium at 1280 CSS px on `desktop-chromium` (the key run is skipped with `test.skip` on `phone-chrome`, `phone-safari` and any WebKit run, as R2-S5), in `en` and in `ru`
- **WHEN** the teacher presses the box "False" of statement 1 (the text of the label, not the input), then "True" of statement 1, then "Not stated" of statement 3, and in the browser test tabs from the editor to the View, then presses ArrowDown inside a group, and Space
- **THEN** after "False" its radio is checked and the box shows the checked look, after "True" only "True" is checked, and the other statements are unchanged; a press on a box's text changes its native input once (the box is one hit target); no request is sent, no result, mark or check button is shown
- **AND** after the editor's controls the Tab goes through the View's fieldsets in order, each group being one stop (the checked radio, or the first when none is checked), ArrowDown moves the checked radio to the next one and changes it once, Space checks a focused unchecked radio, Enter and Escape do nothing of the page's (no dialog, no request, no submit, since the preview is outside the editor form), with no key handler of the page

#### Scenario: web-item-true-false/R4-S3 Radio groups never merge, in one View or between Views on a page
- **GIVEN** two items of the type `true-false` on one page (the lesson preview page), each with two statements, and the radio `name`s read from the DOM (a component test)
- **WHEN** the teacher picks "True" in statement 1 of the first item, then "False" in statement 1 of the second, then "False" in statement 2 of the first
- **THEN** each of the four radio groups has its own `name` (one `useId()` of its View instance plus the statement index), every pick stays checked in its own group, and no pick unchecks another group's radio
- **AND** the names carry no hint of a right answer, and a re-render does not change them

#### Scenario: web-item-true-false/R4-S4 The look of an option box: idle, hover, checked and focused
- **GIVEN** the `View` of R4-S1 in the preview at 1280 CSS px, with one radio checked and the others idle (a browser test with computed styles)
- **WHEN** the boxes are measured, one is hovered with a pointer and one input is focused with the keyboard
- **THEN** an idle box has the `--color-surface` fill, a `--border-width` `--color-control-border` border, the radius `--radius`, `--text-reading`, the text colour `--color-text`, a minimum height of `--control-height`, `--space-group` padding, `touch-action: manipulation`, and a native input inset like text and `--space-inline` from the word, with `accent-color` `--color-accent`, the look of the option rows of web-item-test R3-S5 with the width of its content
- **AND** a box whose input is checked (`:has(input:checked)`) has the `--color-accent-subtle` fill and a `--border-width-strong` `--color-accent` border with the padding reduced by one border width (the text does not move), and no 3px bar; the native mark shows the state too, so colour is never the only cue
- **AND** under a pointer the border of an idle box is `--color-text-muted` (only under `@media (hover: hover)`), a hovered checked box keeps its accent edge, the keyboard focus ring on the input (2px with the offset of 2px) is complete, lies inside its box and never touches the box's edge or a neighbouring box, and the changes of fill and border colour are not animated under `prefers-reduced-motion`

#### Scenario: web-item-true-false/R4-S5 The boxes are content-sized, wrap by a rule read from the DOM and never touch
- **GIVEN** a true-false item with `allowNotStated` true and three statements, one of 500 characters with line breaks and one holding a word of 100 letters with no space, in the preview box at 360 CSS px (box 312), and on `desktop-chromium` at 1280 (tree shown, box 527), 1440 (tree shown, 616), 1440 (tree hidden, 427.5), 1600 (tree shown, 395.5) and 1920 (tree shown, 555.5) CSS px, and on the lesson preview page at 1280 CSS px (a browser test), in `en` and in `ru`; for information, the three boxes with their gap of `--space-inline` measured 331.1 CSS px wide in `en` and 387.6 in `ru`
- **WHEN** the `View` is shown
- **THEN** in every run the boxes stand under the statement in a wrapping row, content-sized (not full width) and `--space-inline` apart in the row and between rows, the legend is `--space-group` above its row so it is closer to its own boxes than to the next statement's legend, and no container query and no side-by-side layout of the statement and the boxes exists
- **AND** in every run a row is one line exactly when the sum of its three box widths plus two gaps is at most the row's content width, both read from the DOM in the run; a wrapped row has the third box below the first, and no box touches the box beside it or above it
- **AND** in `ru` in the preview box at 360 CSS px the row is two lines (387.6 against 312, 75.6 over), a fixed assertion since the margin is large; no other wrap is asserted by a number: not `en` at 360 (19.1 over in this engine), not `ru` at 1600 shown (7.9 spare), not any width where the margin is small, since the font and the engine move the widths
- **AND** in every case no box is wider than the row, the legend and the word of 100 letters wrap anywhere and are never clamped, the lists and the page have no horizontal scroll (at 360 CSS px too, web-client R7), the native box of a radio is centred on its word's line (within 1 CSS px), and a focused box is not hidden by the sticky footer or the tab bar

#### Scenario: web-item-true-false/R4-S6 Picks are local, kept by statement index while the statement keeps its text, and the controlled props are ignored
- **GIVEN** the `View` of R4-S1 with "True" picked in statement 1 and "Not stated" in statement 2, then rendered again with the content where the text of statement 1 is changed, then with `allowNotStated` false, then with `allowNotStated` true again, then with a third statement given a pick, removed and added again as the last one with another text, then with the first statement removed so that the others shift, then with `answer`, `onAnswer`, `disabled` and `errors` props given (a component test)
- **WHEN** the content changes as said, and a box is pressed in the last run
- **THEN** a pick survives only while the projected statement at its index keeps the same text: after the retyped text the pick of statement 1 is dropped and statement 1 is shown unchecked, and the pick of statement 2 stays; after `allowNotStated` is false the pick "Not stated" of statement 2, an answer that no longer exists, is dropped and the other state stays, and after `allowNotStated` is true again statement 2 is shown unchecked, since the dropped pick does not come back
- **AND** a pick for a statement index that no longer exists is dropped, and a statement added again at that index is shown unchecked
- **AND** when the first statement is removed and the others shift, the pick of a shifted statement is dropped unless the statement now at its index has the same text, so no pick lands on another statement
- **AND** with the controlled props given the `View` is controlled (web-item-true-false R5): the picks shown are `answer`, a press calls `onAnswer` with the whole array and changes no state of its own, `disabled` disables the boxes and `errors` marks the statements; the local picks of the runs above are the mode without `onAnswer`, which the previews and the lesson preview page use

#### Scenario: web-item-true-false/R4-S7 The preview follows the typed statements and the setting and keeps the picks by index
- **GIVEN** a selected true-false item with the statements of R2-S1, in the editor at 80rem and wider (a component test, the preview delay passed), with "True" picked in statement 1 and "Not stated" in statement 3 in the preview (a pick survives only while the projected statement at its index keeps the same text)
- **WHEN** the teacher types "s" at the end of the text of statement 1, and in further runs changes the text of statement 2, adds a statement and fills it, presses "Down: Statement 1", unchecks "Allow “not stated”" and checks it again, and clears the text of statement 2
- **THEN** after the preview delay the preview shows the current statements; in the first run the statement reads "…s" and its pick is dropped (its text changed), while the pick of statement 3 stays
- **AND** in the second and third runs the picks stay (the text of statement 2 is not picked) and the new statement appears unpicked; in the fourth run the pick of statement 1 is dropped (another text now stands at index 0) and the pick of statement 3 stays (the same text at index 2) (a pick follows its index and its text, preview only); in the fifth run the preview shows "True" and "False" only while the setting is off, the pick "Not stated" is dropped and it does not come back when the setting is checked again; in the sixth run the statement with a blank text is left out of the preview, statement 1 keeps its pick, and the pick of statement 3 (index 2, where no statement stands now) is dropped, so statement 3, now at index 1, shows unchecked (no pick stands at index 1)
- **AND** the statements are shown in the stored order in every run, never shuffled, and the preview never shows an answer of the item, whatever the editor holds

#### Scenario: web-item-true-false/R4-S8 The preview of an empty or incomplete item and the resets
- **GIVEN** a selected true-false item whose statements have every text cleared by the teacher, in a second run one complete statement and one statement with a blank text, and in a third run a draft with whatever is typed
- **WHEN** the preview is shown
- **THEN** the first run shows the muted line "The text appears here as students will see it." («Здесь появится текст так, как его увидят ученики.») in the box and no fieldset, the second shows the one complete statement only, and the preview of a draft shows the muted line of web-content-items R15-S2 and no box, whatever is typed
- **AND** in further runs with a pick made, the picks are cleared by a confirmed "Discard changes", by "Load saved version" (web-content-items R8-S17) and by opening another item, including another true-false item: the preview is keyed by the item id and its resets, as the preview of a gap-fill item is (web-content-items R11-S3)

#### Scenario: web-item-true-false/R4-S9 The lesson preview page shows the statements and sends nothing
- **GIVEN** a lesson with a true-false item of two statements, a theory item and a log of every request the page makes, the lesson preview page (web-content-items R21, R22) at 1280 CSS px and at 360 CSS px, UI language `en`
- **WHEN** the page is shown and the teacher picks an answer in each statement and changes the pick
- **THEN** the item shows its title when it has one, each statement as a fieldset with its legend and the option boxes in the reading column, in the stored order, with the picks as checked radios, and the page mounts the `View` for this type where it showed "This item cannot be shown yet." before
- **AND** no request is sent for the picks, nothing is announced by the View itself, there is no form and no button of the item besides the native inputs, and the DOM holds no `data-*` attribute that tells a right answer

#### Scenario: web-item-true-false/R4-S10 Until #536 a student sees the live statements and no Send button
- **GIVEN** the application's registry and a student's lesson page holding a true-false item (its `content` the student's shape `{"allowNotStated": true, "statements": [{"text": ...}, ...]}` as the backend gives it, and in another item `{"statements": [...]}` with `allowNotStated` absent), a theory item and an item of an unregistered type, in a component test over a stubbed lesson in `en` and in `ru`, and a browser test at 360 CSS px (the phone projects set the viewport to 360) and at 1280 CSS px (the item column measured in this change: 336 CSS px at 360 and 640 at 1280)
- **WHEN** the page is shown and the student picks an answer
- **THEN** each true-false item shows its statements in exactly the order received (the `View` never shuffles them), with "Not stated" only where `allowNotStated` is true, in the answer form with one "Send" button, since its entry has an `AnswerResult` (web-student-content R3-S3); the pick is shown as a checked input, and a pick alone sends no request (only "Send" does, R5-S3)
- **AND** the wrap follows the rule of R4-S5 read from the DOM in the run (one row exactly when the box widths plus the gaps are at most the row's content width; for information the three boxes are 331.1 in `en` and 387.6 in `ru` against 640 at 1280 and 336 at 360), with no horizontal scroll; the one fixed assertion is `ru` at 360 CSS px, two rows (387.6 against 336, 51.6 over); `en` at 360 (4.9 spare) and `ru` at 412 (0.4 spare) are not asserted
- **AND** this is the answer form of R5 and R6: the line "This item cannot be shown yet." is not shown for this type, the unregistered item keeps its muted line and the theory item is shown as usual
