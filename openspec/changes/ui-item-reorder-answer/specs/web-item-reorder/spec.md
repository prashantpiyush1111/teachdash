# Spec Delta

## ADDED Requirements

### Requirement: R5 The student sends a reorder answer

On the student page the `View` of `reorder` SHALL be controlled by the answer frame over `string[][]`: per entry the placed unit texts in line order. "Send" sends `{answer: value}` once every entry holds all of its units; else each incomplete entry's answer box is marked with its message, the first takes focus and nothing is sent. A 400 at `answer[i]` shows at entry `i`.

#### Scenario: web-item-reorder/R5-S1 The controlled View shows the answer and reports the fitted value
- **GIVEN** the `View` of the content `{"mode": "words", "entries": [{"units": ["apples", "I", "green", "like"]}, {"units": ["books", "She", "reads"]}]}` (a component test) with `onAnswer`, `disabled` false, `errors` `{}` and `answer` `[["I", "like"], []]`, UI language `en`, in a second run `ru`; in further runs `answer` missing, `[null, ["She"]]`, `[["I", "I", "nope", "like"]]`, `"x"`, and `[["I"], [], ["x"]]`
- **WHEN** it is shown, and in the first run the student presses "green" with a parent that keeps `answer` as it is, and then with a parent that stores what `onAnswer` gives
- **THEN** exercise 1's line reads "I", "like" and its bank "apples", "green", exercise 2's line is empty, from `answer` alone, and no `onAnswer` call and no status text is made on mount, since the value already fits
- **AND** the press calls `onAnswer` once with `[["I", "like", "green"], []]`; with the static parent the line still reads "I", "like", with the storing parent it reads "I", "like", "green"
- **AND** a value that does not fit is reported once on mount as one list of texts per entry: missing and `"x"` give `[[], []]`; `[null, ["She"]]` gives `[[], ["She"]]` (a `null` entry is `[]`, a partial list stays); `[["I", "I", "nope", "like"]]` gives `[["I", "like"], []]` (a text with no free unit is dropped); `[["I"], [], ["x"]]` gives `[["I"], []]`; so a first "Send" never posts `{answer: undefined}`
- **AND** without `onAnswer` the `View` keeps its own picks as R3-S14 says

#### Scenario: web-item-reorder/R5-S2 Send sends the placed texts of each entry in line order
- **GIVEN** a lesson with a reorder item of the content of R5-S1 and every unit of both entries placed (a component test over stubbed requests, and Playwright against the real backend), UI language `en` and in a second run `ru`; and, for Tab, Enter and Space, a Playwright keyboard test on the same item that starts with one unit of each entry placed, so that line units, bank units and "Start again" are all there
- **WHEN** the student presses "Send"
- **THEN** exactly one `PUT /api/student/courses/<courseId>/lessons/<lessonId>/items/<itemId>/answer` is sent with the body `{"answer": [["I", "like", "green", "apples"], ["She", "reads", "books"]]}` for that order of presses: one list per entry, the texts in line order, never slots or indexes, and the entry has no `answerBody`
- **AND** the 200 is followed by one `GET .../answers`, no request is sent for another item, and with the real backend the answer is stored and read back as the same value; an item with one entry sends a list of one list
- **AND** Tab visits, per entry, the units of the line, the units of the bank and "Start again", then "Send"; messages, rows and live regions are no tab stops
- **AND** Enter and Space on a unit act as a press and never send the form; only "Send" sends it

#### Scenario: web-item-reorder/R5-S3 Incomplete entries stop the send and every one is marked
- **GIVEN** a reorder item with three entries in the mode `words`: entry 1 partly placed, entry 2 with every unit placed, entry 3 with none; a log of every request; UI language `en`, in a second run `ru`; in further runs an item with one entry and nothing placed, and an entry `["go", "go", "went"]` with "go", "went" placed (a component test; the border in a browser test); and the entry's `check` in a unit test over content with the units `["go", "went", "go"]` and the values `["go", "go", "went"]`, `["went", "go", "go"]`, `[]`, `["go", "went"]`, `["go", "went", "went"]`, `["go", "go", "went", "go"]`, a `null` entry and a missing entry
- **WHEN** the student presses "Send" from the keyboard (Tab to it, then Space)
- **THEN** no request is sent; the answer boxes of entries 1 and 3 are each a `role="group"` named "Your answer" («Ваш ответ») with `tabindex="-1"`, `aria-invalid="true"`, the strong danger border (`--border-width-strong`, `--color-danger-text`, the padding reduced by one border width, so neither the text nor the height of the box changes) and `aria-describedby` naming the message of their entry; entry 2 is not marked
- **AND** each message reads "Place all the parts." (Russian «Расставьте все части.», no number, the same in every mode), with the alert icon and no `role="alert"`, below the box and the hint inside its exercise
- **AND** focus is on the answer box of entry 1, the first marked one in document order, with its focus ring; Enter there places nothing and sends nothing; "Send" stays enabled with its label, no banner is shown, the live regions are not written and the lines and banks stay as they were
- **AND** the mark sits on the box whatever the bank holds: full (nothing placed), partly emptied or empty; no unit button carries `aria-invalid`
- **AND** `check` returns `REQUIRED` for the index of every entry whose value does not equal its units as a multiset (`[]`, `["go", "went"]`, `["go", "went", "went"]`, the four texts, `null`, missing) and nothing for `["go", "go", "went"]` and `["went", "go", "go"]`, so no body that the backend would refuse at `answer[i]` is sent

#### Scenario: web-item-reorder/R5-S4 A change of an entry's line clears its mark only, and the next send checks everything again
- **GIVEN** an item of three entries after a failed send with all three marked
- **WHEN** the student places one unit in entry 1 (still incomplete), takes a unit back in entry 2, leaves entry 3, and presses "Send" again
- **THEN** after the press in entry 1 its box has no `aria-invalid`, no `aria-describedby`, no danger border and no message, while entries 2 and 3 stay marked; the change in entry 2 (also by "Start again") clears entry 2 only; no request is sent by the presses
- **AND** the second send finds the entries still incomplete, sends nothing, marks them again, also when the codes are the same as before, and focuses the box of the first of them, with no banner "The answer could not be sent. Try again."
- **AND** the same holds for a message from a 400 (R5-S6): it goes when its entry's line changes
- **AND** once every entry holds all of its units the next "Send" sends the value (R5-S2)

#### Scenario: web-item-reorder/R5-S5 While busy or held the units are disabled and focus comes back
- **GIVEN** a reorder item with every unit placed in one entry and, in a further run, a partly emptied bank shown by a component test of the `View` given `onAnswer` and `disabled`; the `PUT` held, in a second run the re-read held, and in a third run the stored answers failing to load (web-student-content R4-S14)
- **WHEN** the student presses "Send", and a second submit is dispatched in code while the first is in flight
- **THEN** every unit button of every line and bank and every "Start again" is natively disabled with `--opacity-disabled` and `cursor: not-allowed` and no change of border under a hover (a browser test with computed styles), "Send" reads "Sending…" (Russian «Отправка…») with its width kept, and one `PUT` only is sent
- **AND** after the re-read the units are enabled again in the same lines, and focus is on "Send", never on `<body>`; the third run shows every unit and "Send" natively disabled and a press sends nothing

