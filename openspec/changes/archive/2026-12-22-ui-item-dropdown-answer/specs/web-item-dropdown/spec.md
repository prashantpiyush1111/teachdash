# Spec Delta

## ADDED Requirements

### Requirement: R5 The student sends a dropdown answer

On the student page the `View` of `dropdown` SHALL be controlled by the answer frame (`answer`, `onAnswer`, `disabled`, `errors`) over `(number | null)[]`: per gap the 0-based option index in the stored order, `null` for "Choose". "Send" sends `{answer: value}` once every gap is chosen; else each empty gap is marked and the first takes focus, with no request. A 400 at `answer[i]` shows at gap `i`.

#### Scenario: web-item-dropdown/R5-S1 The controlled View shows the answer by option index
- **GIVEN** the `View` of a dropdown content with two gaps, "is", "was", "are" and "dog", "cat" (a component test), with `answer` `[2, 0]`, `onAnswer`, `disabled` false and `errors` `{}`, UI language `en`, in a second run `ru`
- **WHEN** it is shown, the student picks "was" in "Gap 1" and then "Choose" in "Gap 2", then `disabled` becomes true
- **THEN** "Gap 1" shows "are" and "Gap 2" shows "dog" from `answer`, and they keep no value of their own: with `answer` static, the first pick calls `onAnswer` with `[1, 0]` and the second with `[2, null]` (each report is the fitted `answer` with that one gap replaced, an index or `null`, never an option text; the report on mount is not counted) and the selects keep showing `[2, 0]` until the parent changes `answer`; with `disabled` both selects are natively disabled
- **AND** `answer` missing, `[]` or `[2]` shows "Choose" in the gaps it does not cover, `[2, 0, 1]` ignores the extra, and an index with no option (`[7, -1]`, `[1.5, null]`) shows "Choose"; the `View` reports the fitted array of one value per gap, `null` where nothing is chosen, through `onAnswer` when it mounts and when the gap count changes
- **AND** without `onAnswer` it keeps its own state as R3-S2 says, whatever the other props, and the markup holds no `correct`

#### Scenario: web-item-dropdown/R5-S2 Send sends the option index of each gap, in the stored order
- **GIVEN** a lesson with a dropdown item of two gaps, "is", "was", "are" and "dog", "cat", and the student has picked "are" in "Gap 1" and "dog" in "Gap 2" (a component test over stubbed requests, and Playwright against the real backend)
- **WHEN** the student presses "Send"
- **THEN** exactly one `PUT /api/student/courses/<courseId>/lessons/<lessonId>/items/<itemId>/answer` is sent with the body `{"answer": [2, 0]}` (the entry has no `answerBody`, the default is used, and the indexes are the stored order, never an option text)
- **AND** the page sends nothing else for another item, the 200 is followed by one `GET .../answers`, and with the real backend the answer is stored and read back as `[2, 0]`
- **AND** Enter in a select does not send the form, only the "Send" button does

#### Scenario: web-item-dropdown/R5-S3 Empty gaps stop the send and every empty gap is marked
- **GIVEN** a dropdown item of three gaps with "Gap 2" chosen and "Gap 1" and "Gap 3" left on "Choose", a log of every request, UI language `en`, in a second run `ru`, and in a third run all three gaps empty
- **WHEN** the student presses "Send" from the keyboard (Tab to it, then Space; with a mouse click the danger border and the messages carry the state, and no focus ring is drawn)
- **THEN** no request is sent, "Gap 1" and "Gap 3" have the strong danger border (`--border-width-strong`, `--color-danger-text`, the padding reduced by one border width, the chevron not moving) that a hover does not change, `aria-invalid="true"` and `aria-describedby` naming their message, and "Gap 2" is not marked
- **AND** under the text, in one block, stand the messages "Gap 1: choose an option." and "Gap 3: choose an option." (Russian «Пропуск 1: выберите вариант.» and «Пропуск 3: выберите вариант.»), each with the alert icon and no `role="alert"`, and focus is on "Gap 1", the first empty gap in document order, with its focus ring
- **AND** "Send" stays enabled with its label, no banner is shown, the live region is not written, the chosen answers stay, and the third run marks all three gaps

