## MODIFIED Requirements

### Requirement: R6 The result and the stored answer of a dropdown item

After a send and after a reload the dropdown item SHALL show its stored answer in the selects and its result under "Send": the item result once, then `AnswerResult`, one row per gap with its mark, "Gap n" and the option sent, and "Right answer: <text>" for a wrong gap. It renders nothing when `answer`, `marks` or `acceptedAnswers` do not line up with the gap count. The rows belong to the stored answer. A changed item shows none (web-student-content R5).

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
- **THEN** the neutral status message with the `info` icon and `role="status"`, "The teacher changed this item after your answer." (Russian «Учитель изменил этот элемент после вашего ответа.»), stands above the result block, and "Gap 1" shows "Choose" (the stored index has no option) while "Gap 2" shows its option, and the item result line is shown with no rows, although the units line up
- **AND** the second run shows "Gap 3" as "Choose" and no rows, and the third run shows the one gap fitted and no rows
- **AND** an index that still exists keeps pointing at the option now at that place, the one text the `View` can show (design.md Risks), and the note is the only warning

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
