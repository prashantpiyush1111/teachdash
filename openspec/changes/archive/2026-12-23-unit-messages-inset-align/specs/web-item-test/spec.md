## MODIFIED Requirements

### Requirement: R5 The student sends a test answer

The `View` of `test` SHALL be controlled by `answer`, `onAnswer`, `disabled` and `errors` over `number[][]`, the option indexes picked in each question (`[]` for none). It reports the fitted array on mount, the entry sends it as `{answer: value}` with no `check`, a question is a `<fieldset disabled>` while busy or held, a single-choice question has a "Clear choice" button, and a 400 at `answer[i]` marks that question's fieldset with a message.

#### Scenario: web-item-test/R5-S1 The controlled View shows the answer by option index and reports the fitted array
- **GIVEN** the `View` of a test content of three questions (a radio question of 3 options, a checkbox question of 3 options, a radio question of 2 options) with `onAnswer` given (a component test), UI language `en`, and in a second run `ru`
- **WHEN** it is shown with `answer` `undefined`, then with `[[1], [0, 2], []]`, then with `[[5], [0, 0, 7, 2], [0, 1]]`, then, on a fresh mount, with a content of two questions and an answer of that length that fits it, and then rendered again with a content of four questions
- **THEN** with `undefined` nothing is checked and `onAnswer` is called once, on mount, with `[[], [], []]`; with `[[1], [0, 2], []]` the option 2 of question 1 and the options 1 and 3 of question 2 are checked and `onAnswer` is not called
- **AND** with `[[5], [0, 0, 7, 2], [0, 1]]` nothing is checked in question 1 (the index 5 does not exist), the options 1 and 3 of question 2 are checked, and in the radio question 3 only the last valid pick shows; `onAnswer` is called once with the fitted `[[], [0, 2], [1]]`, a rerender with a misfit `answer` calls nothing; on a fresh mount with a content of two questions and a rerender with a content of four questions it is called once with the answer fitted to the question count (missing questions `[]`, extra ones dropped), never twice for the same value, and only when `answer` does not already fit
- **AND** the picks live only in `answer`: the `View` keeps no picks of its own while `onAnswer` is given, and a press before the report effect is not overwritten by the old answer

#### Scenario: web-item-test/R5-S2 A press reports the picks by question in ascending option order
- **GIVEN** the controlled `View` of R5-S1 with `answer` `[[], [], []]` (a component test)
- **WHEN** the student presses the option 3 and then the option 1 of the radio question 1, the options 3, 1 and 2 of the checkbox question 2 in that order, and then the option 1 of question 2 again
- **THEN** `onAnswer` is called after each press with the whole array: the radio press gives `[[2], [], []]` and then `[[0], [], []]` (a radio holds one pick), the checkbox presses give `[[0], [2], []]`, `[[0], [0, 2], []]` and `[[0], [0, 1, 2], []]`, and the last press gives `[[0], [1, 2], []]`; the indexes of a question are always in ascending order
- **AND** the radio group of a question keeps its native keys (ArrowDown moves the checked radio and changes it once, Space toggles a checkbox), with no key handler of the page

#### Scenario: web-item-test/R5-S3 Send sends the picks of every question, `[]` for an unanswered one, with no client check
- **GIVEN** a lesson page with a test item of three questions (radio, checkbox, a radio question with no correct option) over the real backend, and a log of the requests (a browser test; its component part is over a stubbed lesson), UI language `en`
- **WHEN** the student presses "Send" with nothing picked, then picks "run" in question 1 and "red" and "blue" in question 2, then presses "Send"
- **THEN** both presses send a request (no `check` stops a send): the first body is `{"answer": [[], [], []]}` and the second `{"answer": [[0], [0, 2], []]}`, option indexes of the stored order, and the item shows the result of R6
- **AND** the entry has no `answerBody`, so the body is the default `{answer: value}`; the body is the one of the last pick, never `{answer: undefined}` or `null` for an unanswered question

#### Scenario: web-item-test/R5-S4 While busy or held every question is disabled and focus comes back
- **GIVEN** the item of R5-S3 on the lesson page with the `PUT` held (a browser test; the component part is over a stubbed lesson), and in a second run the answers read failing so that the frame is held
- **WHEN** the student presses "Send" with the focus on an option, while the request is pending, and after it ends
- **THEN** while the `PUT` is held every question is a natively disabled `<fieldset>` (so its "Clear choice" button is disabled too) and its rows have `--opacity-disabled`, `cursor: not-allowed` and no hover change, with the checked look kept, "Send" is disabled and reads "Sending…" («Отправка…») at its kept width, and the old result block is `aria-busy` and not dimmed
- **AND** after the request ends focus returns to the option that had it (enabled again), else to "Send"; in the held run the fieldsets and "Send" are natively disabled with no busy label; the options use `ui/Choice` unchanged, since the disabled state comes from the fieldset