#### Scenario: web-item-dropdown/R5-S4 A choice clears the mark of its gap only, and the next send checks everything again
- **GIVEN** the item of R5-S3 after a failed send, with "Gap 1" and "Gap 3" marked
- **WHEN** the student picks "was" in "Gap 1", and then presses "Send" with "Gap 3" still empty
- **THEN** after the pick "Gap 1" has no strong border, no `aria-invalid` and no `aria-describedby`, its message is gone and "Gap 3" stays marked with its message; no request is sent by the pick
- **AND** the second send finds "Gap 3" empty, sends nothing, marks it again and moves focus to it; a pick in "Gap 3" and a third send then sends the body of R5-S2
- **AND** the same holds for a message that came from a 400 (R5-S6): it goes as soon as the choice of its gap changes
- **AND** a gap picked so its message is hidden, then emptied again ("Choose"), then "Send": `check` returns the same errors again, the frame gives the `View` a new `errors` value, the `View` resets its changed-set on that new value (not on different content), so "Gap 1" is marked again with its message and focus goes to it; a 400 repeating the same codes does the same
- **AND** the reset happens in the render that receives the new `errors` (derived from the identity, not in an effect), so in an item of one gap, marked, picked (mark hidden), emptied again and sent, the first commit after the check already draws the marked select: focus goes to it, and no banner "The answer could not be sent. Try again." is shown and no request is sent; with two gaps focus goes to the first marked one, not to the other

#### Scenario: web-item-dropdown/R5-S5 While busy or held the selects are disabled and focus comes back
- **GIVEN** a dropdown item with every gap chosen, the `PUT` held, and in a second run the `PUT` answered and the re-read `GET .../answers` held, and in a third run the stored answers failing to load (web-student-content R4-S14)
- **WHEN** the student presses "Send", and in the first runs a second submit of the form is dispatched in code while the first is in flight
- **THEN** every select is natively disabled with `--opacity-disabled` and `cursor: not-allowed`, its chevron dimmed with it and its border unchanged by a hover, "Send" reads "Sending…" (Russian «Отправка…») with its width kept (web-student-content R4-S5), and one `PUT` only is sent
- **AND** after the re-read the selects are enabled again and focus is on "Send" when it had it at the send, and on the select that had it at the send when the submit came from a select (the frame restores it once the select is enabled); the third run shows every select and "Send" natively disabled and a press sends nothing
- **AND** a select picked while the item shows its result is enabled and editable (R6-S3)

#### Scenario: web-item-dropdown/R5-S6 A 400 at a gap is shown at that gap, a 400 at the answer is the changed item
- **GIVEN** a dropdown item of three gaps and a `PUT` answering 400 `VALIDATION_FAILED` with `errors` `[{"field": "answer[0]", "code": "INVALID_FORMAT"}, {"field": "answer[2]", "code": "INVALID_TYPE"}]` (a component test; with the real backend, a teacher having removed an option the student picked after the page loaded), in a second run `[{"field": "answer[1]", "code": "TOO_LONG"}]`, and in a third run `[{"field": "answer", "code": "TOO_SHORT"}]` after the teacher added a gap
- **WHEN** the student sends
- **THEN** in the first run "Gap 1" and "Gap 3" are marked as R5-S3 says, with the messages "Gap 1: this option is not valid. Reload the lesson and choose again." and "Gap 3: this option is not valid. Reload the lesson and choose again." (Russian «Пропуск 1: этот вариант недопустим. Загрузите урок заново и выберите снова.» and «Пропуск 3: …»), focus is on "Gap 1", and the picks stay
- **AND** in the second run any other code reads "Gap 2: " followed by the text of `fieldErrors.<code>`, and a code with no `fieldErrors` key (a fourth run, `answer[1]` with `NO_SUCH_CODE`) reads "Gap 2: " followed by the tailored not-valid text of the first run, never the raw key
- **AND** the third run shows the danger banner "This item changed. Reload the lesson and answer again." with "Reload" and no select marked (web-student-content R4-S11 and R4-S16), focus stays on "Send", and "Reload" shows the lesson with the new content and the stored answers
- **AND** the marks and messages are cleared when the next send starts, and an `answer[i]` at or past the current gap count marks nothing (web-student-content R4-S17)