#### Scenario: web-item-reorder/R5-S6 A 400 at an entry is shown at that entry, a 400 at the answer is the changed item
- **GIVEN** a reorder item with two entries, every unit placed (both banks empty), and a `PUT` answering 400 `VALIDATION_FAILED` with `errors` `[{"field": "answer[0]", "code": "INVALID_FORMAT"}, {"field": "answer[1]", "code": "INVALID_TYPE"}]`, in a second run `[{"field": "answer[1]", "code": "TOO_SHORT"}]`, in a third run `answer[1]` `TOO_LONG`, in a fourth `answer[1]` `NO_SUCH_CODE`, in a fifth `[{"field": "answer", "code": "TOO_SHORT"}, {"field": "answer[0]", "code": "INVALID_FORMAT"}]` (a component test; with the real backend the teacher rewords a unit after the page loaded, which gives INVALID_FORMAT at that `answer[i]`), UI language `en` and `ru`
- **WHEN** the student sends
- **THEN** in the first run both answer boxes are marked as R5-S3 says, each with "This order is not valid. Reload the lesson and place the parts in order again." (Russian «Этот порядок недопустим. Загрузите урок заново и снова расставьте части по порядку.»), focus is on the first box, and the lines stay
- **AND** the second and third runs show the text of `fieldErrors.TOO_SHORT` and `fieldErrors.TOO_LONG` alone under entry 2, and the fourth shows the not-valid text of the first run, never the raw key
- **AND** the fifth run shows the frame's danger banner "This item changed. Reload the lesson and answer again." with "Reload" and no entry marked (web-student-content R4-S16), and focus stays on "Send"
- **AND** the marks and messages are cleared when the next send starts, and an `answer[i]` at or past the entry count marks nothing (web-student-content R4-S17)

#### Scenario: web-item-reorder/R5-S7 Equal units keep their slots in the controlled View, and a change of units refits the value
- **GIVEN** the `View` with `onAnswer` over a parent that stores what it gives (a component test), one entry `["go", "went", "go"]`, UI language `en`; and in a further run a stored `answer` `[["went", "go"]]` from outside
- **WHEN** the steps of R3-S7 are made (the third "go", then the first "go", then both taken back), and in the last step of a further run the content changes so that the entry's units are `["goes", "went", "go"]` while "go", "go" are placed
- **THEN** the line, the bank and the focus after every press are those of R3-S7: the echo of the View's own report never moves a unit to another slot
- **AND** the stored `[["went", "go"]]` shows the line "went", "go" and one "go" in the bank, each text taking the lowest free place that holds it in the received order
- **AND** after the change of units the line keeps the one "go" that is still a unit, `onAnswer` is called once with `[["go"]]`, and the status keeps its text

#### Scenario: web-item-reorder/R5-S8 A missing item, a locked answer, a too large body and any other failure are the frame's banners
- **GIVEN** a reorder item with every unit placed and a `PUT` answering 404 (the re-read of the lesson answering 404 in the first run and 200 in the second), 409 `HOMEWORK_LOCKED`, 413 `FILE_TOO_LARGE`, 500 and a network failure; and in a further run a corrupt content with no usable entry (`{"mode": "words", "entries": []}`)
- **WHEN** the student sends
- **THEN** each outcome is the one web-student-content R4-S12 and R4-S13 give, the lines stay, no entry is marked, and the banner clears when the next send starts
- **AND** the corrupt content shows the muted empty line of R3-S16 and "Send", `check` returns nothing and never throws, and "Send" sends `{"answer": []}`, after which the frame's flow applies to whatever the response is

#### Scenario: web-item-reorder/R5-S9 The messages and Send fit a phone in English and Russian
- **GIVEN** a reorder item of 25 entries, among them a unit of 100 letters with no space, nothing placed, at 360 CSS px and in a second run at 320 CSS px, UI language `en` and in further runs `ru` (a browser test against the real backend)
- **WHEN** the student presses "Send"
- **THEN** the 25 messages stand in their exercises and wrap, none is clipped, and the page has no horizontal scroll
- **AND** focus is on the first answer box, its ring whole and not hidden by the tab bar (WCAG 2.4.11), and "Send" is full width and not hidden when focused

#### Scenario: web-item-reorder/R5-S10 With a parent that stores the value, focus, status and "Start again" hold per case
- **GIVEN** the `View` of the content of R5-S1 with `onAnswer` over a parent that stores what it gives (a component test), exercise 2 holding "She", each case on a fresh copy, UI language `en`
- **WHEN** in exercise 1 the presses of R3-S3, R3-S4, R3-S5, R3-S6 and R3-S8 (the last also with the bank empty) are made, each from the line that scenario names
- **THEN** after every press the line, the bank and the focus are those the named scenario gives, and focus is never on `<body>`
- **AND** the status reads the text of R3-S9 for the action with the prefix "Exercise 1: ", with "All words are placed." after the last bank unit
- **AND** each press calls `onAnswer` once with a value whose second list is still `["She"]`; "Start again" of exercise 1 gives `[[], ["She"]]`, reporting only its own entry as `[]`, and the line of exercise 2 stays

### Requirement: R6 The result and the stored answer of a reorder item

After a send and after a reload a reorder item SHALL show its stored order in the lines and its result under "Send": the item result once, then `AnswerResult`, one row per entry with its mark, "Exercise n", "Your answer: <units>" and, for a wrong entry, "Right answer: <units>". It renders nothing when `marks`, `acceptedAnswers` or `answer` do not line up with the entry count. A changed item shows no rows.

#### Scenario: web-item-reorder/R6-S1 A correct result has a labelled row for every entry
- **GIVEN** a reorder item of one entry in the mode `words`, answered `[["I", "like", "green", "apples"]]` with the result `correct`, `marks` `["correct"]` and `acceptedAnswers` `[["I", "like", "green", "apples"]]`, content language `en`, UI language `en`, in a second run `ru`, and in a further run two entries (a component test of the `AnswerResult`, and the page over stubbed requests)
- **WHEN** the result is shown
- **THEN** under the item result "Correct" (Russian «Верно») an ordered list named "Result per exercise" (Russian «Результат по упражнениям») has one row per entry: the `right` icon (`aria-hidden`), the visually hidden word "Correct", the label "Exercise 1" («Упражнение 1»), shown also when the item has one entry, and "Your answer: I like green apples" (Russian «Ваш ответ: I like green apples»), the units in a span with the content language as `lang`
- **AND** a correct row has no "Right answer" line, and no row is a tab stop
- **AND** with two entries the rows read "Exercise 1" and "Exercise 2" in entry order

