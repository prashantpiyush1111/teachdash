## ADDED Requirements

### Requirement: R5 The student sends a word-box answer

On the student page the `View` of `gap-fill-word-box` SHALL be controlled by the answer frame (`answer`, `onAnswer`, `disabled`, `errors`) over `(string | null)[]`: per gap its word, `null` if empty. A pressed slot stays the used one; a word from outside takes the first unused equal slot. "Send" sends `{answer: value}` once every gap is filled; else each empty gap is marked and the first takes focus, with no request. A 400 at `answer[i]` shows at gap `i`.

#### Scenario: web-item-word-box/R5-S1 The controlled View shows the words of the answer and reports each change
- **GIVEN** the `View` of the content of R3-S1 (two gaps, the box "dog", "bird", "cat"; a component test) with `answer` `["cat", null]`, `onAnswer`, `disabled` false and `errors` `{}`, UI language `en`, in a second run `ru`
- **WHEN** it is shown, the student picks "dog" and presses the second gap, presses the first gap, presses "Start again", and then `disabled` becomes true
- **THEN** the first gap holds "cat", the box word "cat" is used and the second gap is empty, from `answer` alone: with `answer` static the placing calls `onAnswer` with `["cat", "dog"]`, emptying the first gap with `[null, null]` and "Start again" with `[null, null]` (a word or `null` per gap, never a slot index), the `View` keeps showing `answer` until the parent changes it, and a pick alone calls nothing
- **AND** with the parent passing each report back, the placements, the used words, the focus target and the status of every action are those of R3-S2 to R3-S9
- **AND** `answer` missing or `[]` shows both gaps empty, and the `View` reports one value per gap through `onAnswer` when it mounts and when the gap count or the box words change, only when `answer` does not already fit (a stored answer that fits causes no call), so a first Send never posts `{answer: undefined}`; a press made before that report is not overwritten by it, and the report writes no status and moves no focus
- **AND** without `onAnswer` it keeps its own state as R3 says, whatever the other props

#### Scenario: web-item-word-box/R5-S2 Equal words keep the slot that was pressed
- **GIVEN** the `View` of three gaps with the box `["go", "went", "go"]` under a parent that passes each report back as `answer` (a component test), UI language `en`
- **WHEN** the student picks the third word and presses gap 1, then picks the first word and presses gap 2, then presses gap 2 again, and in a second run the `View` is mounted fresh with `answer` `["go", null, null]`, and in a third run with `["go", "went", "go"]`
- **THEN** after the first placing the third word is used and the first is enabled, though the report is only `["go", null, null]`; after the second both "go" words are used; after gap 2 is emptied the first "go" returns and the third stays used: the used mark never jumps to an equal word
- **AND** focus after each press is where R3-S3 and R3-S5 say, always on an enabled control
- **AND** words that come from outside take the first unused equal slot in gap order: the second run marks the first "go" as used, and the third marks gap 1 the first word, gap 2 "went" and gap 3 the third word

#### Scenario: web-item-word-box/R5-S3 A word that the box cannot give shows an empty gap and is reported as null
- **GIVEN** the `View` of three gaps with the box `["go", "went"]` (a component test) with `onAnswer`, over these values of `answer`: `["go", "go", "swim"]`; `["Go", " went", 5]`; `["went"]`; `["go", null, "went", "go"]`; and in a further run `["go", null, "went"]` that fits, after which the content changes to the box `["go", "ran"]` with the same three gaps
- **WHEN** the `View` is shown, and in the further run re-rendered with the new content
- **THEN** the first value shows "go" in gap 1 only, gaps 2 and 3 empty, and reports `["go", null, null]` (a word there fewer times than asked goes to the earlier gap; a word not in the box shows nothing); the second reports `[null, null, null]` (the compare is exact); the third shows "went" in gap 1 and reports `["went", null, null]`; the fourth drops the extra value and reports `["go", null, "went"]`
- **AND** in the further run no report is made at first; after the content change the pick is dropped, "go" stays in gap 1, gap 3 is empty, `["go", null, null]` is reported, so a word that left the box is never sent

#### Scenario: web-item-word-box/R5-S4 Send sends one word per gap, and only "Send" sends
- **GIVEN** a lesson with a word-box item of three gaps and the box holding "go" twice, "ran" and "swim", and the student has filled gap 1 with "go", gap 2 with "ran" and gap 3 with "go" (a component test over stubbed requests, and Playwright against the real backend)
- **WHEN** the student presses "Send"
- **THEN** exactly one `PUT /api/student/courses/<courseId>/lessons/<lessonId>/items/<itemId>/answer` is sent with the body `{"answer": ["go", "ran", "go"]}` (the entry has no `answerBody`, the default is used; the order is the order of the gaps, each word exactly as the box holds it)
- **AND** the page sends nothing else for another item, the 200 is followed by one `GET .../answers`, and with the real backend the answer is stored and read back as the same array
- **AND** the box words, the gaps and "Start again" are `type="button"` with no key handler: Enter and Space on them act as a press and never send the form, and only the "Send" button does
- **AND** Tab visits the enabled box words, the gaps in text order, "Start again" when enabled, then "Send"; no message, row or live region is a tab stop

#### Scenario: web-item-word-box/R5-S5 Empty gaps stop the send, every one is marked, and a change of a gap clears its mark only
- **GIVEN** a word-box item of three gaps with gap 2 filled and gaps 1 and 3 empty, a log of every request, UI language `en`, in a second run `ru`, and in a third run all three gaps empty (a component test; the border in a browser test); the `check` of the entry in a unit test over `[null, "x", "go"]` and `["go", "go", "go"]` with the box `["go", "went", "go"]`
- **WHEN** the student presses "Send" from the keyboard, then fills gap 1, empties it again, and presses "Send", then presses "Start again"
- **THEN** the first press sends no request: gaps 1 and 3 have the strong danger border (`--border-width-strong`, `--color-danger-text`, `padding-inline` reduced by one border width, the height unchanged, kept under hover), `aria-invalid="true"` and `aria-describedby` naming their message, their names unchanged, and gap 2 is not marked; under the text, in one block, stand "Gap 1: select a word." and "Gap 3: select a word." (Russian «Пропуск 1: выберите слово.» and «Пропуск 3: выберите слово.»), with the alert icon and no `role="alert"`; focus is on gap 1, "Send" keeps its label and is enabled, no banner is shown, and the third run marks all three gaps
- **AND** filling gap 1 clears its mark and message only, and it stays unmarked when emptied again; picking a word clears nothing, and a press on a marked empty gap with nothing picked says "Select a word first." and keeps the mark
- **AND** the next "Send" finds gaps 1 and 3 empty, marks both again and focuses gap 1, also when `check` or a 400 repeats the same codes, with no banner "The answer could not be sent. Try again."; "Start again" clears the marks of the gaps it empties only, so an empty marked gap stays marked
- **AND** `check` returns `REQUIRED` for every gap that the words cannot fill by the rule of R5-S3 (`null`, a word not in the box, a copy too many): gaps 1 and 2 of the first value, gap 3 of the second (two "go" in the box), and nothing when every gap is filled