#### Scenario: web-item-dropdown/R5-S7 A missing item, a locked answer, a too large body and any other failure are the frame's banners
- **GIVEN** a dropdown item with every gap chosen and a `PUT` answering 404 (the re-read of the lesson answering 404 in the first run and 200 in the second), in a third run 409 `HOMEWORK_LOCKED`, in a fourth 413 `FILE_TOO_LARGE`, in a fifth 500 and in a sixth a network failure
- **WHEN** the student sends
- **THEN** each outcome is the one web-student-content R4-S12 and R4-S13 give (the not-available state, then the banners "The answer could not be sent. Try again.", "This answer can no longer be changed." and "The answer is too large to send. Shorten it and send again."), with focus as they say
- **AND** the chosen options stay in the selects, no select is marked, and the banner clears when the next send starts

#### Scenario: web-item-dropdown/R5-S8 The messages and Send fit a phone in English and Russian
- **GIVEN** a dropdown item of 25 gaps with a long option (100 letters) among the options and a text segment holding a 500-letter word, all gaps left empty, at 360 CSS px and in a second run at 320 CSS px, UI language `en` and in further runs `ru` (a browser test against the real backend)
- **WHEN** the student presses "Send"
- **THEN** the 25 messages wrap inside the block under the text (`overflow-wrap: anywhere`) and none is clipped, the selects wrap with the text, no select is wider than the line, and the page has no horizontal scroll
- **AND** focus is on the first select, not hidden by the tab bar (WCAG 2.4.11), "Send" is full width and not hidden when focused, and the chevron of a marked select stays at its inset

### Requirement: R6 The result and the stored answer of a dropdown item

After a send and after a reload the dropdown item SHALL show its stored answer in the selects and its result under "Send": the item result once, then `AnswerResult`, one row per gap with its mark, "Gap n" and the option sent, and "Right answer: <text>" for a wrong gap. It renders nothing when `answer`, `marks` or `acceptedAnswers` do not line up with the gap count. The rows belong to the stored answer.

#### Scenario: web-item-dropdown/R6-S1 A correct result has a row for every gap
- **GIVEN** a dropdown item of two gaps, "is", "was", "are" and "dog", "cat", answered `[1, 0]` with `marks` `["correct", "correct"]` and `acceptedAnswers` `[["was"], ["dog"]]`, `itemChanged` false, content language `en`, UI language `en`, in a second run `ru` (a component test of the `AnswerResult`, and the page over stubbed requests)
- **WHEN** the result is shown
- **THEN** under the item result "Correct" (Russian «Верно») an ordered list named "Result per gap" (Russian «Результат по пропускам») has two rows, one for each gap: the `right` icon at `--icon-size-small` (`aria-hidden`), the visually hidden word "Correct", the label "Gap 1" or "Gap 2" in weight 600 and the option sent, "was" and "dog", looked up by its index in the current content and shown in a span with the content language as `lang`
- **AND** a correct row has no "Right answer" line, the item result word is the only visible word of the result, and no row is a tab stop

#### Scenario: web-item-dropdown/R6-S2 A wrong result marks each gap and gives the right answer under a wrong gap
- **GIVEN** a dropdown item of three gaps with the options "is", "was", "are"; "dog", "cat"; "was", "were", answered `[0, null, 1]` with the result `wrong`, `marks` `["correct", "wrong", "wrong"]` and `acceptedAnswers` `[["is"], ["dog"], ["was"]]`
- **WHEN** the result is shown, in `en` and in `ru`
- **THEN** under the item result "Not correct" («Неверно») the first row has the `right` icon and the option sent "is", the second row has the `wrong` icon, the hidden word "Not correct", the label "Gap 2" alone (nothing was chosen) and the muted line "Right answer: dog" (Russian «Правильный ответ: dog»), and the third row has the `wrong` icon, "Gap 3", the option sent "were" and "Right answer: was"
- **AND** the right answer is in a span with the content `lang`, is never clipped or ended with an ellipsis, and a correct row shows none
- **AND** the strings are the keys `items.dropdown.result.perGap` and `items.dropdown.result.rightAnswer`, not the keys of gap fill