#### Scenario: web-item-reorder/R6-S2 A wrong entry shows the right order, joined as the View shows it
- **GIVEN** a reorder item in the mode `words` answered `[["I", "green", "like", "apples"], ["She", "reads", "books"]]` with `marks` `["wrong", "correct"]` and `acceptedAnswers` `[["I", "like", "green", "apples"], ["She", "reads", "books"]]`; in a second run the mode `letters` answered `[["a", "ch", "t"]]`, wrong, with `[["ch", "a", "t"]]`; in a third run the units `<b>x</b>`, `**a**`, `$$a$$`, `[l](u)`; and in a fourth run a stored `answer` `[null, ["She", "reads", "books"]]` with `marks` `["wrong", "correct"]` (another API client)
- **WHEN** the result is shown, in `en` and in `ru`
- **THEN** under "Not correct" («Неверно») the first row has the `wrong` icon, the hidden word, "Exercise 1", "Your answer: I green like apples" and the muted "Right answer: I like green apples" (Russian «Правильный ответ: I like green apples»), and the second has the `right` icon and no right answer
- **AND** letters are joined with no space, also for a unit longer than one character, as the line of R3-S10 reads: "Your answer: acht", "Right answer: chat"
- **AND** the third run shows the characters literally, with no `b`, `strong`, `a` or formula element
- **AND** in the fourth run the first row has its label and the right answer and no "Your answer" line

#### Scenario: web-item-reorder/R6-S3 Sentences stand one per line in the rows
- **GIVEN** a reorder item in the mode `sentences` answered in a wrong order, content language `en`, UI language `en`, in a second run `ru` (a component test, and a browser test at 1280 and 360 CSS px)
- **WHEN** the result is shown
- **THEN** under "Your answer:" each sentence of the sent order stands on a line of its own, and under "Right answer:" each sentence of the right order, with no number and no bullet, in spans with the content `lang`, and a space stands between the spans, so the text of the row never runs two sentences together
- **AND** a long sentence wraps inside the row and is never clipped, and the next sentence starts on a new line
- **AND** the sent value holds phrasing content only, so the row's paragraph markup is valid (no list and no `div` inside a `p`), and the rows of the other types are unchanged

#### Scenario: web-item-reorder/R6-S4 After a result the lines stay editable, and a new send replaces the rows
- **GIVEN** the item of R6-S2 (first run) shown with its result
- **WHEN** the student presses "Start again" in exercise 1, places the units in another order without sending, and then presses "Send"
- **THEN** after the presses the rows, the marks and the item result do not change, the unit buttons carry no result mark, icon or colour, and "Send" is enabled with the same label
- **AND** the second `PUT` carries the new order, the old result block stays with `aria-busy="true"` while it is held, and after the re-read the item result and the rows are replaced together and the result word is announced

#### Scenario: web-item-reorder/R6-S5 Rows that do not line up are not drawn
- **GIVEN** the `AnswerResult` of `reorder` over content with two entries (a unit test, one case per row): `marks` null; of one element; not an array; `["correct", 5]`; `acceptedAnswers` of three lists; `[["a"], "b"]`; `answer` of one element; `answer` null; all of them null; and in further cases `answer` `[null, "x"]` with good marks and lists
- **WHEN** it is rendered
- **THEN** it renders nothing and never throws in every case where `marks`, `acceptedAnswers` or `answer` do not line up with the two entries, so the item result line stands alone
- **AND** with `answer` `[null, "x"]` both rows are drawn with their labels and no "Your answer" line

#### Scenario: web-item-reorder/R6-S6 A reload restores the lines, the banks and the result
- **GIVEN** a lesson with a reorder item of the content of R5-S1 whose `GET .../answers` entry holds `answer` `[["I", "like", "green", "apples"], ["She", "reads", "books"]]` and a result with its marks, a second reorder item with no entry, and `[]` in a second run (a component test, and Playwright against the real backend after a send and a reload)
- **WHEN** the page is shown
- **THEN** each line of the first item holds the stored order, its bank is empty, "Start again" is enabled, the result block with the rows is shown, no message is shown, and the status regions say nothing
- **AND** the second item, and every item in the second run, has empty lines, full banks in the received order and no result
- **AND** with the stored answers failing to load the units and "Send" are held (web-student-content R4-S14)

#### Scenario: web-item-reorder/R6-S7 A changed item shows the note, keeps the units that still exist and shows no rows
- **GIVEN** a reorder item answered `[["I", "like", "green", "apples"], ["She", "reads", "books"]]` with `itemChanged` true, after the teacher reworded "apples" to "pears" (a component test; Playwright with the real backend, the teacher editing through the API), in a second run the teacher removed the second entry, in a third run added a third one
- **WHEN** the page is shown, and in the first run the student then presses "Send"
- **THEN** the neutral note "The teacher changed this item after your answer." (Russian «Учитель изменил этот элемент после вашего ответа.») with `role="status"` stands above the item result line, and there are no rows (web-student-content R5-S5)
- **AND** the line of exercise 1 holds "I", "like", "green" in the stored order and its bank "pears", with no message; exercise 2 holds its stored order; the second run shows one exercise with its stored order, the third shows the new exercise with an empty line
- **AND** the Send of the first run sends no request: exercise 1 is incomplete, its box is marked and focused (R5-S3)

#### Scenario: web-item-reorder/R6-S8 The teacher's results page shows the same rows
- **GIVEN** a teacher's results page (web-course-students R6) with a reorder item in its snapshot, content language `en`, in a second run unreadable (`lang` `''`), one answer with a `null` entry and `itemChanged` true, UI language `en` (a component test)
- **WHEN** the page is shown
- **THEN** the item shows its `h2`, its result line and, through `AnswerResultItem` with no page change, one row per entry with "Exercise n", "Your answer" (none for the `null` entry) and, for a wrong one, "Right answer", the content being the client's projection of the snapshot
- **AND** with `lang` `''` no span of the rows carries a `lang` attribute, else the units carry `en`, and no hint and no list of units to choose from stand in the rows

#### Scenario: web-item-reorder/R6-S9 The rows fit a phone screen in English and Russian
- **GIVEN** a reorder item in the mode `words` of several entries all wrong, among them a unit of 100 letters with no space, in `en` and in `ru` (a browser test against the real backend)
- **WHEN** the result is shown at 360 and 320 CSS px
- **THEN** the labels and the lines "Your answer: ..." and "Right answer: ..." wrap anywhere, none is clipped, and the page has no horizontal scroll

## MODIFIED Requirements

### Requirement: R1 The Ordering type, its draft and its row

The client SHALL register the item type `reorder` ("Ordering", short name "Order") as the ninth registry entry, after Matching in the picker group "Order and match". A new item opens as a draft (`initialPayload` is `null`, `draftPayload` is `{mode: "words", entries: [{units: []}]}`) and the first Save creates it. `project` gives the student's shape with each entry's units shuffled, `outlineText` the first entry's units joined.

