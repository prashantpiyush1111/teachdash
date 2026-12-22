# Spec Delta

## ADDED Requirements

### Requirement: R5 The student sends a matching answer

On the student page the `View` of `matching` SHALL be controlled by the answer frame (`answer`, `onAnswer`, `disabled`, `errors`) over `(string | null)[]`: per left item the right text paired with it, `null` if unpaired. "Send" sends `{answer: value}` once every left item is paired; else each unpaired left item is marked with its message and the first takes focus, with no request. A 400 at `answer[i]` shows at left item `i`.

#### Scenario: web-item-matching/R5-S1 The controlled View shows the answer by right text and reports the fitted array
- **GIVEN** the `View` of the content `{"left": ["apple", "dog", "house"], "right": ["дом", "яблоко", "собака"]}` (a component test), with `answer` `["яблоко", null, "дом"]`, `onAnswer`, `disabled` false and `errors` `{}`, UI language `en`, in a second run `ru`
- **WHEN** it is shown, the student presses "dog" and then "собака", and then `disabled` becomes true; in a further run the student presses "dog" (a pending pick) and then `disabled` becomes true
- **THEN** "apple" and "яблоко" show the badge "1", "house" and "дом" the badge "2", and "dog" and "собака" are unpaired, from `answer` alone (the View keeps no pairs of its own: with `answer` static the pair "dog" and "собака" calls `onAnswer` with `["яблоко", "собака", "дом"]`, a right text and never an index, and the View keeps showing `answer` until the parent changes it); the stored `answer` of this run already fits, so the View makes no `onAnswer` call on mount
- **AND** with `disabled` every item button is natively disabled, and in the further run the pending "dog" is natively disabled too and keeps `aria-pressed="true"` (the component run proves the attribute; the disabled opacity and the accent fill are separate rules that no scenario couples), the one place a pick is proven to survive `disabled`, since a Send that passes `check` never has a pending pick (every left item paired means every right item paired)
- **AND** `answer` missing, `[]` or `["яблоко"]` shows the items it does not cover as unpaired, `["яблоко", null, "дом", "x"]` ignores the extra, and a text that is not among the right items, not a string, or repeated by a later left item (`["яблоко", "яблоко", null]`) leaves that left item unpaired; the View reports the fitted array of one value per left item, `null` where nothing is paired, through `onAnswer` when it mounts and when the left count changes, and only when `answer` does not already fit (a stored answer that fits causes no call and no extra render), so a first Send never posts `{answer: undefined}`
- **AND** without `onAnswer` it keeps its own state as R3-S2 says, whatever the other props, the markup holds no `correct`, and a press never calls a request

#### Scenario: web-item-matching/R5-S2 Send sends the right text of each left item in the left order
- **GIVEN** a lesson with a matching item of the content of R5-S1 and the student has paired "apple" with "яблоко", "dog" with "собака" and "house" with "дом", in the order house, apple, dog (a component test over stubbed requests, and Playwright against the real backend)
- **WHEN** the student presses "Send"
- **THEN** exactly one `PUT /api/student/courses/<courseId>/lessons/<lessonId>/items/<itemId>/answer` is sent with the body `{"answer": ["яблоко", "собака", "дом"]}` (the entry has no `answerBody`, the default is used; the order is the left order of the student view, never the order of the presses and never an index)
- **AND** the page sends nothing else for another item, the 200 is followed by one `GET .../answers`, and with the real backend the answer is stored and read back as the same array
- **AND** Tab visits the left items in their order ("Items"), then the right items ("Matches"), then "Send", and no message, row or live region is a tab stop
- **AND** Enter and Space on an item act as a press and never send the form (the items are `type="button"` with no key handler), and only the "Send" button does