#### Scenario: web-item-dropdown/R6-S3 After a result the selects stay editable, the rows belong to the stored answer and a new send replaces them
- **GIVEN** the item of R6-S2 shown with its result
- **WHEN** the student picks "cat" in "Gap 2" without sending, and then presses "Send"
- **THEN** after the pick the rows, the marks, the item result and the right answers do not change and the live region is not written; the selects hold what is picked and "Send" has the same label and is enabled
- **AND** the second `PUT` carries the new choices (`[0, 1, 1]`), the old result block stays under the `View` with `aria-busy="true"` while it is held, and when the re-read returns the item result, the marks and the right answers are replaced together and the result word is announced again, also when it is the same

#### Scenario: web-item-dropdown/R6-S4 Rows that do not line up are not drawn, and a missing option shows the label alone
- **GIVEN** the `AnswerResult` of `dropdown` over content with two gaps (a unit test, one case per row): `marks` null; `marks` of one element; `acceptedAnswers` of three arrays; `answer` of one element; `marks` not an array; `marks` `["correct", 5]`; `acceptedAnswers` `[["a"], "b"]`; `answer` null; all of them null
- **WHEN** it is rendered for each case
- **THEN** it renders nothing and never throws, so the page shows the item result line alone (and the note, if `itemChanged` is true)
- **AND** with `marks` `["correct", "wrong"]`, `acceptedAnswers` of two arrays and `answer` of two elements it renders the rows of R6-S1, and an `answer` element that is null, out of range, not an integer or not a number shows the label alone for its row, with the right answer under it when the gap is wrong

#### Scenario: web-item-dropdown/R6-S5 A reload shows the stored choices and the result
- **GIVEN** a lesson with a dropdown item of two gaps whose `GET .../answers` entry holds `answer` `[2, null]` with the result `wrong`, and a second dropdown item with no entry, and `[]` in a second run (a component test, and Playwright against the real backend after a send and a reload)
- **WHEN** the page is shown
- **THEN** the first item's "Gap 1" shows "are" and "Gap 2" shows "Choose" and its result block is shown with the rows; the second item shows "Choose" everywhere and no result, with no "unsaved" marker
- **AND** the second run gives "Choose" in every select of every item and no result, and with the stored answers failing to load the selects and "Send" are held as web-student-content R4-S14 says

#### Scenario: web-item-dropdown/R6-S6 A changed item shows the note and the choices that no longer exist as unchosen
- **GIVEN** a dropdown item answered `[2, 1]` with `itemChanged` true, `marks` and `acceptedAnswers` of two gaps, while the teacher has since removed the third option of the first gap (a component test; with the real backend the teacher edits the item through the API), and in a second run the item now has three gaps, in a third run one gap
- **WHEN** the page is shown
- **THEN** the neutral status message with the `info` icon and `role="status"`, "The teacher changed this item after your answer." (Russian «Учитель изменил этот элемент после вашего ответа.»), stands above the result block, and "Gap 1" shows "Choose" (the stored index has no option) while "Gap 2" shows its option
- **AND** the second run shows "Gap 3" as "Choose" and no rows (the marks hold two gaps, the item three: R6-S4), and the third run shows the one gap fitted and no rows
- **AND** an index that still exists keeps pointing at the option now at that place, the one text the `View` and the rows can show (design.md Risks), and the note is the only warning

#### Scenario: web-item-dropdown/R6-S7 The rows fit a phone screen in English and Russian
- **GIVEN** a dropdown item of 25 gaps all wrong, the sent option of one gap 100 letters long, accepted answers of 100 letters each, in `en` and in `ru` (a browser test against the real backend)
- **WHEN** the result is shown at 360 and 320 CSS px
- **THEN** the labels, the sent options and the lines "Right answer: …" («Правильный ответ: …») wrap and are not clipped, the item result «Неверно» wraps whole, and the page has no horizontal scroll
- **AND** the selects, the rows and the messages keep the spacing of R5-S8, and no row is a tab stop