#### Scenario: web-item-reorder/R1-S1 The reorder entry
- **GIVEN** the application's registry, the UI language `en` and in a second run `ru` (unit tests of the entry)
- **WHEN** the entry of the code `reorder` is read and its functions are called with the content language `"en"` and again with `"ru"`
- **THEN** it is the ninth entry of the registry (index 8), after Theory, gap fill, the list choice, Matching, Multiple choice, Number answer, Written answer (web-item-free-text R1, the seventh entry, which stays so) and True or false (web-item-true-false R1, the eighth), and the picker lists it in the group "Order and match" after Matching, because the picker takes its order from the catalogue; its names are the keys `items.types.reorder.short`, `.full` and `.description` of the catalogue ("Order", "Ordering", "The student puts words, sentences or letters in order."; «Порядок», «Расстановка по порядку», «Ученик расставляет слова, предложения или буквы по порядку.»), and its icon is `tReorder`
- **AND** `initialPayload("en")` and `initialPayload("ru")` return `null`, and `draftPayload("en")` and `draftPayload("ru")` return `{"mode": "words", "entries": [{"units": []}]}`, a new object on each call (and a new `entries` array and `units` array), whatever the content language is
- **AND** the entry has an `AnswerResult` and a `check`, and no `answerBody` (the default body `{answer: value}` carries the placed texts): the student's answer and result are R5 and R6 of this capability

#### Scenario: web-item-reorder/R1-S2 `project` gives the student's shape, shuffles each entry and never shows the correct order
- **GIVEN** the `reorder` entry (a unit test) and the payload `{"mode": "words", "entries": [{"units": ["I", "like", "green", "apples"], "hint": "Say what Anna likes"}, {"units": ["She", "reads", "books"]}]}`, the same units of the first entry in two other stored orders, an entry `["a", "b"]`, an entry `["go", "go", "went"]`, a `"hint": "  "` and a `"hint": 5`, a one-unit entry, an entry with `"units": []`, a `null` entry, an entry whose `units` is `"x"`, an entry whose units hold `null`, `5` and a blank string, the modes `"letters"`, `"sentences"` and `"paragraphs"`, and the payloads `null`, `{"entries": "x"}` and `{}`
- **WHEN** `project` is called with each, twice with the first
- **THEN** the first result is an object with the keys `mode` and `entries` only, `mode` `"words"`, and two entries, each with the key `units` and, only for an entry whose stored `hint` is a non-blank string, the key `hint` with that text; no key beyond these appears anywhere in its JSON
- **AND** both calls with the first payload return equal results; the units of each result entry are the stored units of that entry as a multiset (each stored unit as often as stored), and for an entry with at least 2 distinct units the result order is never equal to the stored order, whatever the stored order is (the first entry, its two other stored orders, `["a", "b"]` and `["go", "go", "went"]`): a shuffle that happens to equal the stored order is rotated by one place
- **AND** the preview's order may differ from the student's backend order (item-reorder R3): the client does not copy the backend's generator, and the accepted result is only that the same units give the same shuffle in every call
- **AND** an entry with fewer than 2 units, a `null` entry, an entry with no usable `units` array and a unit that is not a non-blank string are left out (the units that are blank or not strings are dropped from their entry), a `hint` that is blank or not a string is omitted, `mode` is kept when it is `words`, `sentences` or `letters` and reads `"words"` otherwise, and `null`, `{"entries": "x"}` and `{}` give `{"mode": "words", "entries": []}` without throwing

#### Scenario: web-item-reorder/R1-S3 `outlineText` gives the first entry's units joined and never throws
- **GIVEN** the `reorder` entry (a unit test) and the payloads: mode `words` with the first entry `["I", "like", "green", "apples"]` and a second entry; mode `sentences` with `["First, wash the rice.", "Then boil it."]`; mode `letters` with `["c", "a", "t"]`, with `["ch", "a", "t"]`, with the composed `["é", "a"]` and with the decomposed `["e\u0301", "a"]`; mode `words` whose first entry has `"units": []` and a second with units; `{"entries": [null, {"units": ["a", "b"]}]}`; `{"mode": "words", "entries": [{"units": [5, "a", "b"]}]}`; `null`; `{"entries": "x"}`
- **WHEN** `outlineText` is called with each
- **THEN** the results are "I like green apples" (the units joined by single spaces), "First, wash the rice. Then boil it." (sentences joined by a space), "cat" (letters, every unit one user-perceived character: joined without spaces), "ch a t" (a unit longer than one character: joined by spaces), "éa" and "e\u0301a" (a composed and a decomposed "é" each count as one character), "" (the first entry has no unit, so nothing, with no look at the later ones), "a b" (a `null` entry is skipped), "a b" (a non-string unit is skipped), "" and ""
- **AND** the result is never clamped or ended with an ellipsis, and the function never throws, since the rows call it for every item, a corrupt one too

#### Scenario: web-item-reorder/R1-S4 The row shows the icon, the short name and the units, wrapped
- **GIVEN** a part with a theory item "Hello, my name is Anna." and a reorder item in the mode `sentences` whose first entry is `["First, the water boils at one hundred degrees Celsius at sea level.", "Then the steam rises from the pot and fills the whole kitchen with warmth."]`, at 80rem and wider and at 360 CSS px, UI language `en`, and in a second run `ru` with the units «Сначала вода закипает при ста градусах Цельсия на уровне моря.» and «Потом пар поднимается над кастрюлей и наполняет всю кухню теплом.» (a browser test against the real backend); and, in a stubbed component run (a stubbed `GET`: states the backend refuses to store), a third reorder item whose first entry has no unit, a fourth whose payload is corrupt (`{"entries": 5}`), and an item in the mode `words` whose first entry is `["<b>x</b>", "**a**", "$$a$$", "[l](u)"]`
- **WHEN** the teacher opens the lesson page and chooses the reorder row
- **THEN** the row has the muted icon `tReorder` and the short name "Order" (Russian «Порядок») in the type column, which fits `--type-label-width` without breaking the word (web-content-items R13-S1), and the whole text of the row (the two sentences joined by one space) wrapped on as many lines as it needs, never clamped; in the stubbed run the rows of the empty and of the corrupt item show the short name alone
- **AND** in the stubbed run the row of the literal item shows `<b>x</b> **a** $$a$$ [l](u)` as characters, with no `b`, `strong`, `a` or formula element made from them: the outline row, the chips (R2-S9), the View's buttons and its hint (R3-S1) are the places where a unit's or a hint's text is shown, and all show it literally
- **AND** the accessible name of the row is "Order, " followed by the whole text of the row, the selected row is marked as the other rows are, the editor heading of the item is "Ordering" («Расстановка по порядку»), and the page has no horizontal scroll at 360 CSS px