#### Scenario: web-item-word-box/R5-S6 While busy or held the View is disabled and focus comes back
- **GIVEN** a word-box item with every gap filled and an extra word picked, the `PUT` held, and in a second run the `PUT` answered and the re-read `GET .../answers` held, and in a third run the stored answers failing to load (web-student-content R4-S14)
- **WHEN** the student presses "Send", and in the first runs a second submit of the form is dispatched in code while the first is in flight
- **THEN** every box word, gap and "Start again" is natively disabled with `--opacity-disabled` and `cursor: not-allowed` and no change of border under a hover, the placements, used words and the pick stay shown, "Send" reads "Sending…" (Russian «Отправка…») with its width kept (web-student-content R4-S5), and one `PUT` only is sent
- **AND** after the re-read the gaps, the unused words and "Start again" are enabled again with the same placements, and focus is on "Send" when it had it at the send, and on the control of the `View` that had it when the submit came from one (the frame restores it once it is enabled)
- **AND** the third run shows every box word, gap, "Start again" and "Send" natively disabled and a press sends nothing

#### Scenario: web-item-word-box/R5-S7 A 400 at a gap is shown at that gap, and the other failures are the frame's banners
- **GIVEN** a word-box item of three filled gaps and a `PUT` answering 400 `VALIDATION_FAILED` with `errors` `[{"field": "answer[0]", "code": "INVALID_FORMAT"}, {"field": "answer[1]", "code": "INVALID_TYPE"}, {"field": "answer[2]", "code": "TOO_LONG"}]` (a component test), in a second run `[{"field": "answer[1]", "code": "TOO_SHORT"}]`, in a third run `answer[1]` with `NO_SUCH_CODE`, in a fourth `[{"field": "answer", "code": "TOO_SHORT"}]`, and further runs answering 404, 409 `HOMEWORK_LOCKED`, 413 `FILE_TOO_LARGE`, 500 and a network failure
- **WHEN** the student sends
- **THEN** the first run marks all three gaps as R5-S5 says with "Gap n: this word is not valid. Reload the lesson and select again." (Russian «Пропуск n: это слово недопустимо. Загрузите урок заново и выберите снова.»), focus is on gap 1 and the words stay
- **AND** the second run reads "Gap 2: " followed by the text of `fieldErrors.TOO_SHORT`, and the third, a code with no `fieldErrors` key, the not-valid text, never the raw key
- **AND** the fourth run shows the banner "This item changed. Reload the lesson and answer again." with "Reload" and no gap marked, and each further run shows the outcome of web-student-content R4-S12 and R4-S13; the words stay in the gaps, no gap is marked, and the marks and banners clear when the next send starts

#### Scenario: web-item-word-box/R5-S8 The View, the messages and Send fit a phone in English and Russian
- **GIVEN** a word-box item of 25 gaps with a 100-letter word among the box words, all gaps empty, at 360 CSS px and in a second run at 320 CSS px, UI language `en` and in further runs `ru` (a browser test against the real backend)
- **WHEN** the student presses "Send"
- **THEN** the box, the text and the 25 messages wrap, none is clipped, no gap is wider than the line, and the page has no horizontal scroll
- **AND** focus is on the first gap, scrolled into view and not hidden by the tab bar (WCAG 2.4.11), and "Send" is full width and not hidden when focused

### Requirement: R6 The result and the stored answer of a word-box item

After a send and after a reload the word-box item SHALL show its stored words in the gaps they fit and its result under "Send": the item result once, then `AnswerResult`, one row per gap with its mark, "Gap n" and the stored word, and "Right answer: <text>" for a wrong gap. It renders nothing when `answer`, `marks` or `acceptedAnswers` do not line up with the gap count. The rows belong to the stored answer. A changed item shows none (web-student-content R5).

#### Scenario: web-item-word-box/R6-S1 A correct result has a row for every gap
- **GIVEN** a word-box item of two gaps answered `["go", "ran"]` with `marks` `["correct", "correct"]` and `acceptedAnswers` `[["go"], ["ran"]]`, `itemChanged` false, content language `en`, UI language `en`, in a second run `ru` (a component test of the `AnswerResult`, and the page over stubbed requests)
- **WHEN** the result is shown
- **THEN** under the item result "Correct" (Russian «Верно») an ordered list named "Result per gap" (Russian «Результат по пропускам») has one row for each gap: the `right` icon (`aria-hidden`), the visually hidden word "Correct", the label "Gap 1" or "Gap 2" and the stored word on one line, the word in a span with the content language as `lang`
- **AND** a correct row has no "Right answer" line, the item result word is the only visible word of the result, and no row is a tab stop

#### Scenario: web-item-word-box/R6-S2 A wrong or partial result marks each gap and gives the right answer under a wrong gap
- **GIVEN** a word-box item of four gaps answered `["go", "go", null, "  "]` with the result `wrong`, `marks` `["correct", "wrong", "wrong", "wrong"]` and `acceptedAnswers` `[["go"], ["ran"], ["go"], ["**swim**"]]`
- **WHEN** the result is shown, in `en` and in `ru`
- **THEN** under "Not correct" («Неверно») row 1 has the `right` icon and "go", row 2 the `wrong` icon, the hidden word, "Gap 2", "go" and "Right answer: ran" (Russian «Правильный ответ: ran»), and rows 3 and 4 the label alone (a `null` or blank word) with "Right answer: go" and the right answer "swim" in a `strong` element
- **AND** the stored word and the right answer are rendered as the box words are, in a span with the content `lang`, never clipped
- **AND** the strings are the keys `items.wordBox.result.perGap` and `items.wordBox.result.rightAnswer`

#### Scenario: web-item-word-box/R6-S3 After a result the View stays editable and a new send replaces the rows
- **GIVEN** the item of R6-S2 shown with its result
- **WHEN** the student changes the word of gap 2 without sending, fills gaps 3 and 4, and presses "Send"
- **THEN** before the send the rows, the marks and the item result do not change and the live region of the result is not written; "Send" has the same label and is enabled
- **AND** the `PUT` carries the new words, the old result block stays with `aria-busy="true"` while it is held, and when the re-read returns the result, the rows and the right answers are replaced together and the result word is announced again, also when it is the same

#### Scenario: web-item-word-box/R6-S4 Rows that do not line up are not drawn
- **GIVEN** the `AnswerResult` of `gap-fill-word-box` over content with two gaps (a unit test, one case per row): `marks` null; `marks` of one element; `marks` `["correct", 5]`; `acceptedAnswers` of three arrays; `acceptedAnswers` `[["a"], "b"]`; `answer` of one element; `answer` null; all of them null
- **WHEN** it is rendered for each case
- **THEN** it renders nothing and never throws, so the page shows the item result line alone
- **AND** with lists that line up it renders the rows, and an `answer` element that is not a string shows the label alone

#### Scenario: web-item-word-box/R6-S5 A reload shows the stored words and the result
- **GIVEN** a lesson with a word-box item of three gaps and the box `["go", "went", "go"]` whose `GET .../answers` entry holds `answer` `["go", null, "go"]` with the result `wrong`, a second word-box item with no entry, and `[]` in a second run (a component test, and Playwright against the real backend after a send and a reload)
- **WHEN** the page is shown
- **THEN** gaps 1 and 3 of the first item hold "go" with both "go" words used in gap order, gap 2 is empty, and its result block is shown with the rows; the second item has every gap empty and no result
- **AND** the second run gives empty gaps and no result in every item, and with the stored answers failing to load the View and "Send" are held as web-student-content R4-S14 says