#### Scenario: web-item-dropdown/R6-S8 The teacher's results page shows the same rows, with no content language
- **GIVEN** a teacher's results page (web-course-students R6) over an answers payload with a dropdown item with the options "is", "was"; "dog", "cat", answered `[1, 0]` with `marks` `["wrong", "correct"]` and `acceptedAnswers` `[["is"], ["dog"]]`, the item's payload snapshot holding `correct`, a course whose content language cannot be read (`lang` is `''`) and in a second run a content language `en`, UI language `en`
- **WHEN** the page is shown
- **THEN** the item shows its `h2`, the result line "Not correct" and the rows of R6-S2 through `AnswerResultItem`, the options ("was" and "dog") looked up in the projected content, with no `correct` in the DOM
- **AND** with `lang` `''` no span carries a `lang` attribute and the rows use the UI language for formatting, and in the second run the spans carry `en`

## MODIFIED Requirements

### Requirement: R1 The List choice type and its editor

The client SHALL register the item type `dropdown` (full name "List choice", short name "List"). Its `Editor` is one text area of gap markup in the dropdown form `[is/was*/are]`, with a hint and a limits line that shows the typed gaps as "n of 25". The Editor emits the parsed segments on each change, never on mount. A new item opens as a local draft: `initialPayload` returns `null`, `draftPayload` returns `{segments: []}`.

#### Scenario: web-item-dropdown/R1-S1 The dropdown entry
- **GIVEN** the application's registry, the UI language `en` and in a second run `ru` (unit tests of the entry)
- **WHEN** the entry of the code `dropdown` is read and its functions are called
- **THEN** it is the third entry of the registry, after Theory and gap fill, its names are the keys `items.types.dropdown.short`, `.full` and `.description` of the catalogue ("List", "List choice", "The student picks the word for each gap from a list."; «Выбор», «Выбор из списка», «Ученик выбирает слово для каждого пропуска из списка.»), and its icon is `tPick`
- **AND** `initialPayload("en")` and `initialPayload("ru")` return `null`, and `draftPayload("en")` and `draftPayload("ru")` return `{"segments": []}`
- **AND** the entry has an `AnswerResult` and a `check`, and no `answerBody` (the default body `{answer: value}` carries the option indexes): the student's answer and result are R5 and R6 of this capability

#### Scenario: web-item-dropdown/R1-S2 The editor is a labelled text area of markup with a hint and a limits line
- **GIVEN** a selected dropdown item whose payload is the segments text "The cat ", gap with the options "is", "was", "are" and `correct` 1, text " here.", at 80rem and wider, in a second run at 360 CSS px, and in a third run a Russian course with the UI language `ru` and the payload text «Кошка », gap «спят», «спит», «спать» with `correct` 1, text « дома.»
- **WHEN** the editor is shown
- **THEN** below the Title field there is a native `textarea` labelled "Text with gaps" («Текст с пропусками»), 12 visible rows, vertically resizable, in the body font and size, with no `maxlength`, holding `The cat [is/was*/are] here.` (in the third run «Кошка [спят/спит*/спать] дома.») and carrying the content language as `lang`
- **AND** directly under it the muted `--text-small` hint reads "Write each gap in square brackets, separate its options with a slash and put a star after the correct one, for example: The cat [is/was*/are] here. To use [ ] / * or \ as plain text, put a backslash before it." (Russian «Пропуск пишите в квадратных скобках, варианты разделяйте косой чертой, а после правильного поставьте *, например: Кошка [спят/спит*/спать] дома. Чтобы использовать [ ] / * или \ как обычный текст, поставьте перед ним обратную косую черту.»)
- **AND** under the hint a muted `--text-small` limits line reads "Gaps: 1 of 25. Each gap has 2 to 5 options of up to 100 characters. Text between gaps: up to 500 characters." (Russian «Пропусков: 1 из 25. В каждом пропуске от 2 до 5 вариантов, каждый не длиннее 100 символов. Текст между пропусками: не больше 500 символов.», the space before each unit U+00A0), the count in tabular figures, and "51 segments" is not shown
- **AND** the text area is described by the hint and the limits line (`aria-describedby`, always, not only on an error), the limits line is not a live region and has no `role`, both wrap without clipping or a horizontal scroll at 360 CSS px, and the page adds no key handler to the text area (Tab moves on); the layout, the footer and the preview area are those of the Theory editor