#### Scenario: web-item-matching/R5-S3 Unpaired left items stop the send and every one is marked
- **GIVEN** a matching item of the content of R6-S5 (the left items "apple", "dog", "house", "tree" and the right items "дерево", "дом", "собака", "яблоко"), "apple" paired with "яблоко" and "dog", "house" and "tree" unpaired, one right item pending, a log of every request, UI language `en`, in a second run `ru`, and in a third run no item paired and "dog" (a left item) pending (a component test; the border in a browser test); the `check` of the entry in a unit test with the content of R5-S1 over `["яблоко", null, "дом"]`, over `["яблоко", "x", "дом"]` (a text that is not among the right items), over `["яблоко", "яблоко", "дом"]` (a repeated text) and over `["яблоко", "собака", "дом"]`
- **WHEN** the student presses "Send" from the keyboard (Tab to it, then Space; with a mouse click the border and the messages carry the state, and no focus ring is drawn)
- **THEN** no request is sent, "dog", "house" and "tree" each have `aria-invalid="true"`, the strong danger border (`--border-width-strong`, `--color-danger-text`, the padding reduced by one border width so the text does not move) and `aria-describedby` naming a message under the item (inside its list entry): "Pair this item." (Russian «Выберите пару для этого элемента.», no number prefix), with the alert icon and no `role="alert"`; "apple" is not marked
- **AND** focus is on "dog", the first unpaired left item in document order, with its focus ring, "Send" stays enabled with its label, no banner is shown, the live regions are not written, and the pairs and the pending pick stay as they were (the pick is not part of the answer)
- **AND** the third run marks all four items, and "dog", which is marked and also pending, keeps the accent-subtle fill and `aria-pressed="true"` and takes the danger border (no change of padding or size)
- **AND** under a hover (`@media (hover: hover)`, a browser test with computed styles) a marked item keeps its danger border, and an unmarked item keeps the hover border of R3-S7: the rule for a marked item outranks the hover rule `.item:not([aria-pressed='true']):hover` of the stylesheet
- **AND** in the browser test with computed styles the distance from the bottom of a message to the top of the next item in its list is `--space-group` in total (it replaces the list's `--space-inline` gap for that item and is not added to it), and the message stands `--space-inline` below its button, so the next item reads as the next group
- **AND** `check` returns `REQUIRED` for the index of a `null`, of a text that is not among `content.right` and of a text that repeats an earlier unit's (the later unit), and nothing for the last array, with the same message "Pair this item." for all of them, so that no body is sent that the backend would refuse at `answer[i]`

#### Scenario: web-item-matching/R5-S4 A change of an item's pair clears its mark only, and the next send checks everything again
- **GIVEN** the item of R5-S3 after a failed send, with "dog", "house" and "tree" marked
- **WHEN** the student pairs "dog" with "собака", then presses "house" (it becomes the pending pick), and then presses "Send" with "house" and "tree" still unpaired
- **THEN** after the pair "dog" has no `aria-invalid`, no `aria-describedby`, no strong danger border and no message, while "house" and "tree" stay marked with their messages; making "house" pending does not clear its mark; no request is sent by the presses
- **AND** the second send finds "house" and "tree" unpaired, sends nothing, marks both again and moves focus to "house"; pairing "house" with "дом" and "tree" with "дерево" and a third send then sends the right text of each left item in the left order, `{"answer": ["яблоко", "собака", "дом", "дерево"]}`
- **AND** a pair made and then undone ("dog" paired, then pressed again) marks "dog" again at the next send, also when `check` or a 400 repeats the same codes: the View resets its record of changed items when it receives a new `errors` value (its identity, not different content) in the render that receives it, not in an effect, so the first commit after the check already draws the marked item, focus goes to it, and no banner "The answer could not be sent. Try again." is shown
- **AND** the same holds for a message that came from a 400 (R5-S6): it goes as soon as the pair of its item changes
- **AND** in the first run of R5-S6 (every left item paired: "apple" with "яблоко", "dog" with "собака", "house" with "дом"), where "apple" is marked, pressing "яблоко" (its right partner) undoes the pair, so "apple" is unpaired and loses its mark, its message and its badge, while the other marked items stay marked

#### Scenario: web-item-matching/R5-S5 While busy or held the items are disabled and focus comes back
- **GIVEN** a matching item with every left item paired, the `PUT` held, and in a second run the `PUT` answered and the re-read `GET .../answers` held, and in a third run the stored answers failing to load (web-student-content R4-S14)
- **WHEN** the student presses "Send", and in the first runs a second submit of the form is dispatched in code while the first is in flight
- **THEN** every item button of both lists is natively disabled with `--opacity-disabled` and `cursor: not-allowed` and no change of border under a hover (the rule for a disabled item outranks the hover rule of the stylesheet; a browser test with computed styles), each keeps its badge and a paired item has no `aria-pressed` attribute, as before, "Send" reads "Sending…" (Russian «Отправка…») with its width kept (web-student-content R4-S5), and one `PUT` only is sent
- **AND** Tab skips the disabled items, and after the re-read the items are enabled again with the same badges, and focus is on "Send" when it had it at the send, and on the item that had it when the submit came from an item (the frame restores it once the item is enabled); the third run shows every item and "Send" natively disabled and a press sends nothing
- **AND** an item pressed while the item shows its result is enabled and editable (R6-S3)

#### Scenario: web-item-matching/R5-S6 A 400 at a left item is shown at that item, a 400 at the answer is the changed item
- **GIVEN** a matching item of the content of R5-S1 with every left item paired ("apple" with "яблоко", "dog" with "собака", "house" with "дом") and a `PUT` answering 400 `VALIDATION_FAILED` with `errors` `[{"field": "answer[0]", "code": "INVALID_FORMAT"}, {"field": "answer[2]", "code": "INVALID_TYPE"}]` (a component test; with the real backend, the teacher having reworded a right text that the student had paired after the page loaded, which the backend answers with INVALID_FORMAT at that `answer[i]`), in a second run `[{"field": "answer[1]", "code": "TOO_LONG"}]`, in a third run `[{"field": "answer", "code": "TOO_SHORT"}]` after the teacher added a pair, and in a fifth run `[{"field": "answer", "code": "TOO_LONG"}, {"field": "answer[0]", "code": "INVALID_FORMAT"}]` after the teacher removed a pair (the real body is then longer than the item)
- **WHEN** the student sends
- **THEN** in the first run the left items 1 and 3 are marked as R5-S3 says, each with the message "This match is not valid. Reload the lesson and pair this item again." (Russian «Эта пара недопустима. Загрузите урок заново и снова выберите пару.») under it, focus is on the first, and the pairs stay
- **AND** in the second run any other code shows the text of `fieldErrors.<code>` alone under item 2, and a code with no `fieldErrors` key (a fourth run, `answer[1]` with `NO_SUCH_CODE`) reads the not-valid text of the first run, never the raw key
- **AND** the third run shows the danger banner "This item changed. Reload the lesson and answer again." with "Reload" and no item marked (web-student-content R4-S11 and R4-S16), focus stays on "Send", and "Reload" shows the lesson with the new content and the stored answers
- **AND** the fifth run shows the same banner and no marked item: the frame lets a code at `answer` win over the codes at `answer[i]` (web-student-content R4-S16 and `AnswerFrame`), so the INVALID_FORMAT of `answer[0]` marks nothing, focus stays on "Send" and the pairs stay
- **AND** the marks and messages are cleared when the next send starts, and an `answer[i]` at or past the current left count marks nothing (web-student-content R4-S17)

#### Scenario: web-item-matching/R5-S7 A missing item, a locked answer, a too large body and any other failure are the frame's banners
- **GIVEN** a matching item with every left item paired and a `PUT` answering 404 (the re-read of the lesson answering 404 in the first run and 200 in the second), in a third run 409 `HOMEWORK_LOCKED`, in a fourth 413 `FILE_TOO_LARGE`, in a fifth 500 and in a sixth a network failure
- **WHEN** the student sends
- **THEN** each outcome is the one web-student-content R4-S12 and R4-S13 give (the not-available state, then the banners "The answer could not be sent. Try again.", "This answer can no longer be changed." and "The answer is too large to send. Shorten it and send again."), with focus as they say
- **AND** the pairs stay in the lists, no item is marked, and the banner clears when the next send starts
- **AND** a corrupt matching item with no left item (the content `{"left": [], "right": []}`; only a corrupt payload reaches it) shows the form with the muted empty line of the `View` and "Send", `check` returns nothing and never throws, "Send" sends `{"answer": []}` and the frame's flow applies to whatever the response is (a 200 is read back as R5-S2 says; a 400 at `answer`, if the backend gave one, is the banner with "Reload" of R5-S6; a component test with a stubbed 400 covers the banner)

#### Scenario: web-item-matching/R5-S8 The messages and Send fit a phone in English and Russian
- **GIVEN** a matching item of 25 pairs with a left and a right of 100 letters (one with no space) among them, no item paired, at 360 CSS px and in a second run at 320 CSS px, UI language `en` and in further runs `ru` (a browser test against the real backend)
- **WHEN** the student presses "Send"
- **THEN** the 25 messages stand under their items, wrap (`overflow-wrap: anywhere`) and none is clipped, the items wrap with their text, no item is wider than the box, and the page has no horizontal scroll
- **AND** focus is on the first item, not hidden by the tab bar (WCAG 2.4.11) and its ring not clipped by the message below it, and "Send" is full width and not hidden when focused

#### Scenario: web-item-matching/R5-S9 A marked item reads its state and its message
- **GIVEN** the item of R5-S3 after a failed send, and a second item marked by a 400 (a browser test with the accessibility tree, and the screen-reader check of the live check)
- **WHEN** the marked item has focus
- **THEN** its accessible description is the text of its message (through `aria-describedby`, whether or not a reader announces `aria-invalid`), and it is a native `button` with no changed `role`
- **AND** the marked state is never colour alone: the border is `--border-width-strong` against `--border-width` of an unmarked item, and the message carries the alert icon and its text
- **AND** under a hover (`@media (hover: hover)`, a browser test with computed styles) a marked item keeps its danger border and a disabled item changes nothing, whatever the order of the rules in the stylesheet
- **AND** an unmarked item, a disabled one and a pending one are told apart from a marked one by the attribute, the border weight or colour, and the message

### Requirement: R6 The result and the stored answer of a matching item

After a send and after a reload the matching item SHALL show its stored pairs in the lists and its result under "Send": the item result once, then `AnswerResult`, one row per left item with its mark, the left text and "Your match: <text>" ("Not paired" for `null`), and "Right answer: <right>" for a wrong one. It renders nothing when `answer`, `marks` or `acceptedAnswers` do not line up with the left count. The rows belong to the stored answer.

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
- **AND** the first run shows the rows (marks of three, answer of three, three left items) with "Your match: собака" as stored, the second run shows the item line and no rows (the marks hold three, the item four: R6-S4), and the third run shows the two pairs whose left index and right text still exist, with the badges "1" and "2", and no rows
- **AND** a stored text that still exists keeps pointing at the right item now carrying it, the one text the View and the rows can show (design.md Risks), and the note is the only warning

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

## MODIFIED Requirements

### Requirement: R1 The Matching type and its pairs editor

The client SHALL register the item type `matching` ("Matching", short name "Match") as the fourth registry entry, in the picker group "Order and match". Its `Editor` is a list of 2 to 25 rows of a left and a right text input with "Up", "Down" and Remove, "Add pair" and a counter "Pairs: n of 25"; it emits `{pairs}` on each change, never on mount, and stores texts as typed. A new item opens as a draft: `initialPayload` returns `null`, `draftPayload` two empty pairs.

#### Scenario: web-item-matching/R1-S1 The matching entry
- **GIVEN** the application's registry, the UI language `en` and in a second run `ru` (unit tests of the entry)
- **WHEN** the entry of the code `matching` is read and its functions are called
- **THEN** it is the fourth entry of the registry, after Theory, gap fill and the list choice, its names are the keys `items.types.matching.short`, `.full` and `.description` of the catalogue ("Match", "Matching", "The student matches left and right items."; «Пары», «Соответствие», «Ученик соотносит элементы левой и правой колонок.»), and its icon is `tMatching`
- **AND** `initialPayload("en")` and `initialPayload("ru")` return `null`, and `draftPayload("en")` and `draftPayload("ru")` return `{"pairs": [{"left": "", "right": ""}, {"left": "", "right": ""}]}`, a new object on each call
- **AND** the entry has an `AnswerResult` and a `check`, and no `answerBody` (the default body `{answer: value}` carries the right texts): the student's answer and result are R5 and R6 of this capability

#### Scenario: web-item-matching/R1-S2 The editor is a labelled group of pairs with a hint, named inputs and named buttons
- **GIVEN** a selected matching item with the pairs `{"apple", "яблоко"}`, `{"dog", "собака"}` and `{"house", "дом"}`, UI language `en`, in a second run a Russian course and the UI language `ru` with the pairs `{"Москва", "Russia"}` and `{"Париж", "France"}` (a component test)
- **WHEN** the editor is shown
- **THEN** below the Title field there is a group named "Pairs" («Пары»), a muted `--text-small` hint above the rows that reads "Each row is one pair. Students see the left items in this order and the right items shuffled. Use 2 to 25 pairs, each side up to 100 characters." (Russian «Каждая строка задаёт одну пару. Ученики видят левые элементы в этом порядке, а правые перемешанными. Нужно от 2 до 25 пар, в каждой части не больше 100 символов.»), and the group is described by the hint
- **AND** the rows are the items of one ordered list, in the stored order; each row has two native single-line text inputs named "Pair 1, left item" and "Pair 1, right item" (Russian «Пара 1, левый элемент» and «Пара 1, правый элемент»), holding the stored texts, carrying the content language as `lang`, with no `maxlength` and no key handler of the page, and the buttons "Up: Pair 1", "Down: Pair 1" («Вверх: Пара 1», «Вниз: Пара 1») and an icon button `close` named "Remove pair: apple" («Удалить пару: apple»), whose tooltip reads "Remove pair" («Удалить пару»)
- **AND** a row whose left text is empty or blank has the Remove name "Remove pair: Pair 2" (Russian «Удалить пару: Пара 2»), the row's number in place of the text
- **AND** under the list stand the quiet button "Add pair" («Добавить пару») with the `plus` icon and the counter "Pairs: 3 of 25" («Пар: 3 из 25»), and the Title field, the footer and the preview area are those of the Theory editor

#### Scenario: web-item-matching/R1-S3 The rows are a grid under a heading row when the list is wide and stacked with visible labels when it is narrow
- **GIVEN** a matching item with three pairs in the editor of a single column at 1280 CSS px (a list at least as wide as the threshold of design.md decision 3, tuned so that this editor is wide), in a second run at 360 CSS px, in a third run with the UI language `ru` at 360 CSS px, and in a fourth run at 1600 CSS px on `desktop-chromium` only, with the tree shown, where the editor is the two-column one and its rows list is about 420 CSS px (26rem) wide, narrower than the threshold (a browser test)
- **WHEN** the editor is shown
- **THEN** in the first run a heading row "Left item" and "Right item" (Russian «Левый элемент», «Правый элемент») stands above the rows, hidden from assistive technology, each row is one line of the two inputs in equal columns and the three actions, the actions are aligned with the top of the inputs, the inputs show no label of their own, and the accessible names of R1-S2 are unchanged
- **AND** in the second and third runs there is no heading row, each input shows its label ("Pair 1, left item") above it, the three actions of the row stand on one line under the inputs and start at the left edge, the rows are separated by a `--color-divider` rule with `--space-group` spacing, and the page has no horizontal scroll
- **AND** in the fourth run the rows are stacked as in the second, with no heading row and each input showing its label, although the screen is wide: the switch follows the list's own width (a container query), not the viewport
- **AND** in every run each of "Up", "Down" and "Remove pair" is at least `--control-height` high for a touch pointer (`--row-action-size` for the icon button with a mouse), the buttons do not touch each other or the inputs, and the focus ring of each control is complete

#### Scenario: web-item-matching/R1-S4 The counter follows the rows, Remove stops at 2 pairs and Add at 25
- **GIVEN** the editor of R1-S2 over an item with two pairs, UI language `en` and in a second run `ru` (a component test)
- **WHEN** the editor is shown (state A, two pairs), then "Add pair" is pressed once (state B, three pairs), then pressed until the rows number 24 (state C), then once more (state D, 25 pairs), and then "Remove pair" is pressed once (state E, 24 pairs)
- **THEN** in state A the counter reads "Pairs: 2 of 25", every "Remove pair" is natively `disabled`, and "Add pair" is enabled
- **AND** in state B the counter reads "Pairs: 3 of 25" and every "Remove pair" is enabled; in state C the counter reads "Pairs: 24 of 25" and "Add pair" is enabled
- **AND** in state D the counter reads "Pairs: 25 of 25" (Russian «Пар: 25 из 25») in the same look as in state C, "Add pair" is natively `disabled` with the disabled opacity, every "Remove pair" is enabled, and no row can be added by any key; in state E "Add pair" is enabled again and the counter reads "Pairs: 24 of 25"
- **AND** the counter is in tabular figures, is no live region and has no `role`, nothing is announced when it changes, and a disabled control shows no tooltip

#### Scenario: web-item-matching/R1-S5 Typing emits the pairs as typed, mounting emits nothing
- **GIVEN** the editor of R1-S2 shown over a saved item with no unsaved changes (the pairs apple, dog, house of R1-S2; a component test)
- **WHEN** it mounts, then the teacher types "s" at the end of the left text of pair 1 and deletes it again, then clears the left text of pair 1 and types `go ` (a trailing space), clears the left text of pair 2 and types `Go`, clears the left text of pair 3 and types `go`, and sets the right text of pair 1 to `go`
- **THEN** the mount calls no `onChange` and the note reads "Saved" with "Discard" disabled; each typed or deleted character calls `onChange` once with `{"pairs": [...]}` holding every row as `{"left", "right"}` in row order, so after the first "s" the note reads "Unsaved changes", and after the deletion of that "s" the payload equals the saved one (the first row's left is "apple" again), the note reads "Saved" and "Discard" is disabled again
- **AND** the texts are stored as typed: `go ` with its space, `Go` and `go` as three different lefts, and a left that equals a right, with nothing trimmed, case-folded or normalised, and no row is dropped or reordered by typing

#### Scenario: web-item-matching/R1-S6 "Add pair" appends an empty row and focuses its left input
- **GIVEN** the editor of R1-S2 over a saved item with two pairs at 1280 CSS px, and in a second run at 360 CSS px with the page scrolled to the end of the list (a component test and a browser test)
- **WHEN** the teacher presses "Add pair"
- **THEN** a third row is appended last with two empty inputs named "Pair 3, left item" and "Pair 3, right item", `onChange` is called once with the payload plus `{"left": "", "right": ""}`, the counter reads "Pairs: 3 of 25", and focus is on the new row's left input, not on `<body>` and not on the disabled button
- **AND** in the second run the new row is scrolled into view and its left input is not hidden by the sticky footer or the tab bar, and no request is sent in either run

#### Scenario: web-item-matching/R1-S7 "Remove pair" removes its row and puts focus on a named control
- **GIVEN** the editor of R1-S2 over a saved item with the pairs `{"apple", "яблоко"}`, `{"dog", "собака"}`, `{"house", "дом"}` and `{"tree", "дерево"}` (a component test)
- **WHEN** the teacher presses "Remove pair: dog", then "Remove pair: tree" (the last row), and then tries to press a Remove button at two pairs
- **THEN** after the first press the rows read apple, house, tree, `onChange` is called once with the three pairs, the counter reads "Pairs: 3 of 25", and focus is on the left input of the row that took the removed row's place ("Pair 2, left item", holding "house")
- **AND** after the second press, the removed row being the last, focus is on the left input of the row before it ("Pair 2, left item"), the rows read apple, house, and every Remove button is natively disabled, so a third press does nothing
- **AND** no confirmation is asked (the form has "Discard"), no request is sent, the numbers of the remaining rows follow their position, and focus is never on `<body>`

#### Scenario: web-item-matching/R1-S8 "Up" and "Down" move a row and focus follows it
- **GIVEN** the editor of R1-S2 over a saved item with the pairs apple, dog, house in that order, UI language `en` and in a second run `ru` (a component test)
- **WHEN** the teacher presses "Down: Pair 1", then "Down: Pair 2" (the same row, now second), then "Up: Pair 3" (the same row, now last), and in a further run on a fresh list presses "Up: Pair 3", then "Up: Pair 2"
- **THEN** after the first press the rows read dog, apple, house with `onChange` called once, the moved row's own "Down" button (now named "Down: Pair 2") has focus, and "Up" of the first row and "Down" of the last row are natively `disabled` at every moment
- **AND** a move that brings the row to the last position puts focus on the row's "Up" (after the second press, rows dog, house, apple: "Up: Pair 3"), and a move to the first position puts focus on its "Down" (in the further run after the second press, rows house, apple, dog: "Down: Pair 1"), never on the disabled button and never on `<body>`, as web-content-items R3-S8 and R3-S9 say for items; any other move leaves focus on the same button of the moved row (after the third press, rows dog, apple, house: "Up: Pair 2")
- **AND** the texts, the counter and the row messages (R2-S8) move with the row, the values typed in a row stay with it, and no request is sent

#### Scenario: web-item-matching/R1-S9 The rows are rewritten from the payload only when it no longer matches
- **GIVEN** the editor of R1-S2 over a saved item with the pairs apple, dog, in which the teacher has typed "s" at the end of the left text of pair 2 with the caret in the middle, and a component test over a stubbed save
- **WHEN** the teacher types another character, then a Save succeeds with the answer's payload equal to what was sent, then in a second run presses "Discard" and confirms "Discard changes", and in a third run the draft is reset by "Load saved version" (web-content-items R8-S17)
- **THEN** while typing and after the Save the texts, the caret and the focus stay as typed in the same input (the rows keep their own identity)
- **AND** after "Discard changes" or "Load saved version" the rows show the saved pairs, and the messages and marks of an earlier Save are gone

#### Scenario: web-item-matching/R1-S10 A pick of "Matching" opens the draft and the first Save creates the item, against the real backend
- **GIVEN** the real backend, a teacher with a course whose target language is `en`, a lesson with a part holding no item, and the picker open, at 1280 CSS px (`desktop-chromium`) and in a second and a third run at 360 CSS px (`phone-chrome` and `phone-safari`)
- **WHEN** the teacher activates the entry "Matching", types `go` and `идти` into pair 1 and `walk ` (a trailing space) and `ходить` into pair 2, and presses "Save" once
- **THEN** after the pick no request of any kind has been sent, the editor shows two empty rows with the counter "Pairs: 2 of 25", both "Remove pair" buttons disabled, and the muted preview line "Appears here after you save the item." stands in place of the box (web-content-items R15-S1, R15-S2)
- **AND** at 1280 CSS px the part holds one row "Match, Not saved yet" with `?item=new`; at 360 CSS px no draft row is shown, since the outline is not shown (R15-S3), and `?item=new` is in the address
- **AND** after "Save" exactly one `POST` is sent with the body `{"type": "matching", "payload": {"pairs": [{"left": "go", "right": "идти"}, {"left": "walk ", "right": "ходить"}]}}` and no `title` key (R16-S1), the trailing space of "walk " kept
- **AND** the answer 201 gives the new id in the address, the note "Saved", the preview box with the two lists, and focus on the editor heading (R16-S2); at 1280 CSS px the part holds exactly one row "Match, go - идти" with the new id, and at 360 CSS px the editor view stays (R16-S3), and after the title bar's back button the outline shows that one row

#### Scenario: web-item-matching/R1-S11 Discarding an edited matching draft sends nothing, against the real backend
- **GIVEN** the draft of R1-S10 open and edited with `go` in the left text of pair 1, at 1280 CSS px and in two runs at 360 CSS px
- **WHEN** the teacher presses "Discard", and then "Discard changes"
- **THEN** "Discard changes?" is asked first (web-content-items R17-S2), and after "Discard changes" focus is on the part's "Add item" and the part holds no item: at 1280 CSS px the draft row is gone, at 360 CSS px the outline is shown (R17-S7) with no draft row
- **AND** no `POST` and no other request of the item was sent during the run

### Requirement: R4 The preview, the lesson preview, the student page and the outline row

The "How students see it" box and the lesson preview page SHALL show the `View` over its own state: nothing is sent, and the pairs are lost on Discard, on "Load saved version" and on another item. On the student page the `View` sits in the answer frame, with "Send" (R5, R6), over the backend's `{left, right}`. `outlineText` SHALL return the first pair as "left - right", which the row shows wrapped and never clamped.

#### Scenario: web-item-matching/R4-S1 The preview follows the typed pairs and keeps the pairs by left index
- **GIVEN** a selected matching item with the pairs `{"apple", "яблоко"}`, `{"dog", "собака"}` and `{"house", "дом"}`, in the editor at 80rem and wider (a component test, the preview delay passed), with the pair "apple" and "яблоко" made in the preview
- **WHEN** the teacher types "s" at the end of the left text of pair 1, and in further runs changes the right text "яблоко" to "яблоки", adds a pair at the end and fills it with "fish" and "рыба", presses "Down: Pair 1", and clears the left text of pair 3
- **THEN** after the preview delay the preview shows the lists of the current pairs; in the first run the pair stays (it is kept by the left's index and the right's value) and the left item reads "apples"
- **AND** in the second run the right value "яблоко" is no longer in the lists, so the pair is dropped and the others stay; in the third run the new pair appears as an unpaired item and the pair stays; in the fourth run the pair stays with the left index 0, now "dog" (a pick follows its index, as the list choice's picks follow their gap's, preview only); in the fifth run the pair with a blank side is left out of the lists and the others stay
- **AND** the order of the right list is the shuffle of `project` of the current texts, so it can change while the teacher types or moves a row (the shuffle follows the texts, and the rotation follows the stored order of the rights), and a pair is never kept for a right text that no longer exists; a pending pick whose item no longer exists is dropped too

#### Scenario: web-item-matching/R4-S2 The preview of an empty or incomplete item and the resets
- **GIVEN** a selected matching item whose pairs are `{"", ""}` and `{"", ""}` (the texts cleared by the teacher), in a second run one complete pair and one pair with a blank right, and in a third run a draft with whatever is typed
- **WHEN** the preview is shown
- **THEN** the first run shows the muted line "The text appears here as students will see it." («Здесь появится текст так, как его увидят ученики.») in the box, the second shows the one complete pair as two unpaired items, and the preview of a draft shows the muted line of web-content-items R15-S2 and no box, whatever is typed
- **AND** in further runs with a pair made, the pair is cleared by a confirmed "Discard changes", by "Load saved version" (web-content-items R8-S17) and by opening another item, including another matching item: the preview is keyed by the item id and its resets, as the preview of a gap-fill item is (web-content-items R11-S3)

#### Scenario: web-item-matching/R4-S3 `outlineText` gives the first pair as "left - right" and never throws
- **GIVEN** the `matching` entry (a unit test), and the payloads: pairs `{"apple", "яблоко"}`, `{"dog", "собака"}`; `{"", "x"}` first; `{"a", ""}` first; `{"", ""}` first; `{"pairs": []}`; `null`; `{"pairs": "x"}`; `{"pairs": [null, {"left": "go", "right": "идти"}]}`; `{"pairs": [{"left": 5, "right": "b"}]}`; and a pair whose left is "line one", a newline and "line two" with the right "r"
- **WHEN** `outlineText` is called with each
- **THEN** the results are "apple - яблоко", "x" (only the non-blank side, with no separator), "a", "", "", "", "", "go - идти" (a `null` pair is skipped), "b" (a non-string side counts as blank), and "line one - r" (the first non-blank line of each side)
- **AND** the separator is a space, an ASCII hyphen and a space, the result is never clamped or ended with an ellipsis, and the function never throws, since the rows call it for every item, a corrupt one too

#### Scenario: web-item-matching/R4-S4 The row shows the icon, the short name and the pair, wrapped
- **GIVEN** a part with a theory item "Hello, my name is Anna." and a matching item whose first pair is `{"apple", "a fruit that grows on trees in orchards and gardens all over the temperate world"}`, at 80rem and wider and at 360 CSS px, UI language `en`, and in a second run `ru` with the first pair `{"яблоко", "плод яблони, который растёт в садах и огородах по всей стране"}`
- **WHEN** the teacher opens the lesson page, and chooses the matching row
- **THEN** the row has the muted icon `tMatching` and the short name "Match" (Russian «Пары») in the type column, which fits `--type-label-width` (3rem; 5.5rem in Russian) without breaking the word, and the text "apple - a fruit that grows on trees in orchards and gardens all over the temperate world" wrapped on as many lines as it needs, never clamped
- **AND** the accessible name of the row is "Match, " followed by the whole text of the row, and the selected row is marked as the other rows are, the editor heading of the item is "Matching" («Соответствие»), and the page has no horizontal scroll at 360 CSS px
- **AND** the picker shows the group "Order and match" («Порядок и соответствие») with the entry "Matching" in it, the group's other entries being those of web-content-items R2-S2

#### Scenario: web-item-matching/R4-S5 The lesson preview page shows the lists and sends nothing
- **GIVEN** a lesson with a matching item of three pairs, a theory item and a log of every request the page makes, the lesson preview page (web-content-items R21, R22) at 1280 CSS px and at 360 CSS px, UI language `en`
- **WHEN** the page is shown and the teacher makes two pairs and undoes one
- **THEN** the item shows its title when it has one and the instruction line, the lists "Items" and "Matches" in the reading column (side by side at 1280 CSS px, stacked at 360 CSS px, R3-S6), the left items in the stored order, and the pairs as the badges of R3-S2
- **AND** no request is sent for the presses, nothing but the hidden status of R3-S8 is announced, there is no form and no button of the item besides the item buttons, and the DOM holds no pair index and no `data-*` attribute that tells which right item belongs to which left one

#### Scenario: web-item-matching/R4-S6 Until #532 a student sees the live lists and no Send button
- **GIVEN** the application's registry and a student's lesson page holding a matching item (its `content` the student's shape `{"left": [...], "right": [...]}` as the backend gives it, the right list in its own order), a theory item and an item of an unregistered type, in a component test over a stubbed lesson, in `en` and in `ru`
- **WHEN** the page is shown and the student makes a pair
- **THEN** the matching item is one form holding its two lists with the right items in exactly the order received (the `View` does not shuffle them again) and one "Send" button (web-student-content R4-S1), since its entry has an `AnswerResult`; the pair is shown with its badge, and no request is sent for the pair alone
- **AND** the title of this scenario is kept as on main so that its ID matches; since #532 the student sees the answer form with Send
- **AND** the preview boxes and the lesson preview page keep their local `View` with no Send (R4-S5); the unregistered item keeps its muted line and the theory item is shown as usual