#### Scenario: web-item-word-box/R6-S6 A changed item shows the note and no rows
- **GIVEN** a word-box item answered `["go", "ran"]` with `itemChanged` true, `marks` and `acceptedAnswers` of two gaps, while the teacher has since replaced the answer "ran" with "run" (a component test; with the real backend the teacher edits the item through the API), and in a second run the item now has three gaps
- **WHEN** the page is shown, and in the first run the student fills the empty gap and sends
- **THEN** the neutral note "The teacher changed this item after your answer." (Russian «Учитель изменил этот элемент после вашего ответа.») stands above the item result line, with no rows, gap 1 holds "go" and gap 2 is empty
- **AND** the second run holds "go" and "run" only where the box still has them, gap 3 empty, with the note and no rows
- **AND** after the new send of the current item the rows are shown again

#### Scenario: web-item-word-box/R6-S7 The rows fit a phone screen in English and Russian
- **GIVEN** a word-box item of 25 gaps all wrong with 100-letter words sent and accepted, in `en` and in `ru` (a browser test against the real backend)
- **WHEN** the result is shown at 360 and 320 CSS px
- **THEN** the labels, the sent words and the lines "Right answer: …" («Правильный ответ: …») wrap and are not clipped, the item result wraps whole, and the page has no horizontal scroll

#### Scenario: web-item-word-box/R6-S8 The teacher's results page shows the same rows
- **GIVEN** a teacher's results page (web-course-students R6) over a word-box item answered `["ran", "go"]` with `marks` `["wrong", "wrong"]` and `acceptedAnswers` `[["go"], ["ran"]]`, a course whose content language cannot be read (`lang` is `''`) and in a second run `en`, UI language `en`
- **WHEN** the page is shown
- **THEN** the item shows the result line "Not correct" and two rows with "ran" and "go" and their "Right answer" lines, with no `View`
- **AND** with `lang` `''` no span carries a `lang` attribute, and in the second run the spans carry `en`

## MODIFIED Requirements

### Requirement: R1 The Words type, its draft, its row and its icon

The client SHALL register the item type `gap-fill-word-box` ("Gap fill with a word box", short name "Words") as the eleventh registry entry, third in the picker group "Gaps". A new item opens as a draft (`initialPayload` is `null`, `draftPayload` is `{segments: [], extraWords: []}`) and the first Save creates it. `project` gives the student's shape, `outlineText` the first text line with each gap as `___`. Its icon is the catalogue's `tWordBox`, unchanged here.

#### Scenario: web-item-word-box/R1-S1 The word-box entry
- **GIVEN** the application's registry, the UI language `en` and in a second run `ru` (unit tests of the entry)
- **WHEN** the entry of the code `gap-fill-word-box` is read and its functions are called with the content language `"en"` and again with `"ru"`
- **THEN** it is the eleventh entry of the registry (index 10), after Theory, gap fill, the list choice, Matching, Multiple choice, Number answer, Written answer, True or false, Ordering and Sorting into columns (web-item-sort R1, the tenth, index 9, which stays so), and the picker lists it in the group "Gaps" after "List choice", because the picker takes its order from the catalogue; its names are the keys `items.types.gapFillWordBox.short`, `.full` and `.description` of the catalogue ("Words", "Gap fill with a word box", "The student fills the gaps from a box of words."; «Слова», «Пропуски со списком слов», «Ученик заполняет пропуски словами из набора.»), and its icon is `tWordBox`
- **AND** `initialPayload("en")` and `initialPayload("ru")` return `null`, and `draftPayload("en")` and `draftPayload("ru")` return `{"segments": [], "extraWords": []}`, a new object and new arrays on each call, whatever the content language is
- **AND** the entry has an `AnswerResult` and a `check` (R5, R6) and no `answerBody`, so the answer is sent as `{answer: value}`

#### Scenario: web-item-word-box/R1-S2 `project` gives the student's shape with a shuffled box that keeps equal words and is never the written order
- **GIVEN** the word-box entry (a unit test) and the payloads: (a) the segments text "I ", gap "go", text " to school and ", gap "ran", text " home, ", gap "go", text " again." with `extraWords` `["swim", "walk"]`; (b) the same segments with the gap answers in another order (`ran`, `go`, `go`); (c) one gap "go" and no `extraWords`; (d) two gaps "go" and "go"; (e) a gap with the answer `""`, a gap with the answer `5`, a gap "go" and `extraWords` `["", "  ", null, 7, "x"]`; (f) a Russian payload text «У меня есть », gap «ёж», text « и », gap «Ёж» with `extraWords` `["еж", "кот"]`; (g) the payloads `null`, `{"segments": "x"}`, `{}` and `{"segments": [null, {"type": "image"}, {"type": "text", "text": 5}]}`
- **WHEN** `project` is called with each, twice with (a) and (f)
- **THEN** the result for (a) is an object with the keys `segments` and `wordBox` only: `segments` holds the four texts and the three gaps in the stored order with each gap as `{"type": "gap"}` and no `answer`, and `wordBox` holds the five words (`go`, `go`, `ran`, `swim`, `walk`) as a multiset, equal answers kept as two entries; no `extraWords` key and no `answer` key appears anywhere in its JSON
- **AND** both calls with (a) return equal results; the result order is never equal to the written order (the answers in gap order, then the extra words: `go`, `ran`, `go`, `swim`, `walk`): the box is sorted by UTF-16 order, shuffled with the seed of `items/matching/shuffle.ts` (`shuffledRights([], words)`) and rotated by one place when the result equals the written order; (b) gives the same list as (a) unless that rotation applies, since the shuffle is made from the sorted words
- **AND** in (c) the box is `["go"]` and in (d) `["go", "go"]` (a box in which every word is equal is the same text list however it is rotated); in (e) only `go` and `x` are in the box (a blank or non-string answer and a blank or non-string extra word are left out) and the first two gaps stay gaps in `segments`
- **AND** in (f) `ёж`, `Ёж` and `еж` are three different words and `кот` a fourth: no case folding, no `ё` to `е` folding, the sort being by UTF-16 units (`Ёж` U+0401 first, then `еж`, `кот` and `ёж` U+0451 last, unlike a collation order), and two calls give equal results
- **AND** the order may differ from the student's backend order (item-gap-fill-word-box R1): the client does not copy the backend's generator, and the accepted result is only that the same words give the same shuffle in every call
- **AND** for (g) `project` gives `{"segments": [], "wordBox": []}` without throwing (a segment that is not a text with a string `text` or a gap is left out)

#### Scenario: web-item-word-box/R1-S3 `outlineText` writes each gap as ___ and gives the first non-blank line
- **GIVEN** the word-box entry (a unit test) and the payloads: (a) text "I have a ", gap "cat", text "."; (b) gap "cat", text " is a pet"; (c) gap "a", gap "b"; (d) text "\n\nFirst line ", gap "x", text "\nSecond line"; (e) `{"segments": []}`; (f) `null`, `{"segments": "x"}` and `{}`; (g) `{"segments": [null, {"type": "text", "text": "Hi"}]}`; (h) text `<b>x</b> `, gap "a", text ` **b**`; (i) a Russian payload text «Я иду в », gap «школу», text «.»; (j) a text segment of 500 letters and a gap
- **WHEN** `outlineText` is called with each
- **THEN** the results are "I have a ___.", "___ is a pet", "______", "First line ___", "", "" for each payload of (f), "Hi", `<b>x</b> ___ **b**` (the typed characters as they are), «Я иду в ___.», and the 500 letters followed by `___` for (j)
- **AND** the function is the one of `items/segments.ts` that the gap-fill and the dropdown use, the result is never clamped or ended with an ellipsis, and it never throws, since the rows call it for every item, a corrupt one too

