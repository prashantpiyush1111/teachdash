## MODIFIED Requirements

### Requirement: R6 The result and the stored answer of a matching item

After a send and after a reload the matching item SHALL show its stored pairs in the lists and its result under "Send": the item result once, then `AnswerResult`, one row per left item with its mark, the left text and "Your match: <text>" ("Not paired" for `null`), and "Right answer: <right>" for a wrong one. It renders nothing when `answer`, `marks` or `acceptedAnswers` do not line up with the left count. The rows belong to the stored answer. A changed item shows none (web-student-content R5).

#### Scenario: web-item-matching/R6-S1 A correct result has a row for every left item
- **GIVEN** a matching item of the content of R5-S1, answered `["яблоко", "собака", "дом"]` with the result `correct`, `marks` `["correct", "correct", "correct"]` and `acceptedAnswers` `[["яблоко"], ["собака"], ["дом"]]`, `itemChanged` false, content language `en`, UI language `en`, in a second run `ru` (a component test of the `AnswerResult`, and the page over stubbed requests)
- **WHEN** the result is shown
- **THEN** under the item result "Correct" (Russian «Верно») an ordered list named "Result per pair" (Russian «Результат по парам») has three rows, one for each left item in the left order: the `right` icon at `--icon-size-small` (`aria-hidden`), the visually hidden word "Correct", the left text in weight 600 and the line "Your match: яблоко" (Russian «Ваша пара: яблоко»), the left text and the stored text each in a span with the content language as `lang`
- **AND** a correct row has no "Right answer" line, the item result word is the only visible word of the result, and no row is a tab stop