#### Scenario: web-item-test/R5-S5 A 400 at a question marks its fieldset and shows its message
- **GIVEN** a lesson page with a test item of three questions, a student who loaded it, and then the teacher turns "Several answers are correct" off in question 2 through the API (real backend); the student has picked two options in question 2 and one option in each of the others and presses "Send" with the mouse (a browser test), UI language `en`, and in a second run `ru`
- **WHEN** the 400 arrives at `answer[1]`
- **THEN** only the fieldset of question 2 is marked: it has `aria-invalid="true"`, `tabindex="-1"` and an `aria-describedby` naming its hint and its message; the message stands under the options of that question (inside the fieldset, via `ui/UnitMessages` with `inset`: the alert icon and danger `--text-small` text, no number, no `role="alert"`), its text starting at the same inline position as the text of the option rows (within 1 CSS px, measured at 1280 and at 360 CSS px), and reads "This answer is not valid. Reload the lesson and answer this question again." («Этот ответ недопустим. Загрузите урок заново и снова ответьте на этот вопрос.»)
- **AND** focus is on that fieldset (the frame's first `[aria-invalid="true"]`); the test asserts the focus and the message and does not assert a focus ring, since `:focus-visible` shows a ring on a script focus only after a keyboard press, so the message is the visible cue, never colour alone (icon and text)
- **AND** the option rows get no danger border (a fieldset has no edge), the picks stay, no banner is shown and no other question is marked

#### Scenario: web-item-test/R5-S6 A message clears when its question's picks change
- **GIVEN** the `View` with `errors` `{1: ["INVALID_FORMAT"], 2: ["INVALID_TYPE"]}` over a content of three questions (a component test, `en` and `ru`); the browser run with several marked questions is R5-S9
- **WHEN** the component run shows the `View`, and then the student changes a pick of question 2, and then the frame gives a new `errors` object with the same codes
- **THEN** at first the fieldsets of questions 2 and 3 are marked, each with its message (every code at `answer[i]` reads the not-valid text of R5-S5, since the backend gives only INVALID_TYPE and INVALID_FORMAT there) and `aria-describedby` naming its hint and message; after the change question 2 has no `aria-invalid`, no `tabindex`, no message and its `aria-describedby` names the hint only, question 3 stays marked, and the next `errors` value marks both again
- **AND** the record of changed questions is derived during render from the identity of `errors`, never in an effect, so the frame's focus in the commit that applies the errors finds the marked fieldset

#### Scenario: web-item-test/R5-S7 A 400 at the answer, a missing item, a locked answer and any other failure are the frame's banners
- **GIVEN** the item of R5-S3 and the failures: a 400 at `answer` (the teacher added a question after the load, so the length is wrong), a 404, a 409 locked answer, a 413 and a network error, on the real backend or stubs
- **WHEN** the student presses "Send"
- **THEN** a 400 at `answer` shows the frame's item-changed banner with "Reload" (web-student-content R4-S11), no fieldset is marked and no message is shown; the other failures show the banners of web-student-content R4-S12 and R4-S13
- **AND** the picks stay in every case, and the entry adds no text of its own for these

#### Scenario: web-item-test/R5-S8 Enter on an option sends natively and the entry adds no key handler
- **GIVEN** the lesson page of R5-S3 in Chromium and in WebKit (a browser test)
- **WHEN** the student focuses a radio and then a checkbox and presses Enter
- **THEN** the form submits as it does for "Send" (a request is sent with the picks as they stand) and a result line appears, since the native radio and checkbox submit a form on Enter
- **AND** the entry has no `keydown` handler on the options, and Space and ArrowDown behave as in R3-S7

#### Scenario: web-item-test/R5-S9 The questions, messages and Send fit a phone in English and Russian
- **GIVEN** a test item of 25 questions with options of 100 letters with no space, and a student page at 360 CSS px and at 320 CSS px, UI language `en` and `ru`, with a 400 at several questions (a browser test, `phone-chrome` and `phone-safari`: the teacher turns "Several answers are correct" off in questions 2, 3 and 25 through the API after the page loaded, and the student has picked two options in each)
- **WHEN** the page is shown and the 400 is read
- **THEN** the fieldsets and rows are full width in one column, the messages wrap, "Send" is full width below 64rem, the page has no horizontal scroll, and the marked fieldset that has focus is not hidden by the tab bar
- **AND** a touch pointer shows no sticky hover border and the rows keep at least `--control-height`

#### Scenario: web-item-test/R5-S10 "Clear choice" clears a single-choice question in the answer form and nowhere else
- **GIVEN** the controlled `View` of R5-S1 (a component test, UI language `en` and `ru`), and in a browser test the item of R5-S3 with a question 3 that has no correct option, over the real backend
- **WHEN** the student looks at the questions with nothing picked, picks an option of question 1 (radio) and presses "Clear choice" («Сбросить выбор») of that question, picks again and presses "Send", reloads, and the `View` is shown without `onAnswer` (the editor preview and the lesson preview page)
- **THEN** each radio question holds one muted word button "Clear choice" (`type="button"`, named by the fieldset's group) under its options and message, natively `disabled` while nothing is picked in that question, while busy and while held; a checkbox question has none; the press calls `onAnswer` once with the whole array and `[]` for that question, the other questions keep their picks, the radios are all unchecked, the button is `disabled` again, and focus is on the first radio of that question (not on `<body>`, not on the disabled button)
- **AND** a pick of question 3 sent and then cleared and sent again is right (`[]` is the right answer of a question with no correct option, R6-S3); after a reload the stored pick is checked and "Clear choice" is enabled; a press of it is a change of the question's picks, so it clears that question's message (R5-S6)
- **AND** the button is in the Tab order after its radio group and before the next fieldset, is at least `--control-height` high for a touch pointer, shows its focus ring whole and never touching a row or "Send", is `--space-inline` below the last of the options and the message, carries no key handler, and the `View` without `onAnswer` has no "Clear choice" at all