#### Scenario: web-item-reorder/R1-S5 A pick of "Ordering" opens the draft and the first Save creates the item, against the real backend
- **GIVEN** the real backend, a teacher with a course whose target language is `en`, a lesson with a part holding no item, and the picker open, at 1280 CSS px (`desktop-chromium`) and in a second and a third run at 360 CSS px (`phone-chrome` and `phone-safari`)
- **WHEN** the teacher activates the entry "Ordering", types "I like green apples" into the text area of the entry, and presses "Save" once
- **THEN** after the pick no request of any kind has been sent, the editor shows the mode "Words" checked, one entry with its text empty, no chip and the count "0 of 25 units", the counters "Entries: 1 of 25" and "Units in all entries: 0 of 200", "Up", "Down" and "Remove entry" natively `disabled`, and the muted preview line "Appears here after you save the item." stands in place of the box (web-content-items R15-S1, R15-S2)
- **AND** at 1280 CSS px the part holds one row "Order, Not saved yet" with `?item=new`; at 360 CSS px no draft row is shown, since the outline is not shown (R15-S3), and `?item=new` is in the address
- **AND** after the typing the chips read "I", "like", "green", "apples" and the count "4 of 25 units"; after "Save" exactly one `POST` is sent with the body `{"type": "reorder", "payload": {"mode": "words", "entries": [{"units": ["I", "like", "green", "apples"]}]}}`, with no `title` key and no `hint` key (R16-S1)
- **AND** the answer 201 gives the new id in the address, the note "Saved", the preview box with the View, and focus on the editor heading (R16-S2); at 1280 CSS px the part holds exactly one row "Order, I like green apples" with the new id, and at 360 CSS px the editor view stays (R16-S3)

#### Scenario: web-item-reorder/R1-S6 Discarding an edited reorder draft sends nothing, against the real backend
- **GIVEN** the draft of R1-S5 open and edited with text in the entry, at 1280 CSS px and in two runs at 360 CSS px
- **WHEN** the teacher presses "Discard", and then "Discard changes"
- **THEN** "Discard changes?" is asked first (web-content-items R17-S2), and after "Discard changes" focus is on the part's "Add item" and the part holds no item: at 1280 CSS px the draft row is gone, at 360 CSS px the outline is shown (R17-S7) with no draft row
- **AND** no `POST` and no other request of the item was sent during the run

### Requirement: R3 The interactive view: select a unit, then place it

The `View` SHALL show each entry's units as native buttons in the order it receives them, an answer line above them and "Start again". A press on a unit appends it to the line, a press on a line unit takes it back, over its own state or, with `onAnswer`, the frame's `answer` (R5). Focus goes to a named control after each action, without scrolling after a pointer press, and one polite status says it. Letters mode shows large tiles, joined without spaces in the line.