#### Scenario: web-item-word-box/R1-S4 The row shows the icon, the short name and the text, wrapped
- **GIVEN** a part with a theory item "Hello, my name is Anna." and a word-box item "I have a ___ to school every single day of the week, even on holidays." (text, gap "bag", text), at 80rem and wider and at 360 CSS px, UI language `en`, and in a second run `ru` with the item «Я иду в ___ каждый день недели, даже в праздники.»; and, in a stubbed component run, a word-box item with a corrupt payload (`{"segments": 5}`) and one whose text is `<b>x</b>` followed by a gap (a browser test against the real backend for the first two items)
- **WHEN** the teacher opens the lesson page and chooses the word-box row
- **THEN** the row has the muted icon `tWordBox` and the short name "Words" (Russian «Слова») in the type column, which fits `--type-label-width` without breaking the word (web-content-items R13-S1), and the text wrapped on as many lines as it needs, never clamped; the row of the corrupt item shows the short name alone
- **AND** the row of the literal item shows `<b>x</b> ___` as characters, with no `b` or `strong` element made from them
- **AND** the accessible name of the row is "Words, I have a ___ to school every single day of the week, even on holidays.", the selected row is marked as the other rows are, the editor heading of the item is "Gap fill with a word box" («Пропуски со списком слов»), and the page has no horizontal scroll at 360 CSS px

#### Scenario: web-item-word-box/R1-S5 A pick of "Gap fill with a word box" opens the draft and the first Save creates the item, against the real backend
- **GIVEN** the real backend, a teacher with a course whose target language is `en`, a lesson with a part holding no item, and the picker open, at 1280 CSS px wide (`desktop-chromium`, the viewport height of 840 CSS px or more set by the test, so the picker panel does not scroll inside in either language and no assertion depends on it) and in a second and a third run at 360 CSS px (`phone-chrome` and `phone-safari`)
- **WHEN** the teacher activates the entry "Gap fill with a word box", types `I have a [cat].` in "Text with gaps" and `dog` in "Extra words (optional)", and presses "Save" once
- **THEN** after the pick no request of any kind has been sent, the editor shows the text area and the extra words empty, the limits line "Gaps: 0 of 25. An answer is up to 100 characters. Text between gaps: up to 500 characters.", the count line "0 of 10 extra words", the box note and the muted line "Answers and extra words appear here.", and the muted preview line "Appears here after you save the item." stands in place of the box (web-content-items R15-S1, R15-S2)
- **AND** at 1280 CSS px the part holds one row "Words, Not saved yet" with `?item=new`; at 360 CSS px no draft row is shown, since the outline is not shown (R15-S3), and `?item=new` is in the address
- **AND** after the typing the limits line reads "Gaps: 1 of 25. ...", the count line "1 of 10 extra words" and the chips "cat" and "dog" in that order; after "Save" exactly one `POST` is sent with the body `{"type": "gap-fill-word-box", "payload": {"segments": [{"type": "text", "text": "I have a "}, {"type": "gap", "answer": "cat"}, {"type": "text", "text": "."}], "extraWords": ["dog"]}}`, with no `title` key (R16-S1)
- **AND** the answer 201 gives the new id in the address, the note "Saved", the preview box with the View, and focus on the editor heading (R16-S2); at 1280 CSS px the part holds exactly one row "Words, I have a ___." with the new id, and at 360 CSS px the editor view stays (R16-S3)

#### Scenario: web-item-word-box/R1-S6 Discarding an edited word-box draft sends nothing, against the real backend
- **GIVEN** the draft of R1-S5 open and edited with a text and an extra word, at 1280 CSS px and in two runs at 360 CSS px
- **WHEN** the teacher presses "Discard", and then "Discard changes"
- **THEN** "Discard changes?" is asked first (web-content-items R17-S2), and after "Discard changes" focus is on the part's "Add item" and the part holds no item: at 1280 CSS px the draft row is gone, at 360 CSS px the outline is shown (R17-S7) with no draft row
- **AND** no `POST` and no other request of the item was sent during the run

#### Scenario: web-item-word-box/R1-S7 The entry uses the existing `tWordBox` icon, unchanged
- **GIVEN** the word-box entry, `TWordBoxIcon` in `ui/icons.tsx` and the icon table that `icons.test.tsx` holds as its copy of the design-code icon table (a unit test), and the picker, the outline row and the editor head showing the icon at 20 px
- **WHEN** the entry's icon and the `t-word-box` row of the copy are read
- **THEN** the entry's icon is `tWordBox` of the catalogue row of `gap-fill-word-box`, a component of the shared icon set with the shared attributes (`viewBox` `0 0 20 20`, `fill="none"`, `stroke="currentColor"`, `stroke-width` 1.75, round caps and joins), `aria-hidden="true"` with `focusable="false"` and no title or accessible name
- **AND** the shapes of `TWordBoxIcon` and the `t-word-box` row of `icons.test.tsx` are the ones on `main`, unchanged by this change, so web-client R21-S3 and web-content-items R12-S5 hold as they are
- **AND** the geometry is known to read at 20 px as one dash in an inbox tray (the #545 visual review F6); it is not redrawn here (proposal D14): the issue #816 redraws the icon, its literal in `icons.test.tsx` and the `design-code.md:249` row together, so no shot and no check of this change judges the icon's shape

### Requirement: R3 The interactive view: pick a word from the box, then put it in a gap

The `View` SHALL show an instruction line, the word box above the text as native buttons, the text with one native button for each gap, and "Start again". A press on a box word picks it, a press on an empty gap puts it there (or says "Select a word first."), a press on a filled gap empties it, over state kept by slot. Focus goes to a named control after every action and one polite status says it. Gaps are enabled unless the View is `disabled` (R5); every target is at least `--control-height`.

#### Scenario: web-item-word-box/R3-S1 The view shows the instruction, the word box, the text with its gaps and "Start again", in this DOM order
- **GIVEN** a word-box content `{"segments": [{"type": "text", "text": "I have a "}, {"type": "gap"}, {"type": "text", "text": " and a "}, {"type": "gap"}, {"type": "text", "text": "."}], "wordBox": ["dog", "bird", "cat"]}` (the words in the order the student receives them; a component test of the `View`), UI language `en`, content language `en`; in a second run the UI language `ru` with the text «У меня есть », gap, « и », gap, «.» and the box «пёс», «птица», «кот»; in a third run the text `<b>x</b> `, gap, ` and `, gap, ` [l](u)` with the box `**a**`, `$$a$$`, `<i>y</i>`; and in a fourth run the content of three gaps (text "I ", gap, " to school and ", gap, " home, ", gap, ".") with the box `["go", "went", "go"]`
- **WHEN** the `View` is shown with no `answer`, `onAnswer`, `disabled` or `errors` prop
- **THEN** at the top stands one muted `--text-small` line, not live, "Select a word, then select the gap it goes in. Select a filled gap to empty it." (Russian «Выберите слово, затем пропуск, в который его нужно вписать. Чтобы убрать слово из пропуска, выберите этот пропуск.»), and under it in this DOM order, which is the visual order: the word box, the text and "Start again"
- **AND** the word box is a caption "Word box" («Набор слов», `--text-small`, weight 600, muted) over an unordered list of the same name with one item for each word, each holding a native `<button type="button">` named by the word's text and nothing else while it is unused (the word stands in a span with the content language as `lang`, and a used word's ", used" in a visually hidden span of the UI language, so each part has its own language), in the received order "dog", "bird", "cat"; every box button carries `aria-pressed="false"`
- **AND** the text is one paragraph (`--text-reading`, `white-space: pre-wrap`, wrapping anywhere) in the stored order, the text segments as text nodes and each gap as a native `<button type="button">`, enabled (no `disabled` prop is given), with no `aria-label`: an empty gap is named "Gap 1, empty" and "Gap 2, empty" («Пропуск 1, пусто») by a visually hidden span of the UI language and shows no text; a filled gap is named "Gap 1: dog" by a visually hidden UI-language prefix span ("Gap 1: ", «Пропуск 1: ») followed by the visible word in a span with the content language as `lang`, so the name contains the visible text (WCAG 2.5.3) and each part has its own language (WCAG 3.1.2); the numbers are the gaps counted in text order
- **AND** then the quiet button "Start again" («Начать заново»), natively `disabled` while no gap is filled and never absent; the View has no heading of its own and the item title above it is the item's
- **AND** the words go through the shared plain text component (wrapping anywhere), so in the third run the buttons' text nodes and the paragraph hold the characters `<b>x</b>`, `**a**`, `$$a$$`, `<i>y</i>` and `[l](u)` as text, with no `b`, `strong`, `a`, `i` or formula element made from them; in the fourth run (equal words) the two buttons named "go" are told apart by their slot, never by their text; the DOM holds no `data-*` attribute, no `answer` or `correct` flag and no index that tells which word belongs to which gap, and no live region besides the status of R3-S9