#### Scenario: web-item-dropdown/R1-S3 The gap counter follows the typed text
- **GIVEN** the editor of R1-S2 over an item with unsaved changes, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the text is cleared, then `a [b*/c] [d*/e]` is typed, then ` [x` is added, then the text becomes 25 gaps `[a*/b]`, and then 26
- **THEN** the counter reads "Gaps: 0 of 25", then "Gaps: 2 of 25", then "Gaps: 2 of 25" (an unclosed `[` is not a gap), then "Gaps: 25 of 25", then "Gaps: 26 of 25" (Russian «Пропусков: 26 из 25»), the number being the gaps of the parsed text
- **AND** at "26 of 25" the line has the same look as at 25: no colour, icon or role changes, nothing is announced, and the client neither blocks typing nor stops Save for it (the backend's 400 says the rule, R2-S6)

#### Scenario: web-item-dropdown/R1-S4 Typing emits the parsed segments, mounting emits nothing, a gap with no star keeps its text
- **GIVEN** the editor of R1-S2 shown over a saved item with no unsaved changes (a component test)
- **WHEN** it mounts, then the teacher types " Go" at the end of the text and deletes it again, then replaces the text with `The cat [is/was/are] here.` (no star), then with `The cat [ is * / was / are ] here.`
- **THEN** the mount calls no `onChange` and the note reads "Saved" with "Discard" disabled; each typed character calls `onChange` once with `{"segments": ...}` equal to `parseGapMarkup(text, "dropdown")` of the whole text, so after " Go" the note reads "Unsaved changes" and after the deletion the payload equals the saved one, the note reads "Saved" and "Discard" is disabled again
- **AND** the text with no star emits a gap with the options "is", "was", "are" and `correct` 0, and the text area keeps `The cat [is/was/are] here.` as typed (the text is not rewritten to `[is*/was/are]`, since the payload equals what the text parses to); the third text emits the same payload as the one with the star after "is", and keeps its spaces

#### Scenario: web-item-dropdown/R1-S5 The text area is rewritten from the payload only when it no longer matches
- **GIVEN** the editor of R1-S2 over a saved item whose payload is the text "The cat ", gap "is", "was", "are" with `correct` 1, text " here.", in which the teacher has typed the text `The cat [ is / was* / are ] here.` (the same payload) with the caret in the middle, and a component test over a stubbed save
- **WHEN** the teacher types a character, then a Save succeeds with the answer's payload equal to what was sent, then in a second run presses "Discard" and confirms "Discard changes", and in a third run the draft is reset by "Load saved version" (R8-S17)
- **THEN** while typing and after the Save the text and the caret stay as typed, spaces included
- **AND** after "Discard changes" or "Load saved version" the text area shows `toMarkup` of the saved payload, `The cat [is/was*/are] here.`

#### Scenario: web-item-dropdown/R1-S6 `toMarkup` writes the star after the correct option and parsing it back gives the same payload
- **GIVEN** the dropdown form of `parseGapMarkup` and `toMarkup` (a Vitest table, one case per row; the parser module is not changed by this change)
- **WHEN** payloads of gaps with two and with five options, with `correct` 0, 2 and 4, options holding `/`, `*`, `[`, `]` and `\` (written escaped), Cyrillic options with ё and е, an emoji option and a text segment holding a newline are written with `toMarkup(segments, "dropdown")` and read with `parseGapMarkup(markup, "dropdown")`
- **THEN** each markup has one unescaped star, at the end of the correct option (`[is/was*/are]` for `correct` 1), and the parsed segments equal the written ones with no error
- **AND** a payload whose `correct` is outside the options is written with no star, and `toMarkup` of a payload that is not `{segments: array}` returns the empty string and does not throw

#### Scenario: web-item-dropdown/R1-S7 A pick of "List choice" opens the draft and the first Save creates the item, against the real backend
- **GIVEN** the real backend, a teacher with a course whose target language is `en`, a lesson with a part holding no item, and the picker open, at 1280 CSS px (`desktop-chromium`) and in a second and a third run at 360 CSS px (`phone-chrome` and `phone-safari`)
- **WHEN** the teacher activates the entry "List choice", types `The cat [is/was*/are] here.` into the text area, and presses "Save" once
- **THEN** after the pick no request of any kind has been sent, the editor shows the empty text area with the counter "Gaps: 0 of 25", and the muted preview line "Appears here after you save the item." stands in place of the box (R15-S1, R15-S2)
- **AND** at 1280 CSS px the part holds one row "List, Not saved yet" with `?item=new`; at 360 CSS px no draft row is shown, since the outline is not shown (R15-S3), and `?item=new` is in the address
- **AND** after "Save" exactly one `POST` is sent with the body `{"type": "dropdown", "payload": {"segments": [{"type": "text", "text": "The cat "}, {"type": "gap", "options": ["is", "was", "are"], "correct": 1}, {"type": "text", "text": " here."}]}}` and no `title` key (R16-S1)
- **AND** the answer 201 gives the new id in the address, the note "Saved", the preview box with the text and one select "Gap 1", and focus on the editor heading (R16-S2); at 1280 CSS px the part holds exactly one row "List, The cat ___ here." with the new id, and at 360 CSS px the editor view stays (R16-S3), and after the title bar's back button the outline shows that one row

#### Scenario: web-item-dropdown/R1-S8 Discarding an edited dropdown draft sends nothing, against the real backend
- **GIVEN** the draft of R1-S7 open and edited with the text `The cat [is*/was`, at 1280 CSS px and in two runs at 360 CSS px
- **WHEN** the teacher presses "Discard", and then "Discard changes"
- **THEN** "Discard changes?" is asked first (R17-S1), and after "Discard changes" focus is on the part's "Add item" and the part holds no item: at 1280 CSS px the draft row is gone, at 360 CSS px the outline is shown (R17-S7) with no draft row
- **AND** no `POST` and no other request of the item was sent during the run

### Requirement: R4 The preview, the lesson preview, the student page and the outline row

The "How students see it" box and the lesson preview page SHALL show the `View` over its own state: nothing is sent, a pick is lost on Discard, on "Load saved version" and on another item. On the student page the `View` sits in the answer frame, with "Send" (R5, R6). `outlineText` SHALL return the first non-blank line of the text with each gap written as `___`, which the row shows wrapped and never clamped.

#### Scenario: web-item-dropdown/R4-S1 The preview follows the typed text and keeps the picks by gap index
- **GIVEN** a selected dropdown item with the text `The cat [is*/was/are] here and the [dog*/cat].`, in the editor at 80rem and wider (a component test, the preview delay passed), with "was" picked in the first preview select
- **WHEN** the teacher adds a gap at the end of the markup, and in a second run adds a gap before the first one, and in a third run changes the first gap to `[is*/was]` after picking "are"
- **THEN** after the preview delay the preview shows three selects "Gap 1", "Gap 2" and "Gap 3"; in the first run "was" stays in "Gap 1"
- **AND** in the second run the pick stays with its select's index, so it shows in the new "Gap 1" if that gap has an option at that index and as "Choose" if it has not; in the third run "Gap 1" shows "Choose", not the option now at another place (a pick whose index no option has counts as no pick)
- **AND** in further runs the picks are cleared by a confirmed "Discard changes", by "Load saved version" (R8-S17) and by opening another item, including another dropdown item, whose selects show "Choose": the preview is keyed by the item id and its resets, as the preview of a gap-fill item is (web-content-items R11-S3)

#### Scenario: web-item-dropdown/R4-S2 The preview of an empty or gap-less text
- **GIVEN** a selected dropdown item whose payload is `{"segments": []}` (the text cleared by the teacher), and in a second run the text "Only text" with no gap
- **WHEN** the preview is shown
- **THEN** the first run shows the muted line "The text appears here as students will see it." («Здесь появится текст так, как его увидят ученики.») in the box, and the second run shows the text with no select
- **AND** the preview of a draft shows the muted line of R15-S2 and no box, whatever is typed

#### Scenario: web-item-dropdown/R4-S3 `outlineText` writes each gap as ___ and gives the first non-blank line
- **GIVEN** the `dropdown` entry (a unit test), and the payloads: text "\n\nThe cat ", gap "is", "was" with `correct` 0, text " here.\nSecond line"; gap "a", "b" and gap "c", "d"; text "Hello"; `{"segments": []}`; `null`; `{"segments": "x"}`; `{"segments": [null, {"type": "text", "text": "Hi"}]}`; and a Russian payload text «Кошка », gap «спит», «спят», text « дома.»
- **WHEN** `outlineText` is called with each
- **THEN** the results are "The cat ___ here.", "______", "Hello", "", "", "", "Hi" (a null segment is skipped), and «Кошка ___ дома.»
- **AND** the result is never clamped or ended with an ellipsis, and the function never throws, since the rows call it for every item, a corrupt one too

#### Scenario: web-item-dropdown/R4-S4 The row shows the icon, the short name and the text, wrapped
- **GIVEN** a part with a theory item "Hello, my name is Anna." and a dropdown item "The cat ___ here and the ___ there, and then they all went home together, even on holidays.", at 80rem and wider and at 360 CSS px, UI language `en`, and in a second run `ru` with the dropdown item «Кошка ___ дома, а собака ___ во дворе каждый день недели, даже в праздники.»
- **WHEN** the teacher opens the lesson page, and chooses the dropdown row
- **THEN** the row has the muted icon `tPick` and the short name "List" (Russian «Выбор») in the type column, which fits `--type-label-width` (3rem; 5.5rem in Russian) without breaking the word, and the text wrapped on as many lines as it needs, never clamped
- **AND** the accessible name of the row is "List, The cat ___ here and the ___ there, and then they all went home together, even on holidays." and the selected row is marked as the other rows are, the editor heading of the item is "List choice" («Выбор из списка»), and the page has no horizontal scroll at 360 CSS px

#### Scenario: web-item-dropdown/R4-S5 The lesson preview page shows the selects and sends nothing
- **GIVEN** a lesson with a dropdown item of two gaps, a theory item and a log of every request the page makes, the lesson preview page (web-content-items R21, R22) at 1280 CSS px and at 360 CSS px, UI language `en`
- **WHEN** the page is shown and the teacher picks an option in each select
- **THEN** the item shows its text with the selects "Gap 1" and "Gap 2" in the reading column, each holding "Choose" at the start and then the picked option, and no heading when the item has no title
- **AND** no request is sent for the picks, nothing is announced, there is no form and no button of the item, and the DOM holds no `correct` of any gap

#### Scenario: web-item-dropdown/R4-S6 Until #531 a student sees the live selects and no Send button
- **GIVEN** the application's registry and a student's lesson page holding a dropdown item (its `content` the student's shape `{"segments": [... {"type": "gap", "options": [...]}]}`, with no `correct`), a theory item and an item of an unregistered type, in a component test over a stubbed lesson, in `en` and in `ru`
- **WHEN** the page is shown and the student picks an option in a select
- **THEN** the dropdown item is one form holding its text, the selects "Gap n" and one "Send" button (web-student-content R4-S1), since its entry has an `AnswerResult`, the pick stays in the select, and no request is sent for the pick alone
- **AND** the title of this scenario is kept as on main so that its ID matches; since #531 the student sees the answer form with Send
- **AND** the preview boxes and the lesson preview page keep their local `View` with no Send (R4-S5); the unregistered item keeps its muted line and the theory item is shown as usual