#### Scenario: web-item-reorder/R3-S1 The view shows per entry an answer line, the hint, the units to choose from and "Start again"
- **GIVEN** a reorder content `{"mode": "words", "entries": [{"units": ["apples", "I", "green", "like"], "hint": "Say what Anna likes"}, {"units": ["books", "She", "reads"]}]}` (the units in the order the student receives them; a component test of the `View`), UI language `en`, content language `en`; in a second run the UI language `ru` with the units «яблоки», «Я», «зелёные», «люблю» and the hint «Скажи, что любит Анна»; in a third run one entry only; in a fourth run the units `<b>x</b>`, `**a**`, `$$a$$` and `[l](u)` with the hint `<b>h</b> **x**`; and in a fifth run the units `["go", "went", "go"]`
- **WHEN** the `View` is shown with no `answer`, `onAnswer`, `disabled` or `errors` prop
- **THEN** at the top stands one muted `--text-small` line, not live, "Select the words in the correct order. Select a word in your answer to take it back." (Russian «Выбирайте слова в правильном порядке. Чтобы вернуть слово, выберите его в своём ответе.»; the nouns follow the mode, R3-S10), and under it two groups (`role="group"`) named "Exercise 1" and "Exercise 2" («Упражнение 1», «Упражнение 2»), each a caption `--text-small`, weight 600, muted, `--space-section` apart; in the third run no group and no caption stand (the caption exists only with two or more entries)
- **AND** in each group, in this DOM order, which is the visual order: the answer line, an ordered list named "Your answer" («Ваш ответ») in a box (`--color-surface` fill, a `--border-width` `--color-divider` edge, `--radius`, `--space-group` padding, a minimum height that fits one unit of one line: the height of a one-line unit button (in the mode `letters` a tile) plus twice `--space-group` and twice `--border-width`, from existing tokens; the edge bounds the empty state and the minimum height; three nested bordered surfaces, the sunken preview box, this box and the unit buttons, occur only in the teacher's preview, and two on the student page) holding no item and the muted text "Your answer appears here." («Здесь появится ваш ответ.»); then the hint when the entry has one, as text under the line in `--text-base`, `--color-text-muted`, carrying the content language as `lang`, wrapping; then an unordered list named "Words to choose from" («Слова на выбор») with one item per unit, each holding a native `<button type="button">` named by the unit's text and nothing else (no suffix, no `aria-pressed`, no key handler), in the received order: "apples", "I", "green", "like"; then the quiet button "Start again" («Начать заново»), natively `disabled` while the line is empty and never absent
- **AND** the unit text is shown through the shared plain text component (wrapping anywhere), so in the fourth run the buttons' text nodes hold the characters `<b>x</b>`, `**a**`, `$$a$$` and `[l](u)` and the hint shows `<b>h</b> **x**` as characters, and the markup has no `b`, `strong`, `a` or formula element made from them; the hint carries the content language as `lang`: the outline row (R1-S4), the chips (R2-S9) and the View show a unit's or a hint's text literally
- **AND** in the fifth run two separate buttons are named "go", told apart by their place in the list ("1 of 3" and "3 of 3" to a screen reader); the DOM holds no `data-*` attribute, no `correct` flag and no index that tells the correct order, and no live region besides the status of R3-S9

#### Scenario: web-item-reorder/R3-S2 A press on a unit appends it to the line, and the line follows the order of the presses
- **GIVEN** the `View` of R3-S1 (the first entry), UI language `en`
- **WHEN** the teacher presses "green", then "I"
- **THEN** after the first press "green" is no longer in the list "Words to choose from" ("apples", "I", "like" remain, in that order) and stands as the only item of "Your answer", as a native button of the same look as a unit of the bank, the text "Your answer appears here." is gone, and "Start again" is enabled
- **AND** after the second press the line reads "green", "I" (the order of the presses, not the received order) and the bank "apples", "like"
- **AND** no request is sent, nothing but the status of R3-S9 is announced, the hint and the other entry are unchanged, and the page does not scroll by the View's own doing

#### Scenario: web-item-reorder/R3-S3 After a pick focus goes to the unit that took its place, per case
- **GIVEN** the `View` of R3-S1 (the first entry, the bank "apples", "I", "green", "like"), each case on a fresh copy, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher presses "I" (a middle unit of the bank); in another case "apples" (the first unit); in another case "like" (the last unit of the list, with others remaining)
- **THEN** after "I" focus is on "green" (the unit that took its slot, the next in the bank)
- **AND** after "apples" focus is on "I" (the next)
- **AND** after "like" focus is on "green" (there is no next, so the previous in the bank), and in no case is focus on `<body>` or on the pressed unit that has left the bank

#### Scenario: web-item-reorder/R3-S4 After the last unit of the bank is placed focus goes to the last unit of the line, not to "Start again"
- **GIVEN** the `View` of R3-S1 (the first entry) with "apples", "I" and "green" placed, so that only "like" is in the bank, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher presses "like"
- **THEN** the bank is empty, the line reads "apples", "I", "green", "like", "Start again" is enabled and focus is on "like" in the line (the last unit of the answer line), never on `<body>`
- **AND** the status ends with "All words are placed." (R3-S9), and a further press on the focused unit takes "like" back (R3-S5): the focus rule keeps one more Enter or Space from reaching "Start again" and clearing the line (design.md records the other option and why it was not chosen)

#### Scenario: web-item-reorder/R3-S5 A press on a unit of the line takes it back, and focus goes to the unit that took its place, per case
- **GIVEN** the `View` of R3-S1 (the first entry) with all four units placed in the order "I", "green", "like", "apples", each case on a fresh copy, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher presses "green" in the line (a middle unit); in another case "I" (the first); in another case "apples" (the last)
- **THEN** after "green" the line reads "I", "like", "apples", the bank holds "green" alone, the status reads "Taken back. 3 of 4 placed." and focus is on "like" in the line (the unit that took its place)
- **AND** after "I" the line reads "green", "like", "apples" and focus is on "green" in the line (the next)
- **AND** after "apples" the line reads "I", "green", "like" and focus is on "like" in the line (there is no next, so the previous), and in no case is focus on `<body>`

#### Scenario: web-item-reorder/R3-S6 Taking back the only unit of the line puts focus on the unit that returned to the bank
- **GIVEN** the `View` of R3-S1 (the first entry) with "green" placed alone, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher presses "green" in the line
- **THEN** the line is empty again and shows "Your answer appears here.", the bank reads "apples", "I", "green", "like" ("green" returns to its own place, its slot in the received order), "Start again" is `disabled` again, the status reads "Taken back. 0 of 4 placed." and focus is on "green" in the bank (the unit that has just returned), never on `<body>` and never on the disabled "Start again"

#### Scenario: web-item-reorder/R3-S7 A taken-back unit returns to its own slot, and equal units are told apart by slot
- **GIVEN** the `View` of R3-S1 in its fifth run (`["go", "went", "go"]`), UI language `en` (a component test)
- **WHEN** the teacher presses the third button "go" (slot 3), then the first button "go" (slot 1), then takes back the first unit of the line (slot 3), then takes back the remaining unit of the line (slot 1)
- **THEN** after the two picks the line reads "go", "go" and the bank "went"; after the first take-back the bank reads "went", "go" (the slot 3 unit stands after "went", not before) and focus is on the remaining unit of the line, "go" of slot 1 (the next line unit, as R3-S5 says; the unit that returned is not the target while the line holds another unit); after the second take-back, of the only unit of the line (R3-S6), the bank reads "go", "went", "go" and focus is on the first button of the bank, the unit of slot 1 that has just returned
- **AND** the state is kept by the slot's position in the received list, never by the text, so two equal texts never exchange places by themselves and no pick is lost or doubled

#### Scenario: web-item-reorder/R3-S8 "Start again" clears the line, and focus goes to the first unit of the bank
- **GIVEN** the `View` of R3-S1 (the first entry) with "green" and "I" placed, and in a further run with all four units placed (the bank empty), UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher presses "Start again"
- **THEN** the line is empty and shows "Your answer appears here.", the bank reads "apples", "I", "green", "like" (every unit back in the received order), the status reads "Started again. 0 of 4 placed." and focus is on "apples" in the bank (moved before the button is disabled), never on `<body>` and never on the disabled "Start again"
- **AND** "Start again" is `disabled` after the press, so the empty line cannot be cleared twice, the hint and the other entries are unchanged, and the same holds in the further run with the empty bank

#### Scenario: web-item-reorder/R3-S9 One polite status says each action once, with the exercise number when there are several
- **GIVEN** the `View` of R3-S1 (two entries) and in a second run one entry, UI language `en`, and in a third run `ru` (a component test)
- **WHEN** the teacher places "green" in exercise 1, takes it back, places all four units of exercise 1, then presses "Start again" of exercise 1, and then places "books" in exercise 2
- **THEN** the View holds exactly one visually hidden status (`role="status"`, polite, always rendered, empty at mount), written once per action with texts that never contain a unit's text: "Exercise 1: Placed at position 1 of 4.", "Exercise 1: Taken back. 0 of 4 placed.", after the fourth unit "Exercise 1: Placed at position 4 of 4. All words are placed.", "Exercise 1: Started again. 0 of 4 placed." and "Exercise 2: Placed at position 1 of 3."; with one entry the same texts have no "Exercise n: " prefix (Russian «Выбрано: позиция 1 из 4.», «Возвращено. Выбрано 0 из 4.», «Все слова выбраны.», «Начато заново. Выбрано 0 из 4.», «Упражнение 1: Выбрано: позиция 1 из 4.»); the numbers go through `Intl.NumberFormat`
- **AND** the writer is the one the editors use: a text equal to the current text is written with one no-break space (U+00A0) after it so a screen reader says it again, proven by a unit test of the writer, and by a real case of the View in R3-S14 (a plain sequence of presses does not repeat a text, since a place, a take back and a start again alternate and their numbers differ, but a change of the entry's units drops its picks and keeps the status text, so the same place can follow)
- **AND** the status is not read at mount, and the visible instruction line is not live

#### Scenario: web-item-reorder/R3-S10 Letters mode shows large tiles and the line joined without spaces
- **GIVEN** the `View` over `{"mode": "letters", "entries": [{"units": ["t", "c", "a"]}]}`, and in a second run over `{"mode": "letters", "entries": [{"units": ["a", "ch", "t"]}]}`, and a words-mode content for comparison, UI language `en`, and in a second language run `ru` with the letters «т», «к», «о» (a browser test with computed styles at 1280 CSS px, and a component test)
- **WHEN** the teacher presses "c", then "a", then "t" in the first run, and "ch", "a", "t" in the second
- **THEN** each unit is a tile: `--text-large`, weight 600, centred, with a width and a height of at least `--control-height` (also for a unit of one narrow letter), and the line reads "cat" in the first run and "chat" in the second (the text of the line, read as one string, has no space between the units: letters mode joins them without spaces)
- **AND** the tiles stand `--space-adjacent` apart in the line (a word) and `--space-inline` apart in the bank, and in the words-mode comparison the units in the line stand `--space-inline` apart and the line text is read with a space between the units; the tiles never touch each other in either list
- **AND** the buttons keep the names of their letters, the focus rules of R3-S3 to R3-S8 hold unchanged, and no scenario here asserts how many tiles stand on a line
- **AND** the nouns follow the mode: in the letters runs the instruction line reads "Select the letters in the correct order. Select a letter in your answer to take it back." (Russian «Выбирайте буквы в правильном порядке. Чтобы вернуть букву, выберите её в своём ответе.»), the bank is named "Letters to choose from" («Буквы на выбор») and the status ends "All letters are placed." («Все буквы выбраны.»); in a `sentences` content they read "Select the sentences in the correct order. Select a sentence in your answer to take it back." (Russian «Выбирайте предложения в правильном порядке. Чтобы вернуть предложение, выберите его в своём ответе.»), "Sentences to choose from" («Предложения на выбор») and "All sentences are placed." («Все предложения выбраны.»); the word "units" is not shown to a student

#### Scenario: web-item-reorder/R3-S11 The units wrap by a rule read from the DOM, touch targets stay large, and nothing overflows
- **GIVEN** a reorder content with twelve short words, a word of 100 letters with no space and a sentence of 500 characters (modes `words` and `sentences`), and a content in the mode `letters` with eleven letters, in the preview box at 360 CSS px (box 312), and on `desktop-chromium` at 1280 (tree shown, box 527), 1440 (tree shown, 616), 1440 (tree hidden, 427.5), 1600 (tree shown, 395.5) and 1920 (tree shown, 555.5) CSS px, on the lesson preview page at 1280 CSS px, and on the student page at 360 and 1280 CSS px (item column 336 and 640), in `en` and in `ru` (a browser test)
- **WHEN** the `View` is shown, with the whole bank, and again with a part of the units placed
- **THEN** in every run the bank and the answer line are wrapping rows of content-sized buttons: buttons on one line are `--space-inline` apart (`--space-adjacent` in the letters line), buttons on different lines are at least that far apart vertically, no button overlaps or touches another, and every button's right edge is inside the content box of its list
- **AND** every unit button is at least `--control-height` high (40 CSS px with a fine pointer, 44 with a touch pointer, also for a wrapped text of several lines) and "Start again" is too; a unit of 100 letters or of 500 characters wraps inside its own button (the text wraps anywhere, is never clamped and never wider than its button), the hint wraps, and no list and no page has a horizontal scroll (at 360 CSS px too, web-client R7)
- **AND** the line box keeps its minimum height when it is empty and when it holds units (the controls under it do not jump on the first pick), the hint stands under the line, the bank `--space-group` under that and "Start again" `--space-group` under the bank, with exercises `--space-section` apart
- **AND** the rule is the same at every width: no container query, no width threshold and no multi-column layout exist, so a phone of 430 CSS px or less never gets one; no scenario asserts the number of lines or of buttons per line, and none asserts how the preview box (312 at 360) wraps against the student column (336), which differ

#### Scenario: web-item-reorder/R3-S12 The look of a unit button: idle, hover, focused, pressed and the disabled "Start again"
- **GIVEN** the `View` of R3-S1 in the preview at 1280 CSS px with one unit placed (a browser test with computed styles)
- **WHEN** the buttons are measured, one is hovered with a pointer, one is focused with the keyboard and one is pressed
- **THEN** an idle unit button has the `--color-surface` fill, a `--border-width` `--color-control-border` border, the radius `--radius`, `--text-reading`, the text colour `--color-text`, a minimum height of `--control-height`, `--space-group` padding and `touch-action: manipulation`, the look of the matching items (web-item-matching R3) and of a unit in the line alike
- **AND** under a pointer the border of a unit button is `--color-text-muted` (only under `@media (hover: hover)`), the keyboard focus ring (2px with the offset of 2px) is complete, lies in the gap and never touches a neighbouring button, a pressed button shifts no layout, and the colour changes are not animated under `prefers-reduced-motion`
- **AND** "Start again" has the quiet button look with the word only (no icon, not the unit look), and while the line is empty it is natively `disabled` with the disabled opacity and `cursor: not-allowed`, and enabled otherwise

#### Scenario: web-item-reorder/R3-S13 The keys are the browser's: Enter and Space on a button, and one more Enter never clears the line
- **GIVEN** a browser test on Linux Chromium at 1280 CSS px on `desktop-chromium` (the key run is skipped with `test.skip` on `phone-chrome` and `phone-safari` and on any WebKit run) over the `View` of R3-S1 in the preview (the first entry), UI language `en`
- **WHEN** the teacher puts focus on the last enabled control before the preview (a footer control) and presses Tab, then presses Enter four times from "apples", then Enter a fifth time, then Space on a unit of the line, then Escape
- **THEN** the Tab order is the DOM order: the units of the line when there are any, then the units of the bank, then "Start again"; the first Tab from the last footer control reaches "apples" (the footer controls stand between the editor and the preview in the DOM)
- **AND** each Enter places the focused unit and focus moves as R3-S3 and R3-S4 say, so four Enters place "apples", "I", "green", "like" in the received order and leave focus on "like" in the line; the fifth Enter takes "like" back (focus on "green" in the line, R3-S5), and Space on a unit of the line takes that unit back as a click does
- **AND** Escape does nothing of the page's (no dialog, no request, no submit, since the preview is outside the editor form), and the page has no key handler of its own on the buttons

#### Scenario: web-item-reorder/R3-S14 The picks are local, kept by slot while an entry's units are unchanged, and the controlled props are ignored
- **GIVEN** the `View` of R3-S1 with "green" placed in exercise 1 and "books" in exercise 2, then rendered again with the hint of the first entry changed, then with the units of exercise 2 changed, then with the units of exercise 1 changed (one unit's text), then with the same units in another order, then with `answer`, `disabled` and `errors` props given and no `onAnswer` (a component test)
- **WHEN** the content changes as said, and a unit is pressed in the last run
- **THEN** after the hint change both picks stay; after the change of exercise 2 the pick of exercise 1 stays and exercise 2 is empty again; after the change of exercise 1 its line is empty again (its list of received units changed, so a slot no longer names the same unit) and the pick of exercise 2 stays if its units are unchanged
- **AND** a change of order of an entry's received units drops that entry's picks too, and re-rendering with an equal content changes nothing
- **AND** without `onAnswer` the controlled props are ignored and the `View` works on its own state: a press changes the picks, `disabled` does not disable the buttons and `errors` marks nothing; with `onAnswer` the `View` is controlled (R5)
- **AND** in a further run with "green" placed in exercise 1 (the status reads "Exercise 1: Placed at position 1 of 4.") and then the text of one unit of exercise 1 changed, the picks of exercise 1 are dropped and the status keeps its text; placing a unit again at position 1 writes the equal text "Exercise 1: Placed at position 1 of 4." with one no-break space (U+00A0) after it, so a screen reader says it again

#### Scenario: web-item-reorder/R3-S15 Several entries are independent exercises with their own lines, focus and "Start again"
- **GIVEN** the `View` of R3-S1 with its two entries, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher places all three units of exercise 2 ("books", "She", "reads") and then presses "green" of exercise 1
- **THEN** after the last unit of exercise 2 focus is on the last unit of exercise 2's line (R3-S4), never in exercise 1; the line and bank of exercise 1 are unchanged by it; "Start again" of exercise 2 is enabled and "Start again" of exercise 1 was `disabled` until the press of "green"; the lists of exercise 1 are named "Your answer" and "Words to choose from" inside the group "Exercise 1", and those of exercise 2 inside the group "Exercise 2", so a reader that lists groups hears which exercise each belongs to
- **AND** a press in exercise 1 moves focus within exercise 1 by R3-S3, the status carries "Exercise 1: " and "Exercise 2: " by R3-S9, and each entry has its own "Start again" that clears its own line only

#### Scenario: web-item-reorder/R3-S16 Content with no usable entry shows the muted line, and a corrupt shape never throws
- **GIVEN** the `View` (a component test), UI language `en`, over: `{"mode": "words", "entries": []}`; `{}`; `null`; an entry with one unit between two good entries; an entry whose `units` is `"x"`; entries holding `null`; an entry whose units hold `null`, `5` and a blank string beside two good ones; and `{"mode": "paragraphs", "entries": [{"units": ["a", "b"]}]}`
- **WHEN** it is shown
- **THEN** the first three show the muted line `items.editor.preview.empty` and no group, list or button, and the fourth to the seventh show only the entries that have at least 2 usable units (the non-string and blank units are left out of their entry), the caption "Exercise n" following the entries that are shown
- **AND** the last reads its mode as words (the units are buttons of the words look), and no case throws

#### Scenario: web-item-reorder/R3-S17 A focus move after a pointer press does not scroll the page
- **GIVEN** the `View`, local and in a second run controlled by a parent that stores the value (a component test that records the arguments of each `focus` call), and a student's lesson page on `phone-chrome` and `phone-safari` at 360 CSS px with a reorder item taller than the window, some units placed but not the first of the received order (so it is the first of the bank), scrolled so that "Start again" is in view and that first bank unit is wholly above the window (a browser test against the real backend)
- **WHEN** a unit is placed, taken back and "Start again" is pressed, once by a pointer (a click or a tap) and once by a key press
- **THEN** after a pointer press the focus call of R3-S3 to R3-S8 carries `preventScroll: true`, and after a key press it does not, so the browser may scroll the target into view
- **AND** on the phone a tap on "Start again" puts focus on that first unit of the bank, which is still wholly above the window, as it was before the tap: the focus call did not scroll it into view

### Requirement: R4 The picker, the preview and the pages

The picker SHALL list "Ordering" after "Matching" in the group "Order and match". The "How students see it" box and the lesson preview page SHALL show the `View` over its own state: nothing is sent, and the picks are lost on Discard and on another item. On the student page the `View` sits in the answer frame, with "Send" (R5, R6).

#### Scenario: web-item-reorder/R4-S1 The picker lists "Ordering" after "Matching" in the group "Order and match"
- **GIVEN** the lesson page with the application's registry, at 80rem and wider and at 360 CSS px, UI language `en`, and in a second run `ru` (a browser test and a component test over the registry)
- **WHEN** the teacher presses "Add item"
- **THEN** the group "Order and match" («Порядок и соответствие») lists "Ordering" (600, with the muted line "The student puts words, sentences or letters in order.", Russian «Расстановка по порядку» with «Ученик расставляет слова, предложения или буквы по порядку.») after "Matching" (600, with its muted line), each a native button with its type icon, `tReorder` for "Ordering", and the entries after "Ordering" are those of web-content-items R2-S2; the groups "Material", "Gaps" and "Questions" are as web-content-items R2-S2 says, "Questions" with its four entries
- **AND** at 360 CSS px the inline panel has no horizontal scroll and no clipped name or description in either language, and a pick of "Ordering" opens the draft of R1-S5 and sends nothing
- **AND** the Tab order through the picker is that of web-content-items R2-S20

#### Scenario: web-item-reorder/R4-S2 The preview follows the typed entries and keeps the picks while an entry's units are unchanged
- **GIVEN** a selected reorder item with the entries of R2-S1, in the editor at 80rem and wider (a component test, the preview delay passed), with "green" picked in exercise 1 of the preview
- **WHEN** the teacher types in the hint of entry 1, then changes the text of entry 2, then adds a word to entry 1, then checks "Letters (unscramble a word)", then presses "Down: Entry 1", and then clears the text of entry 2
- **THEN** after the preview delay the preview shows the current entries as `project` gives them (R1-S2): the hint change keeps the pick (the units are unchanged), the change of entry 2 keeps the pick of exercise 1, the added word drops the pick of exercise 1 (its list changed), the mode change shows the units in the letters look with no picks, and "Down" swaps the exercises so that the picks stay only where the entry at an index still has the same received units
- **AND** the entry cleared to under 2 units is left out of the preview, the caption "Exercise n" follows the entries shown, and the preview never shows the stored (correct) order of an entry with at least 2 distinct units (R1-S2)
- **AND** the preview holds no result, no mark and no Send; the shuffle of the preview may differ from the student's

#### Scenario: web-item-reorder/R4-S3 The preview of an empty or incomplete item and the resets
- **GIVEN** a selected reorder item whose entries have every text cleared by the teacher, in a second run one complete entry and one entry with one unit, and in a third run a draft with whatever is typed
- **WHEN** the preview is shown
- **THEN** the first run shows the muted line "The text appears here as students will see it." («Здесь появится текст так, как его увидят ученики.») in the box and no group, the second shows the one complete entry only (with no caption), and the preview of a draft shows the muted line of web-content-items R15-S2 and no box, whatever is typed
- **AND** in further runs with a pick made, the picks are cleared by a confirmed "Discard changes", by "Load saved version" (web-content-items R8-S17) and by opening another item, including another reorder item: the preview is keyed by the item id and its resets, as the preview of a gap-fill item is (web-content-items R11-S3)

#### Scenario: web-item-reorder/R4-S4 The lesson preview page shows the exercises and sends nothing
- **GIVEN** a lesson with a reorder item of two entries (the mode `sentences`), a theory item and a log of every request the page makes, the lesson preview page (web-content-items R21, R22) at 1280 CSS px and at 360 CSS px, UI language `en`
- **WHEN** the page is shown and the teacher places a unit in each exercise, takes one back and presses "Start again"
- **THEN** the item shows its title when it has one, the instruction line, and each exercise with its line, hint, units and "Start again" in the reading column, the units in the order `project` gives them, and the page mounts the `View` for this type where it showed "This item cannot be shown yet." before
- **AND** no request is sent for the presses, nothing but the hidden status of R3-S9 is announced, there is no form and no button of the item besides the unit buttons and "Start again", and the DOM holds no `data-*` attribute that tells the correct order

#### Scenario: web-item-reorder/R4-S5 Until #537 a student sees the live exercises and no Send button
- **GIVEN** the application's registry and a student's lesson page holding a reorder item (its `content` the student's shape `{"mode": "words", "entries": [{"units": [...], "hint": ...}, ...]}` as the backend gives it, the units already shuffled, and in another item the mode `letters`), a theory item and an item of an unregistered type, in a component test over a stubbed lesson in `en` and in `ru`, and a browser test at 360 CSS px (the phone projects set the viewport to 360) and at 1280 CSS px (the item column measured in this change: 336 CSS px at 360 and 640 at 1280)
- **WHEN** the page is shown and the student places and takes back units
- **THEN** each reorder item is one form that shows its units in exactly the order received (the `View` never shuffles or sorts them), the line, the hint, "Start again" and one "Send" button (web-student-content R4-S1), since its entry has an `AnswerResult`; the picks are shown in the line, and no request is sent for them
- **AND** the wrap follows the rule of R3-S11 read from the DOM in the run, with no horizontal scroll, and no scenario asserts a wrap count
- **AND** the title of this scenario is kept as on main so that its ID matches: since #537 the student sees the answer form with "Send"; the line "This item cannot be shown yet." is not shown for this type, the unregistered item keeps its muted line and the theory item is shown as usual