#### Scenario: web-item-word-box/R3-S2 A press on a box word picks it, a second press cancels, and another word moves the pick
- **GIVEN** the `View` of R3-S1 (the first content), UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher presses "cat", then "cat" again, then "cat", then "dog"
- **THEN** after the first press "cat" has `aria-pressed="true"` and the look of R3-S11, every other box word has `aria-pressed="false"`, "Gap 1, empty" and "Gap 2, empty" are enabled (as before the pick), the word stays in the box, "Start again" is still `disabled`, and focus stays on "cat"
- **AND** after the second press "cat" has `aria-pressed="false"` again, the gaps are as before and focus stays on "cat"
- **AND** after the fourth press "dog" has `aria-pressed="true"` and "cat" has `aria-pressed="false"` (the pick moves, nothing is placed), focus stays on "dog", no request is sent, the page does not scroll by the View's own doing, and only the status of R3-S9 is announced

#### Scenario: web-item-word-box/R3-S3 A press on an empty gap puts the picked word there, the word is marked used, and focus moves to the next unused box word
- **GIVEN** the `View` of R3-S1 (the first content), each case on a fresh copy, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher presses "dog" and then "Gap 1, empty"; in another case "cat" and then "Gap 2, empty"; in another case, after "dog" is in gap 1, "cat" and then "Gap 2, empty"; and on the fourth content of R3-S1 (the box `["go", "went", "go"]`) the first "go" and "Gap 1, empty", then "went" and "Gap 2, empty", then the last "go" and "Gap 3, empty"
- **THEN** after the first case the gap button reads "dog" and is named "Gap 1: dog" («Пропуск 1: dog»), the box button "dog" stays in its place in the box, is natively `disabled` with `--opacity-disabled` and is named "dog, used" («dog, использовано»; the ", used" is visually hidden), nothing is picked, "Gap 2, empty" is still enabled, "Start again" is enabled, and focus is on "bird", the next unused word after the slot of "dog" in the box order "dog", "bird", "cat", never on `<body>` and never on the disabled "dog"
- **AND** after the second case focus is on "bird" (no unused word follows "cat", so the nearest unused word before it), and after the third the status ends with "All gaps are filled." (R3-S9), the unused extra word "bird" is still enabled, "dog" and "cat" are `disabled` with ", used", and focus is on "bird" (no word follows "cat", "bird" is the previous unused one)
- **AND** on the fourth content focus is on "went" after the first placement, on the last "go" after the second (the next unused word after the slot of "went"), and stays on "Gap 3: go" after the third, since no unused word is left: a placement never leaves focus on `<body>` or on a disabled control
- **AND** after a placement made with a pointer the focus move carries `preventScroll` (R3-S13); the word is never removed from the box and the order of the box never changes, no request is sent, and the other gaps are unchanged

#### Scenario: web-item-word-box/R3-S4 Equal words in the box are told apart by their slot, never by their text
- **GIVEN** the `View` of R3-S1 in its fourth run (three gaps, the box `["go", "went", "go"]`: the same answer in two gaps), UI language `en` (a component test)
- **WHEN** the teacher presses the second button named "go" (slot 3) and then "Gap 1, empty"; then the first button named "go" (slot 1) and then "Gap 3, empty"; then "Gap 1: go" (empties gap 1, no pick); then "went" and "Gap 2, empty"
- **THEN** after the first placement the box button of slot 3 is `disabled` and named "go, used", the button of slot 1 is still enabled and named "go", and focus is on "went" (no unused word follows slot 3, the nearest one before it is "went"); after the second both "go" buttons are `disabled`, "went" is enabled and focus is on "went"
- **AND** after "Gap 1: go" is pressed (no pick) the gap is empty, stays enabled and keeps focus, the box button of slot 3 (the slot that was placed in gap 1) is enabled again and the one of slot 1 stays used: the state is kept by the slot, never by the text, so two equal words never exchange places by themselves and no pick is lost or doubled
- **AND** after "went" is placed in gap 2 the box shows slot 1 used, slot 2 used and slot 3 enabled, focus is on the button of slot 3 (the next unused word after the slot of "went"), and the status says the word, not the slot (equal words are interchangeable)

#### Scenario: web-item-word-box/R3-S5 A press on a filled gap empties it, and a pending pick stays
- **GIVEN** the `View` of R3-S1 (the first content) with "dog" placed in gap 1 and "cat" placed in gap 2, and in a further run with only "dog" placed in gap 1 and "bird" picked, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher presses "Gap 1: dog"; in the further run presses "Gap 1: dog" with "bird" picked
- **THEN** with no pick the word returns to the box (the button "dog" is enabled again, named "dog"), the gap reads "Gap 1, empty" and stays enabled, the status reads "Gap 1 emptied. “dog” is back in the box." and focus stays on that gap (it was pressed and stays a control, never `<body>`)
- **AND** with "bird" picked the gap is emptied the same way, focus stays on it, the box button "dog" is enabled again, and "bird" stays picked (`aria-pressed="true"`): a pending pick stays pending when a gap is emptied, and an emptying needs no pick
- **AND** one press on a filled gap always means "empty it", whatever is picked: it never replaces the word with the picked one (the replacement is two presses: empty, then place)

