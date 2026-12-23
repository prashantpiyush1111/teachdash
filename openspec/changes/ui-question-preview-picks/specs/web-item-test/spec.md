# Spec Delta

## MODIFIED Requirements

### Requirement: R3 The interactive view: a fieldset of native radios or checkboxes per question

The `View` of `test` SHALL show the student's shape `{questions}` as one fieldset per question, its legend the question text, a hint "Choose one." or "Choose all that apply." and full-width option rows with a native radio, or a checkbox when `multiple` is true, in the stored order. Without `onAnswer` it keeps its own picks (by identity in the editor preview, else by index), with no request and no result; with it, it is controlled (R5). `project` leaves out blank parts and never shuffles.

#### Scenario: web-item-test/R3-S1 The view shows a fieldset per question with the legend, the hint and the option rows
- **GIVEN** a test content `{"questions": [{"text": "Which word is a verb?", "multiple": false, "options": [{"text": "run"}, {"text": "table"}, {"text": "blue"}]}, {"text": "Pick the colours", "multiple": true, "options": [{"text": "red"}, {"text": "dog"}, {"text": "blue"}]}, {"text": "Say hello", "options": [{"text": "hi"}, {"text": "bye"}]}]}` (a component test of the `View`), UI language `en`, content language `en`; in a second run the UI language `ru` with the content `{"questions": [{"text": "Выберите глагол", "multiple": false, "options": [{"text": "бежать"}, {"text": "стол"}]}]}`; and in a third run the texts `<b>x</b>`, `**a**`, `$$a$$` and `[l](u)` as a question and options, and a question text of two lines
- **WHEN** the `View` is shown with no `answer`, `onAnswer`, `disabled` or `errors` prop
- **THEN** three fieldsets stand in the stored order, each with a `<legend>` that holds the question text (in the content language as `lang`, line breaks kept by `white-space: pre-wrap`, wrapping anywhere), and no question number
- **AND** between the legend and the options a muted `--text-small` line, not a live region, carries the UI language as `lang` and reads "Choose one." for the questions 1 and 3 (the third has no `multiple`, which counts as false) and "Choose all that apply." for the question 2 (Russian «Выберите один вариант.» and «Выберите все подходящие варианты.»), and the fieldset is described by it (`aria-describedby`)
- **AND** the options are a list of `<label>` rows, each holding a native `<input type="radio">` (questions 1 and 3) or `<input type="checkbox">` (question 2), unchecked, and the option text in the content language, with no key handler of the page
- **AND** in the third run each text is shown literally: the text nodes hold the characters `<b>x</b>`, `**a**`, `$$a$$` and `[l](u)`, and the markup has no `b`, `strong`, `a` or formula element made from them
- **AND** the DOM holds no `correct` flag and no `data-*` attribute that tells a right option, and no hidden live region

#### Scenario: web-item-test/R3-S2 A radio question takes one pick, a checkbox question any number
- **GIVEN** the `View` of R3-S1, UI language `en` (a component test)
- **WHEN** the teacher presses the row "table", then the row "run" of question 1 (pressing the text of the row, not the input), and in question 2 presses "red", "blue" and then "red" again
- **THEN** after "table" its radio is checked and the row shows the checked look, after "run" only "run" is checked ("table" is not), and the other questions are unchanged
- **AND** in question 2 "red" and "blue" are both checked after the second press, and after the third only "blue" remains
- **AND** no request is sent, no result, mark or check button is shown, the note and the draft do not change, and a press on a row's text changes its native input once (the row is one hit target)

#### Scenario: web-item-test/R3-S3 Radio groups never merge, in one View or between Views on a page
- **GIVEN** two items of the type `test` on one page (the lesson preview page), each with two radio questions, and the radio `name`s read from the DOM (a component test)
- **WHEN** the teacher picks "run" in question 1 of the first item, then "walk" in question 1 of the second, then "table" in question 2 of the first
- **THEN** each of the four radio groups has its own `name` (one `useId()` of its View instance plus a key of its question, which for this content, with no editor identity, is the question index), every pick stays checked in its own group, and no pick unchecks another group's radio
- **AND** the names carry no hint of a right answer, and a re-render does not change them

#### Scenario: web-item-test/R3-S4 `project` gives the student's shape in the stored order and leaves out what students cannot use
- **GIVEN** the `test` entry (a unit test) and the payload of the questions 1 and 2 of R1-S2 with `correct` flags, and the payloads: a question with a blank (whitespace-only) text between two good ones; a question whose option 2 is blank; a question whose options are `[a, b, a, c]`; a question with `multiple` absent; a question with every option blank; `null`; `{"questions": "x"}`; questions holding a `null`, a question with a non-string text and an option that is `null` or has a non-string text
- **WHEN** `project` is called with each, twice with the first
- **THEN** the first result is an object with the key `questions` only: an array of `{"text", "multiple", "options": [{"text"}]}` in the stored order of the questions and of the options, `multiple` a boolean (false when absent), with no `correct` anywhere in its JSON, the same in both calls, and the options never shuffled or rotated
- **AND** a question with a blank or non-string text, a `null` question, and a question left with no option are left out; in a question a blank or non-string option, a `null` option and an option that repeats an earlier one (exact text) are left out; a question left with one option stays
- **AND** `null`, a non-array `questions` and a payload with nothing left give `{"questions": []}` without throwing