#### Scenario: web-item-matching/R6-S2 A wrong result marks each left item and gives the right pair under a wrong one
- **GIVEN** a matching item of the content of R5-S1, answered `["яблоко", null, "собака"]` (a stored `null`, which only another API client can leave: the client's `check` never sends one and `itemChanged` does not rewrite the stored answer) with the result `wrong`, `marks` `["correct", "wrong", "wrong"]` and `acceptedAnswers` `[["яблоко"], ["собака"], ["дом"]]`
- **WHEN** the result is shown, in `en` and in `ru`
- **THEN** under the item result "Not correct" («Неверно») the first row has the `right` icon, "apple" in weight 600 and "Your match: яблоко", the second row has the `wrong` icon, the hidden word "Not correct", "dog", "Not paired" (Russian «Без пары») in place of the match and the muted line "Right answer: собака" (Russian «Правильный ответ: собака»), and the third row has the `wrong` icon, "house", "Your match: собака" and "Right answer: дом"
- **AND** the left text, the stored text and the right answer are in spans with the content `lang`, never clipped or ended with an ellipsis, and a correct row shows none of "Right answer"
- **AND** in a further run whose left, right and stored texts are `<b>x</b>`, `**a**`, `$$a$$` and `[l](u)` the rows show them as literal text nodes (the texts go through `PlainText`, as the `View` does), with no `b`, `strong`, `a` or formula element in the rows
- **AND** the strings are the keys `items.matching.result.perPair`, `.yourMatch`, `.notPaired` and `.rightAnswer`, not the keys of the other types

#### Scenario: web-item-matching/R6-S3 After a result the lists stay editable, the buttons carry no marks, and a new send replaces the rows
- **GIVEN** the item of R6-S2 shown with its result
- **WHEN** the student pairs "dog" with "собака" without sending, and then presses "Send"
- **THEN** after the presses the rows, the marks, the item result and the right pairs do not change, the item buttons carry no result mark, icon or colour (only the badges of the pairs), and the live region of the frame is not written; "Send" has the same label and is enabled
- **AND** the second `PUT` carries the new pairs, the old result block stays under the `View` with `aria-busy="true"` while it is held, and when the re-read returns the item result, the marks and the right pairs are replaced together and the result word is announced again, also when it is the same

#### Scenario: web-item-matching/R6-S4 Rows that do not line up are not drawn, and a null answer shows "Not paired"
- **GIVEN** the `AnswerResult` of `matching` over content with three left items (a unit test, one case per row): `marks` null; `marks` of two elements; `acceptedAnswers` of four arrays; `answer` of two elements; `marks` not an array; `marks` `["correct", 5, "wrong"]`; `acceptedAnswers` `[["a"], "b", ["c"]]`; `answer` null; all of them null
- **WHEN** it is rendered for each case
- **THEN** it renders nothing and never throws, so the page shows the item result line alone (and the note, if `itemChanged` is true)
- **AND** with `marks` of three marks, `acceptedAnswers` of three arrays and `answer` of three elements it renders the rows of R6-S1, and an `answer` element that is `null` shows "Not paired" and a non-string one the same, each with "Right answer: ..." under it when its mark is wrong

#### Scenario: web-item-matching/R6-S5 A reload shows the stored pairs with numbers in left order and the result
- **GIVEN** a lesson with a matching item of four left items whose `GET .../answers` entry holds `answer` `["яблоко", null, "дом", "дерево"]` (three pairs; the content is the left items "apple", "dog", "house", "tree" and the right items "дерево", "дом", "собака", "яблоко") with the result `wrong`, `marks` `["correct", "wrong", "correct", "correct"]` and `acceptedAnswers` `[["яблоко"], ["собака"], ["дом"], ["дерево"]]`, and a second matching item with no entry, and `[]` in a second run (a component test, and Playwright against the real backend after a send and a reload)
- **WHEN** the page is shown
- **THEN** the paired left items 1, 3 and 4 and their right items show the badges "1", "2" and "3" (the k-th paired left item is pair k, on both items of the pair), the second left item is unpaired, no message is shown, no item is pending, the stored answer fits, so the View makes no `onAnswer` call, the status regions of the View and the frame say nothing about pairs, and its result block is shown with the rows; the second item shows every item unpaired and no result, with no "unsaved" marker
- **AND** a pair made afterwards takes the lowest free number (R3-S4): with the left item 2 paired it is "4", and after "undo" of pair 2 the next pair takes "2"
- **AND** the second run gives every item of every matching item unpaired and no result, and with the stored answers failing to load the items and "Send" are held as web-student-content R4-S14 says

#### Scenario: web-item-matching/R6-S6 A changed item shows the note and drops the pairs that no longer exist
- **GIVEN** a matching item answered `["яблоко", "собака", "дом"]` with `itemChanged` true, `marks` and `acceptedAnswers` of three left items, while the teacher has since reworded "собака" to "пёс" (a component test; with the real backend the teacher edits the item through the API), in a second run the item now has four pairs, and in a third run two pairs (the teacher removed "house" and "дом"; "apple" with "яблоко" and "dog" with "собака" remain)
- **WHEN** the page is shown, and in the first run the student then presses "Send"
- **THEN** the neutral status message with the `info` icon and `role="status"`, "The teacher changed this item after your answer." (Russian «Учитель изменил этот элемент после вашего ответа.»), stands inside the result block, above the item result line, the pair of "dog" is dropped ("dog" shows unpaired, no mark and no message until a Send) and the other two pairs stay with their badges "1" ("apple" and "яблоко") and "2" ("house" and "дом")
- **AND** the Send of the first run sends no request: `check` finds "dog" unpaired (the stored "собака" is no longer a right text, so the mount report made it `null`), "dog" is marked "Pair this item." and has focus
- **AND** all three runs show the item result line and no rows, also the first, where the units line up (marks of three, answer of three, three left items); the third run shows the two pairs whose left index and right text still exist, with the badges "1" and "2"
- **AND** a stored text that still exists keeps pointing at the right item now carrying it, the one text the View can show (design.md Risks), and the note is the only warning

#### Scenario: web-item-matching/R6-S7 The rows fit a phone screen in English and Russian
- **GIVEN** a matching item of 25 pairs all wrong, a left and a right of 100 letters (one with no space) among them, in `en` and in `ru` (a browser test against the real backend)
- **WHEN** the result is shown at 360 and 320 CSS px
- **THEN** the left texts, the lines "Your match: ..." («Ваша пара: ...») and "Right answer: ..." («Правильный ответ: ...») are stacked lines that wrap anywhere and are not clipped, the item result «Неверно» wraps whole, and the page has no horizontal scroll
- **AND** the rows stand `--space-group` apart (between the border boxes of two rows) and the lines inside a row stand no further apart than `--space-adjacent` (computed styles), so the boundary of a three-line row is clear; the lists and the messages keep the spacing of R5-S3, and no row is a tab stop

#### Scenario: web-item-matching/R6-S8 The teacher's results page shows the same rows, with no content language
- **GIVEN** a teacher's results page (web-course-students R6) over an answers payload with a matching item of the content `{"pairs": [{"left": "apple", "right": "яблоко"}, {"left": "dog", "right": "собака"}]}` in its snapshot, answered `["собака", "яблоко"]` with `marks` `["wrong", "wrong"]` and `acceptedAnswers` `[["яблоко"], ["собака"]]`, a course whose content language cannot be read (`lang` is `''`) and in a second run a content language `en`, UI language `en`
- **WHEN** the page is shown
- **THEN** the item shows its `h2`, the result line "Not correct" and two wrong rows through `AnswerResultItem` ("apple", "Your match: собака", "Right answer: яблоко"; "dog", "Your match: яблоко", "Right answer: собака"), the left items taken from the projected content, with no `correct` and no pair index in the DOM
- **AND** with `lang` `''` no span of the rows carries a `lang` attribute, and in the second run the left, match and right-answer spans carry `en`