#### Scenario: web-item-word-box/R3-S6 "Start again" empties every gap and cancels the pick, and focus goes to the first box word
- **GIVEN** the `View` of R3-S1 with "dog" placed in gap 1 and "bird" picked, and in a further run with both gaps filled, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher presses "Start again"
- **THEN** every gap is empty again (and enabled, since the View is not `disabled`), every box word is enabled in the received order ("dog", "bird", "cat"), nothing is picked (every `aria-pressed` is `false`), the status reads "Started again. Gaps filled: 0 of 2." and focus is on "dog" (the first word of the box), never on `<body>` and never on the disabled "Start again"
- **AND** "Start again" is `disabled` after the press, so it cannot reset twice, and the same holds in the further run with both gaps filled (two box words were used, all three are enabled after)
- **AND** the press acts at once with no confirmation and no undo (proposal D18): the state is local practice that is not saved and nothing is sent, and one press per word rebuilds it, as the quiet "Start again" of the sorting View

#### Scenario: web-item-word-box/R3-S7 A used word stays in the box, disabled and faded, and cannot be picked until its gap is emptied
- **GIVEN** the `View` of R3-S1 with "dog" placed in gap 1, UI language `en`, and in a second run `ru` (a component test and a browser test for the look)
- **WHEN** the box is read and the teacher presses Tab through the box
- **THEN** the button "dog" is in the box, in its place, natively `disabled`, with `--opacity-disabled` and `cursor: not-allowed` (the disabled grammar of `design-code.md#States`), with the visually hidden ", used" in its accessible name, so the state is told by the name and by the attribute and not by the opacity alone; the other box words are enabled
- **AND** the Tab order skips the disabled button; the only way back is to empty its gap (R3-S5), which enables it again
- **AND** at this state the status was written by the placement only (R3-S9): the box itself is no live region

#### Scenario: web-item-word-box/R3-S8 Empty gaps are enabled Tab stops, and a press on one with nothing picked says "Select a word first."
- **GIVEN** the `View` of R3-S1 (the first content) in the preview, UI language `en`, and in a second run `ru`; a component test over the accessibility tree and a browser test on Linux Chromium for the keys (skipped with `test.skip` on `phone-chrome`, `phone-safari` and any WebKit run)
- **WHEN** the teacher puts focus on the last control before the preview and presses Tab until "Gap 1, empty" with nothing picked and presses Enter on it twice, then presses Shift+Tab back to "dog" and presses Enter (a pick), then presses Tab until a gap
- **THEN** with nothing picked the gaps are enabled and are Tab stops after the box words ("dog", "bird", "cat", "Gap 1, empty", "Gap 2, empty", the text order), and the static instruction line above the box says "Select a word, then select the gap it goes in. Select a filled gap to empty it."
- **AND** pressing Enter on "Gap 1, empty" with nothing picked writes the status "Select a word first." («Сначала выберите слово.», a draft no Russian speaker has read) and changes nothing else: no pick, the gap stays empty, "Start again" stays `disabled`, no request is sent, and focus stays on that gap; pressing it again writes the same text with one no-break space after it, so a screen reader says it again (R3-S9)
- **AND** after the pick of "dog" (the status says "“dog” selected. Select a gap to put it in."), Tab from "dog" runs through the rest of the box and then reaches "Gap 1, empty" and "Gap 2, empty" in the text order (the box is before the text in the DOM, so the order runs forward from the picked word to the gaps) and then "Start again" when it is enabled
- **AND** in a View that is not `disabled` the gaps are never natively `disabled` and never dimmed (proposal D15; `disabled` is R5-S6): the first view of a student with a screen reader is a live-check item (L4)

#### Scenario: web-item-word-box/R3-S9 Every action is announced once by one polite status, with a repeated text said again
- **GIVEN** the `View` of R3-S1, in a second run `ru`, and in a third run the content of R3-S1's third run (the words `**a**`, `$$a$$`, `<i>y</i>`) (a component test)
- **WHEN** the teacher presses "dog", then "dog" again, then "dog", "Gap 1, empty", then "Gap 1: dog", then "cat" and "Gap 1, empty", then "dog" and "Gap 2, empty", then "Start again", and in a further run presses "cat" and then "dog"
- **THEN** the View holds exactly one visually hidden status (`role="status"`, polite, always rendered, empty at mount), written once for each action with texts that quote the word (at most 100 characters) and the gap number, in this order: "“dog” selected. Select a gap to put it in.", "“dog” is no longer selected.", "“dog” selected. Select a gap to put it in.", "“dog” put in gap 1. Gaps filled: 1 of 2.", "Gap 1 emptied. “dog” is back in the box.", "“cat” selected. ...", "“cat” put in gap 1. Gaps filled: 1 of 2.", "“dog” selected. ...", "“dog” put in gap 2. Gaps filled: 2 of 2. All gaps are filled." and "Started again. Gaps filled: 0 of 2."; in the further run the second press writes the "selected" text of "dog" only (moving the pick writes no "no longer selected")
- **AND** in Russian the texts are «Выбрано слово «dog». Выберите пропуск, в который его вписать.», «Слово «dog» больше не выбрано.», «Слово «dog» вписано в пропуск 1. Заполнено пропусков: 1 из 2.», «Пропуск 1 очищен. Слово «dog» снова в наборе.», «… Все пропуски заполнены.» and «Начато заново. Заполнено пропусков: 0 из 2.» (a draft no Russian speaker has read); the numbers go through `Intl.NumberFormat`
- **AND** a press on an empty gap with nothing picked writes "Select a word first." (R3-S8), and the same text again writes it with one no-break space after it; the writer is the one the sort and the reorder editors use: a text equal to the current text is written with one no-break space (U+00A0) after it so a screen reader says it again, proven by a unit test of the writer and by a real case of the View in R3-S13
- **AND** in the third run the press of `**a**` and then a gap writes the status “**a**” put in gap 1. Gaps filled: 1 of 2. with the typed characters as text (the quoted word in a span with the content language as `lang`) and no `b`, `strong`, `a`, `i` or formula element made from them; the status is not read at mount, and the visible instruction line is not live