#### Scenario: web-item-test/R3-S5 The look of an option row: idle, hover, checked and focused
- **GIVEN** the `View` of R3-S1 in the preview at 1280 CSS px, with one radio checked, one checkbox checked and the others idle (a browser test with computed styles)
- **WHEN** the rows are measured, one is hovered with a pointer and one input is focused with the keyboard
- **THEN** an idle row has the `--color-surface` fill, a `--border-width` `--color-control-border` border, the radius `--radius`, `--text-reading`, the text colour `--color-text`, a minimum height of `--control-height`, `--space-group` padding, `touch-action: manipulation`, and a native input inset like text and `--space-inline` from the text, with `accent-color` `--color-accent`
- **AND** a row whose input is checked (`:has(input:checked)`) has the `--color-accent-subtle` fill and a `--border-width-strong` `--color-accent` border with the padding reduced by one border width (the text does not move), and no 3px bar; the native mark shows the state too, so colour is never the only cue
- **AND** under a pointer the border of an idle row is `--color-text-muted` (only under `@media (hover: hover)`), and a hovered row whose input is checked keeps its `--color-accent` `--border-width-strong` edge and the text does not move (the hover rule is `:not(:has(input:checked))`, as matching's selected row), the keyboard focus ring on the input (2px with the offset of 2px) is complete, lies inside its row and never touches the row's edge or a neighbouring row, since rows are `--space-inline` apart, and the changes of fill and border colour are not animated under `prefers-reduced-motion`

#### Scenario: web-item-test/R3-S6 The rows are full width and wrap long text at every width
- **GIVEN** a test item of one question of 500 characters with line breaks and six options, one of 100 letters with no space, in the preview at 360 CSS px, at 1280 CSS px in the single-column editor, at 1600 CSS px on `desktop-chromium` only in the two-column editor with the tree shown (its preview column is about 396 CSS px wide), and on the lesson preview page at 1280 CSS px (a browser test)
- **WHEN** the `View` is shown
- **THEN** in every run the options are one column of full-width rows (no container query, no side-by-side layout), each at least `--control-height` high and the whole row a target at least that tall, the rows `--space-inline` apart
- **AND** the legend and every option text wrap anywhere and are never clamped, the 100-letter word wraps inside its row, in a row whose text wraps to several lines the native box is centred on the first text line (its vertical centre within 1 CSS px of the centre of that line), not on the middle of the row, the lists and the page have no horizontal scroll (at 360 CSS px too, web-client R7), and a focused row is not hidden by the sticky footer or the tab bar

#### Scenario: web-item-test/R3-S7 Keyboard order and native keys
- **GIVEN** the item of R3-S1 in the editor at 1280 CSS px, and in a second run at 360 CSS px, in `en` and in `ru` (a browser test)
- **WHEN** the teacher tabs from the Title field through the editor to the View, then presses ArrowDown and Space inside a radio group, and Space on a checkbox
- **THEN** after the editor's controls ("Add question", "Save", "Discard" when enabled) the Tab goes through the View's fieldsets in order, a radio group being one stop (the checked radio, or the first when none is checked) and each checkbox one stop of its own
- **AND** ArrowDown moves the checked radio to the next option and changes it once, Space toggles a checkbox, Enter and Escape do nothing of the page's (no dialog, no request, no submit, since the preview is outside the editor form), and the keys are the native input's own, with no key handler of the page

#### Scenario: web-item-test/R3-S8 Picks are local, kept by question and option index, and the controlled props are ignored
- **GIVEN** the `View` of R3-S1 with "run" picked in question 1 and "red" and "blue" checked in question 2, then rendered again with the content where the text of "run" is changed to "runs", then with the option "blue" of question 2 removed (a checked one), then with an option "blue" added again as the last option of question 2 (at the index of the removed one), then with `answer`, `onAnswer`, `disabled` and `errors` props given (a component test of the `View` alone, its content not tied to an editor)
- **WHEN** the content changes as said, and a row is pressed in the last run
- **THEN** after the retyped text the pick stays on the same option index, since content with no editor identity keeps picks by index (the editor preview keeps them by identity, R4-S1) (the option now reads "runs" and is checked), after the removal the pick for "blue", an option that no longer exists, is dropped, the other picks ("run" and "red") stay and "blue" is gone, and the option added again at that index is shown unchecked, since the dropped pick does not come back
- **AND** in the last run, with `onAnswer` given, the `View` is controlled (R5): a press calls `onAnswer` with the new picks and the picks shown are `answer`, `disabled` disables the rows and `errors` marks the questions; the local state this scenario describes is the mode without `onAnswer`, which the preview and the lesson preview page use

### Requirement: R4 The preview, the lesson preview, the student page and the outline row

The "How students see it" box and the lesson preview page SHALL show the `View` over its own state: nothing is sent, and the picks are lost on Discard, on "Load saved version" and on another item. In the box a pick SHALL stay with its question and option through edits and moves made in this editor, not with its position. A student sees the `View` in the answer form of the frame, with "Send" and the result (R5, R6). `outlineText` SHALL return the first line of the first question's text.

#### Scenario: web-item-test/R4-S1 The preview follows the typed questions and keeps the picks by index
- **GIVEN** a selected test item with the questions of R1-S2, in the editor at 80rem and wider (a component test, the preview delay passed), with "run" picked in question 1 and "red" and "blue" checked in question 2 in the preview
- **WHEN** the teacher types "s" at the end of the text of the option "run", and in further runs changes the text of question 1, adds a question and fills it, presses "Down: Question 1" and then "Up: Question 2", removes the option "blue" of question 2 and then adds an option and types "blue" in it again, and clears the text of question 2
- **THEN** after the preview delay the preview shows the current questions; in the first run the pick stays on the same option and the option reads "runs"
- **AND** in the second and third runs the picks stay and the new question appears unpicked; in the fourth run each pick is on its own question after each move (after "Down" the colours question stands first with "red" and "blue" checked and the verb question second with "run" checked, after "Up" they are back), and the radios of the moved question keep their `name`; in the fifth run the pick for the removed option "blue" is dropped, the others stay, and the option typed again is shown unchecked; in the sixth run the question with a blank text is left out of the preview and the others stay
- **AND** the options are shown in the stored order in every run, never shuffled

#### Scenario: web-item-test/R4-S2 The preview of an empty or incomplete item and the resets
- **GIVEN** a selected test item whose questions have every text cleared by the teacher, in a second run one complete question and one question whose options are all blank, and in a third run a draft with whatever is typed
- **WHEN** the preview is shown
- **THEN** the first run shows the muted line "The text appears here as students will see it." («Здесь появится текст так, как его увидят ученики.») in the box, the second shows the one complete question only, and the preview of a draft shows the muted line of web-content-items R15-S2 and no box, whatever is typed
- **AND** in further runs with a pick made, the picks are cleared by a confirmed "Discard changes", by "Load saved version" (web-content-items R8-S17) and by opening another item, including another test item: the preview is keyed by the item id and its resets, as the preview of a gap-fill item is (web-content-items R11-S3)

#### Scenario: web-item-test/R4-S3 `outlineText` gives the first line of the first question and never throws
- **GIVEN** the `test` entry (a unit test), and the payloads: the questions "Which word is a verb?" and "Pick the colours"; a first question with a blank text and a second with "Pick"; a first question whose text is "line one", a newline and "line two"; a first question whose text is a newline, a newline and "late line"; `{"questions": []}`; `null`; `{"questions": "x"}`; `{"questions": [null, {"text": "go", "options": []}]}`; `{"questions": [{"text": 5, "options": []}]}`
- **WHEN** `outlineText` is called with each
- **THEN** the results are "Which word is a verb?", "" (the first question is blank, so nothing, with no look at the later ones), "line one", "late line" (the first non-blank line), "", "", "", "go" (a `null` question is skipped) and "" (a non-string text counts as blank)
- **AND** the result is never clamped or ended with an ellipsis, and the function never throws, since the rows call it for every item, a corrupt one too

#### Scenario: web-item-test/R4-S4 The row shows the icon, the short name and the question, wrapped, and the picker the new group
- **GIVEN** a part with a theory item "Hello, my name is Anna." and a test item whose first question is "Which of these words is a verb that describes an action done by a person every day in the morning?", at 80rem and wider and at 360 CSS px, UI language `en`, and in a second run `ru` with the first question «Какое из этих слов является глаголом, который описывает действие человека каждое утро?»
- **WHEN** the teacher opens the lesson page, and chooses the test row
- **THEN** the row has the muted icon `tTest` and the short name "Test" (Russian «Тест») in the type column, which fits `--type-label-width` without breaking the word, and the whole question text wrapped on as many lines as it needs, never clamped
- **AND** the accessible name of the row is "Test, " followed by the whole text of the row, the selected row is marked as the other rows are, the editor heading of the item is "Multiple choice" («Тест с вариантами»), and the page has no horizontal scroll at 360 CSS px
- **AND** the picker shows the group "Questions" («Вопросы») with the entry "Multiple choice" between the groups "Gaps" and "Order and match" (web-content-items R2-S2)

#### Scenario: web-item-test/R4-S5 The lesson preview page shows the questions and sends nothing
- **GIVEN** a lesson with a test item of two questions (one radio, one checkbox), a theory item and a log of every request the page makes, the lesson preview page (web-content-items R21, R22) at 1280 CSS px and at 360 CSS px, UI language `en`
- **WHEN** the page is shown and the teacher picks an option in each question and changes the pick
- **THEN** the item shows its title when it has one, each question as a fieldset with its legend, hint and full-width option rows in the reading column, in the stored order, with the picks as checked radios and checkboxes
- **AND** no request is sent for the picks, nothing is announced by the View itself, there is no form and no button of the item besides the native inputs, and the DOM holds no `correct` flag and no `data-*` attribute that tells a right option

#### Scenario: web-item-test/R4-S6 Until #533 a student sees the live questions and no Send button
- **GIVEN** the application's registry and a student's lesson page holding a test item (its `content` the student's shape `{"questions": [...]}` as the backend gives it, with `multiple` absent in one question and the options in their stored order), a theory item and an item of an unregistered type, in a component test over a stubbed lesson, in `en` and in `ru`
- **WHEN** the page is shown and the student picks an option
- **THEN** the test item shows its fieldsets with the options in exactly the order received (the `View` never shuffles them), one form in the document holding the fieldsets and exactly one "Send" button, since its entry has an `AnswerResult` (web-student-content R3-S3), the pick is shown as a checked input, and no request is sent for the pick alone
- **AND** pressing "Send" sends the picks (R5-S3); the preview boxes and the lesson preview page stay local and without "Send" (R4-S5); the unregistered item keeps its muted line and the theory item is shown as usual

#### Scenario: web-item-test/R4-S7 A pick leaves the preview only with its question or option, and does not come back
- **GIVEN** a selected test item whose first question has a blank text and two filled options, followed by the two questions of R1-S2, in the editor at 80rem and wider (a component test, the preview delay passed after each step), so that the preview shows the two questions of R1-S2, with "run" picked in the first of them and "red" and "blue" checked in the second; each run starts from this state
- **WHEN** the teacher, in one run, types a text into the blank question; in a second run removes the question that holds "run" and confirms; in a third removes the option "dog", which stands before "blue"; in a fourth clears the text of the option "run" and then types "run" into it again; in a fifth picks "table" instead of "run", changes the text "table" to "run" (a repeat of the first option) and then back to "table"; in a sixth clears the text of the colours question and then types it again; and in a seventh picks "table" instead of "run", changes the text "run" (an earlier option, not picked) to "table" and then back to "run", and then picks "run" and changes its text to "table" and back again
- **THEN** in the first run the question joins before the others and is shown with nothing checked, and "run", "red" and "blue" stay checked in their own questions
- **AND** in the second run the colours question keeps "red" and "blue" and nothing else is checked, and in the third "red" and "blue" stay checked
- **AND** in the fourth, fifth and sixth runs the pick of what left the preview (the cleared option, the repeated option, the question with no text) is dropped: what is typed again is shown unchecked, and the other picks stay
- **AND** in the seventh run an earlier option retyped to equal a later one keeps its own pick or stays unpicked, and the later one's pick is dropped, not passed on: after the first change the one "table" shown is unchecked, and after the text is "run" again neither "run" nor "table" is checked; after "run" is picked, the one "table" shown after its retype is checked, and "run" typed back is still checked; "red" and "blue" stay checked throughout

#### Scenario: web-item-test/R4-S8 The picks stay over a Save, and follow their questions again after Discard
- **GIVEN** a selected test item with the questions of R1-S2 in the editor at 80rem and wider, and a component test over a stubbed save that answers 200 (201 for the first Save of a draft) with a new payload equal to what was sent, the preview delay passed after each step
- **WHEN** the teacher picks "run", checks "red" and "blue", types "s" at the end of the text of question 1 and presses "Save"; in a second run, on a new draft, types "Which word is a verb?" into the question and "run" and "table" into its two options, marks "run" correct, presses the first "Save", answered 201, then picks "run" in the preview that now appears and types into the text of its question; and in a third run, on the saved item, presses "Down: Question 1", confirms "Discard changes", picks "run" and types into the text of its question
- **THEN** in the first run "run", "red" and "blue" are still checked once the preview delay has passed after the answer
- **AND** in the second and third runs "run" stays checked in its question after the typing
- **AND** the sent payload holds for each question only `text`, `multiple` and `options`, and for each option only `text` and `correct`, with no id of the editor, and the `View`'s markup in the preview holds no `data-*` attribute