#### Scenario: web-item-word-box/R3-S10 The box wraps and the slots keep their height, the box never moves when a gap is filled, and nothing overflows
- **GIVEN** a word-box content of eight short gaps in a text with line breaks, a box of 12 short words and a word of 100 letters with no space (as the answer of one gap and as an extra word), and a second content of 25 gaps whose text wraps over many lines, in the "How students see it" area at 360 CSS px (width 312), and on `desktop-chromium` at 1280 (box 527), 1440 (box 616), 1440 (tree hidden, 427.5), 1600 (395.5) and 1920 (555.5) CSS px, on the lesson preview page at 1280 CSS px, and on the student page at 360 and 1280 CSS px (item column 336 and 640), in `en` and in `ru` (a browser test); the widths are informational, measured for the sort change and unchanged
- **WHEN** the `View` is shown idle, and again with some gaps filled, one with the word of 100 letters
- **THEN** the box is one wrapping row of content-sized buttons with no container query and no width media query: buttons on one line are `--space-inline` apart, buttons on different lines are at least that far apart vertically, no button overlaps or touches another, and every button's right edge is inside the content box of its list; the word of 100 letters wraps inside its own button
- **AND** every box button, every gap button and "Start again" is at least `--control-height` high (40 CSS px with a fine pointer, 44 with a touch pointer, also for a wrapped text of several lines); a gap button has a minimum width of `--answer-width`, no vertical padding, a maximum width of 100% of the paragraph and a wrapping text, so a word of 100 letters wraps inside its gap button and no line, no list and no page has a horizontal scroll (at 360 CSS px too, web-client R7)
- **AND** the word box stays where it is: its top and its height are the same before and after a gap is filled or emptied (the text below it reflows, the box never does), and an empty gap button and a filled one with a single-line word are the same height, so a line of the text does not grow when its gap is filled; for information a padded slot was measured to grow from 40 to 53.19 CSS px when filled and the slot with no vertical padding stayed 40 (and 44 with a touch pointer, iPhone 14 WebKit), with a word of 100 letters 83.56 CSS px high in `en` and 110.75 in `ru` in the "How students see it" area at 360 (312 wide); these were measured with no block margin, and with `margin-block: var(--space-adjacent)` on the gap buttons (R3-S11) every line that holds a gap is taller by an amount the code phase measures and no THEN pins
- **AND** no scenario asserts the number of lines or of buttons per line (for information five-letter words fit 4 to a row at 312 and 336, 7 at 527 and 8 at 640), nor how the "How students see it" area (312 at 360) wraps against the student column (336), which differ
- **AND** on the second content, two gap buttons that stand on consecutive lines are at least `--space-adjacent` apart vertically (read from the DOM at 312, 336 and 640 CSS px, never a count of lines), so the focus ring of one never touches the next button

#### Scenario: web-item-word-box/R3-S11 The look of the box words, the picked word, the used word, the gaps and "Start again"
- **GIVEN** the `View` of R3-S1 in the preview at 1280 CSS px with "dog" placed in gap 1 and "cat" picked (a browser test with computed styles; the contrast figures below are computed from the hex values of `tokens.css`, not measured on a screen)
- **WHEN** the buttons are measured, one is hovered with a pointer, one is focused with the keyboard and one is pressed
- **THEN** an idle box word has the `--color-surface` fill, a `--border-width` `--color-control-border` border, the radius `--radius`, `--text-reading`, the text colour `--color-text`, a minimum height of `--control-height`, `--space-group` padding and `touch-action: manipulation`, the look of the sort words (web-item-sort R3-S12); the picked word has `aria-pressed="true"`, the `--color-accent-subtle` fill and a `--border-width-strong` `--color-accent` edge with the padding compensated so its size does not change (never colour alone: the edge and the `aria-pressed`)
- **AND** the used word has the idle look at `--opacity-disabled` and `cursor: not-allowed`; a gap button has the same surface, border and radius, `--text-reading`, a minimum width of `--answer-width`, a minimum height of `--control-height`, no vertical padding, a maximum width of 100%, `--space-adjacent` margin on both inline sides and on both block sides (`margin-block: var(--space-adjacent)`, so gap buttons on consecutive lines never touch) and `vertical-align: middle`
- **AND** an empty gap is never dimmed: it keeps the full `--color-control-border` border and the `--color-surface` fill at rest, while a word is picked and while none is, because the blank is the thing the student must find in the text (WCAG 1.4.11): computed from the token values, the full border is about 3.59:1 against the preview box `--color-surface-sunken`, while at `--opacity-disabled` the border would be about 2.0:1 and the fill 1.09:1 against it
- **AND** under a pointer the border of an enabled box word or gap is `--color-text-muted` (only under `@media (hover: hover)`), the keyboard focus ring (2px with the offset of 2px) is complete, lies in the gap between buttons and never touches a neighbouring button, a pressed button shifts no layout, and the colour changes are not animated under `prefers-reduced-motion`
- **AND** "Start again" has the quiet button look with the word only (no icon), natively `disabled` while no gap is filled and enabled otherwise

#### Scenario: web-item-word-box/R3-S12 The keys are the browser's: Enter and Space on a button, and the tab order is the DOM order
- **GIVEN** a browser test on Linux Chromium at 1280 CSS px on `desktop-chromium` (the key run is skipped with `test.skip` on `phone-chrome` and `phone-safari` and on any WebKit run) over the `View` of R3-S1 in the preview, UI language `en`
- **WHEN** the teacher puts focus on the last enabled control before the preview (a footer control) and presses Tab, then Enter on "dog", then Tab three times ("bird", "cat", "Gap 1, empty") and Enter, then Space on "bird" (where focus now is), then Tab twice ("cat", "Gap 1: dog") and once more ("Gap 2, empty") and Space, then Shift+Tab ("cat": "bird" and "dog" are used and skipped, so the previous stop is the last footer control), then Tab twice ("cat", "Gap 1: dog") and Space, then presses Escape
- **THEN** the Tab order is the DOM order: the box words (a used one skipped), then the gaps in the text order (every gap, empty or filled), then "Start again" (skipped while disabled); the first Tab from the last footer control reaches "dog" (the footer controls stand between the editor and the preview in the DOM)
- **AND** Enter on "dog" picks it, Enter on "Gap 1, empty" puts it there and moves focus to "bird" (the next unused word), Space on "bird" picks it as a click does, Space on "Gap 2, empty" puts it there and moves focus to "cat", and Space on the filled "Gap 1: dog" empties it and focus stays on that gap; Space and Enter act as the native button's keys on every control
- **AND** Escape does nothing of the page's (no dialog, no request, no submit, since the preview is outside the editor form), and the page has no key handler of its own on the buttons

#### Scenario: web-item-word-box/R3-S13 The state is kept by slot while the received box is unchanged, and without `onAnswer` the other controlled props are ignored
- **GIVEN** the `View` of R3-S1 with "dog" placed in gap 1 and "cat" picked, then rendered again with a text segment changed, then with a text added after the last gap, then with the text of one box word changed, then with the same words in another order, then with one gap's brackets removed and the same word added as an extra word (the same list of words, one gap fewer), then with `answer`, `disabled` and `errors` props given and no `onAnswer` (a component test), and in further runs with focus on a gap, on a box word and outside the `View` (in the editor's text area) when the content changes
- **WHEN** the content changes as said, and a word is pressed in the last run
- **THEN** after a change of the text segments only, or a text added after the last gap (the received box is the same list and the number of gaps the same), the placement and the pick stay, and re-rendering with an equal content changes nothing; after a change of the received box (a word's text changed, a word added or removed, or the same words in another order: the list of texts changed, so a slot no longer names the same word) or of the number of gaps (a gap removed with its word moved to the extra words: the list is the same, but a placement may name a gap that no longer exists) every placement and the pick are dropped
- **AND** a reset moves focus only when focus was inside the `View`: it goes to the first word of the box, never `<body>` and never a control that no longer exists; when focus was elsewhere (the teacher typing in the editor while the preview re-projects) it does not move
- **AND** with `answer`, `disabled` and `errors` given and no `onAnswer` the `View` works on its own state: a press changes the placements, `disabled` does not disable the buttons and `errors` marks nothing; with `onAnswer` it is controlled by the answer frame (R5)
- **AND** in a further run with "cat" picked (the status reads “cat” selected. Select a gap to put it in.) and then the text of one other box word changed, the pick and the placements are dropped and the status keeps its text; picking "cat" again writes the equal text with one no-break space (U+00A0) after it, so a screen reader says it again
- **AND** a focus move that follows a pointer press (a tap) is made with `preventScroll`, so the page does not jump when the focus target is below the fold of a phone (proven by a component test over the `focus` call; the key presses move focus as the browser does)

#### Scenario: web-item-word-box/R3-S14 Content with no gap or no box shows the muted line, and a corrupt shape never throws
- **GIVEN** the `View` (a component test), UI language `en`, over: `{"segments": [], "wordBox": []}`; `{}`; `null`; one gap and an empty box; text only and a box of two words; a text, a gap and the box `[null, 5, "", "cat"]`; `{"segments": "x", "wordBox": "y"}`; `{"segments": [null, {"type": "image"}, {"type": "gap"}], "wordBox": ["cat"]}`; a text with a line break `"Line one\nLine two "` before a gap and the box `["cat"]`
- **WHEN** it is shown
- **THEN** the first three, the fourth, the fifth and the seventh show the muted line `items.editor.preview.empty` ("The text appears here as students will see it.") and no box, gap or button (no gap or no usable word is no usable content); the sixth shows the box of the one word `cat` only (a word that is not a non-blank string is left out); the eighth shows the one gap "Gap 1, empty" and the box `cat` (a segment that is neither a text nor a gap is left out); the ninth keeps the line break and the trailing space of the text (`white-space: pre-wrap`)
- **AND** no case throws, and the `View` never changes the received order of the words

### Requirement: R4 The picker, the preview and the pages

The picker SHALL list "Gap fill with a word box" after "List choice" in the group "Gaps". The "How students see it" box and the lesson preview page SHALL show the `View` over its own state: nothing is sent, and the picks are lost on Discard and on another item. On the student page the `View` sits in the answer frame, with "Send" (R5, R6).

#### Scenario: web-item-word-box/R4-S1 The picker lists "Gap fill with a word box" after "List choice" in the group "Gaps"
- **GIVEN** the lesson page with the application's registry, at 80rem and wider (a viewport height of 840 CSS px or more set by the test, so the panel does not scroll inside in either language and no assertion depends on it) and at 360 CSS px, UI language `en`, and in a second run `ru` (a browser test and a component test over the registry); for information the picker panel with eleven entries measured 765.9 CSS px high in `en` and 802.2 in `ru` at 320 CSS px wide, the word-box row 66.8, so at 1280 x 720 (704 usable) the panel scrolls inside by the rule of web-content-items R2-S4 in both languages
- **WHEN** the teacher presses "Add item"
- **THEN** the group "Gaps" («Пропуски») lists "Gap fill with a word box" (600, with the muted line "The student fills the gaps from a box of words.", Russian «Пропуски со списком слов» with «Ученик заполняет пропуски словами из набора.») after "List choice", each a native button with its type icon, `tWordBox` for this entry (the existing icon of R1-S7); the other groups and their entries are as web-content-items R2-S2 says
- **AND** at 360 CSS px the inline panel has no horizontal scroll and no clipped name or description in either language, and a pick of "Gap fill with a word box" opens the draft of R1-S5 and sends nothing
- **AND** the Tab order through the picker is that of web-content-items R2-S20, the entry coming after "List choice" and before "Multiple choice", the last entry still being "Sorting into columns"

#### Scenario: web-item-word-box/R4-S2 The preview follows the typed item and keeps the placements while the received box is unchanged
- **GIVEN** a selected word-box item with the payload of R2-S1, in the editor at 80rem and wider (a component test, the preview delay passed), with "dog" placed in the first gap in the preview
- **WHEN** the teacher types a letter into the text before the first gap, then adds a text after the last gap, then changes the answer `cat` to `cats`, then adds the extra word `fox`, then clears the text and the extra words
- **THEN** after the preview delay the preview shows the current item as `project` gives it (R1-S2): the typed text before the first gap keeps the placement (the received box is the same list), the added text after the last gap keeps it, the changed answer drops every placement and the pick (the received box changed, R3-S13), the added extra word drops them too, and the cleared text leaves no usable content, so the preview shows the muted line of R3-S14
- **AND** the preview never shows an answer as the answer of a gap: it holds the words in one box (R1-S2), with no result, no mark and no Send; the shuffle of the preview may differ from the student's

#### Scenario: web-item-word-box/R4-S3 The preview of an empty or incomplete item and the resets
- **GIVEN** a selected word-box item whose payload is `{"segments": [], "extraWords": []}` (the texts cleared by the teacher), in a second run a text with one gap and no extra words, and in a third run a draft with whatever is typed
- **WHEN** the preview is shown
- **THEN** the first run shows the muted line "The text appears here as students will see it." («Здесь появится текст так, как его увидят ученики.») in the box and no gap, the second shows the box of one word and one gap, and the preview of a draft shows the muted line of web-content-items R15-S2 and no box, whatever is typed
- **AND** in further runs with a word placed, the placement is cleared by a confirmed "Discard changes", by "Load saved version" (web-content-items R8-S17) and by opening another item, including another word-box item: the preview is keyed by the item id and its resets, as the preview of a gap-fill item is (web-content-items R11-S3)

#### Scenario: web-item-word-box/R4-S4 The lesson preview page shows the text and the box and sends nothing
- **GIVEN** a lesson with a word-box item of three gaps and two extra words, a theory item and a log of every request the page makes, the lesson preview page (web-content-items R21, R22) at 1280 CSS px and at 360 CSS px, UI language `en`
- **WHEN** the page is shown and the teacher picks a word, puts it in a gap, empties the gap, fills two gaps and presses "Start again"
- **THEN** the item shows its title when it has one, the instruction line, the word box, the text with its gaps and "Start again" in the reading column, the box in the order `project` gives it, and the page mounts the `View` for this type where it showed "This item cannot be shown yet." before
- **AND** no request is sent for the presses, nothing but the hidden status of R3-S9 is announced, there is no form and no button of the item besides the box words, the gaps and "Start again", and the DOM holds no `data-*` attribute that tells which word belongs to which gap

#### Scenario: web-item-word-box/R4-S5 A student sees the answer form with the View and Send
- **GIVEN** the application's registry and a student's lesson page holding a word-box item (its `content` the student's shape `{"segments": [...], "wordBox": [...]}` as the backend gives it, the box already sorted and shuffled), a theory item and an item of an unregistered type, in a component test over a stubbed lesson in `en` and in `ru` with no stored answer, and a browser test at 360 CSS px (the phone projects set the viewport to 360) and at 1280 CSS px (the item column measured in this change: 336 CSS px at 360 and 640 at 1280)
- **WHEN** the page is shown and the student picks, puts and empties words
- **THEN** the word-box item is one form holding the instruction line, its box in exactly the order received (the `View` never shuffles or sorts it), the text with its gaps, "Start again" and one "Send" button (web-student-content R4-S1), since its entry has an `AnswerResult`; the filled gaps are shown in the text, and no request is sent for them
- **AND** at 360 and at 1280 CSS px the box wraps by the rule of R3-S10 read from the DOM in the run, with no horizontal scroll, and no scenario asserts a wrap count
- **AND** the preview boxes and the lesson preview page keep their local `View` with no Send (R4-S2 to R4-S4); the line "This item cannot be shown yet." is not shown for this type, the unregistered item keeps its muted line and the theory item is shown as usual
