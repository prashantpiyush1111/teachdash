## ADDED Requirements

### Requirement: R5 The student sends a sort answer

On the student page the `View` of `sort` SHALL be controlled by the answer frame (`answer`, `onAnswer`, `disabled`, `errors`) over `string[][]`: per stored column, its placed words. "Send" sends `{answer: value}` once every word is in a column; else every loose word is marked under one shared message and the first takes focus, with no request. A 400 at `answer[i]` names column `i` and shows at that column.

#### Scenario: web-item-sort/R5-S1 The controlled View shows the words of the answer and reports each change
- **GIVEN** the `View` of R3-S1 (the first content; a component test) with `answer` `[["cat"], []]`, `onAnswer`, `disabled` false and `errors` `{}`, UI language `en`, in a second run `ru`
- **WHEN** it is shown, the student picks "dog" and presses "Put here: Fruit", presses "cat" in "Animals", presses "Start again", picks "pear", and then `disabled` becomes true
- **THEN** "cat" stands in "Animals" and "pear", "apple", "dog" in the bank, from `answer` alone: with `answer` static the placing calls `onAnswer` with `[["cat"], ["dog"]]`, the take-back with `[[], []]` and "Start again" with `[[], []]` (one list per column, the words as text, in the order of the placing), the `View` keeps showing `answer` until the parent changes it, and a pick alone calls nothing
- **AND** once `disabled` is true every button is natively disabled and the pick of "pear" stays shown
- **AND** with the parent passing each report back, the placements, the focus target and the status of every action are those of R3-S2 to R3-S6, R3-S8, R3-S9 and R3-S16
- **AND** `answer` missing shows every word in the bank, and the `View` reports `[[], []]` when it mounts, so a first Send never posts `{answer: undefined}`; an `answer` that already fits causes no report; a press made before that report is not overwritten by it, and a report writes no status and moves no focus
- **AND** without `onAnswer` it keeps its own state as R3 says, whatever the other props

#### Scenario: web-item-sort/R5-S2 An answer that does not fit the content is fitted by word text and reported
- **GIVEN** the `View` of R3-S1 (the first content; a component test) with `onAnswer`, over these values of `answer`: `[["cat", "bird", "cat"], ["cat", "dog"]]`; `[["cat"]]`; `[["cat"], ["dog"], ["pear"]]`; `[null, ["apple"]]`; `[["pear", 5], "x"]`; and in a further run an `answer` `[["cat"], ["dog"]]` that fits with "apple" picked, after which the word "cat" of the content becomes "cats"; and in another run three columns holding `[["cat"], ["dog"], ["pear"]]`, after which the second column is removed with the words unchanged
- **WHEN** the `View` is shown, and re-rendered in the two further runs
- **THEN** the first value shows "cat" in "Animals" and "dog" in "Fruit" and reports `[["cat"], ["dog"]]` (an unknown word is dropped, a repeated one is kept at its first place); the second reports `[["cat"], []]` and the third `[["cat"], ["dog"]]` with "pear" in the bank (lists are padded or trimmed to the column count); the fourth reports `[[], ["apple"]]` (a `null` list is an empty column) and the fifth `[["pear"], []]`
- **AND** in the run with the changed word the pick is dropped, "dog" stays in "Fruit", "cats" is in the bank and `[[], ["dog"]]` is reported, so a word that no longer exists is never sent
- **AND** in the run with the removed column `[["cat"], ["pear"]]` is reported and "dog" returns to the bank (the removed column is found by its title, the limit of R3-S14)

#### Scenario: web-item-sort/R5-S3 Send sends one list of words per column, and only "Send" sends
- **GIVEN** a lesson with a sort item of the columns "Animals" (`cat`, `dog`) and "Fruit" (`apple`, `pear`), and a student who has placed `cat` and `dog` in "Animals" and `apple` and `pear` in "Fruit" in that order, and in a second run all four words in "Animals" (a component test over stubbed requests, and Playwright against the real backend)
- **WHEN** the student presses "Send"
- **THEN** exactly one `PUT /api/student/courses/<courseId>/lessons/<lessonId>/items/<itemId>/answer` is sent with the body `{"answer": [["cat", "dog"], ["apple", "pear"]]}` (the entry has no `answerBody`; one list per column in stored order, the words in the order of the placing), and in the second run the second list is `[]`
- **AND** the page sends nothing else for another item, the 200 is followed by one `GET .../answers`, and with the real backend the answer is stored and read back as the same arrays
- **AND** the word buttons, "Put here" and "Start again" are `type="button"` with no key handler: Enter and Space on them act as a press and never send the form, and only the "Send" button does
- **AND** Tab visits the bank words, then per column its enabled "Put here" and its placed words, then "Start again" when enabled, then "Send"; no message, row, live region or unmarked column is a tab stop

#### Scenario: web-item-sort/R5-S4 Loose words stop the send, every one is marked under one message, and the first takes focus
- **GIVEN** a sort item of R3-S1's first content with nothing placed, a log of every request, UI language `en`, in a second run `ru`, and in a third run "cat" placed (a component test; the border in a browser test); and the `check` of the entry in a unit test over `undefined`, `[null, ["cat"]]`, a value with every word placed, and a corrupt content
- **WHEN** the student presses "Send" from the keyboard
- **THEN** no request is sent; every word of the bank has the strong danger border (`--border-width-strong`, `--color-danger-text`, the padding reduced so its size does not change, kept under hover), `aria-invalid="true"` and `aria-describedby` naming the one message, its name unchanged; no column is marked
- **AND** under the bank stands one message "Put this word in a column." (Russian «Положите это слово в столбец.»), once however many words are marked, with the alert icon and no `role="alert"`; focus is on "pear", the first loose word; "Send" keeps its label and is enabled, no banner is shown and the result live region is not written
- **AND** in the third run "pear", "apple" and "dog" are marked and "cat" is not
- **AND** `check` returns `REQUIRED` under the index of each loose word in the content's word order as shown (all four for `undefined`, the other three for the second value), nothing when every word is placed, and nothing, without throwing, for the corrupt content

#### Scenario: web-item-sort/R5-S5 A word's mark clears when it is placed, and no mark returns before the next Send
- **GIVEN** the refused send of R5-S4 with the four words marked (a component test)
- **WHEN** the student picks "pear", places it in "Animals", presses "Start again", places the four words, takes "dog" back, and presses "Send"
- **THEN** the pick clears no mark, and the picked marked word keeps the accent fill under the danger border (in a browser test: its background is that of a picked unmarked word and its border the strong danger border); placing "pear" removes its mark only and the message stays for the other three; "Start again" returns "pear" to the bank unmarked while the other three stay marked
- **AND** when the last marked word is placed the message is gone, and "dog" taken back is not marked again
- **AND** the next "Send" marks "dog" only, shows the message and focuses "dog", also when the same codes repeat, with no request and no banner

#### Scenario: web-item-sort/R5-S6 While busy or held the View is disabled and focus comes back
- **GIVEN** a sort item with every word placed, the `PUT` held, and in a second run the `PUT` answered and the re-read `GET .../answers` held, in a third run the stored answers failing to load (web-student-content R4-S14), (a component test; the look in a browser test)
- **WHEN** the student presses "Send", and in the first runs a second submit of the form is dispatched in code while the first is in flight
- **THEN** every bank word, placed word, "Put here" and "Start again" is natively disabled with `--opacity-disabled` and `cursor: not-allowed` and no change of border under a hover, the placements stay shown, "Send" reads "Sending…" (Russian «Отправка…») with its width kept (web-student-content R4-S5), and one `PUT` only is sent
- **AND** after the re-read the controls are enabled again as R3 says, with the same placements, and focus is on "Send" when it had it at the send
- **AND** the third run shows every word, "Put here", "Start again" and "Send" natively disabled and a press sends nothing

#### Scenario: web-item-sort/R5-S7 A 400 at a column is shown at that column, not at a word
- **GIVEN** a sort item with every word placed and a `PUT` answering 400 `VALIDATION_FAILED` with `errors` `[{"field": "answer[0]", "code": "INVALID_FORMAT"}, {"field": "answer[1]", "code": "INVALID_TYPE"}]` (a component test), in a second run `[{"field": "answer[1]", "code": "NO_SUCH_CODE"}]` and in a third `[{"field": "answer[1]", "code": "TOO_LONG"}]`
- **WHEN** the student sends, and in the first run then picks nothing, takes a word out of "Animals" and presses "Start again"
- **THEN** each column named by the errors has `tabindex="-1"`, `aria-invalid="true"`, `aria-describedby` naming its message and the strong danger border (its size unchanged), with the message below its box: "These words are not valid here. Reload the lesson and place the words again." (Russian «Эти слова здесь недопустимы. Загрузите урок заново и снова разложите слова.»), with the alert icon and no `role="alert"`; focus is on the first marked column, no banner is shown, and no word is marked, although index 0 is also a word's index
- **AND** in a browser test at 360 CSS px with a stubbed 400 as in the first run, the border of each named column's box is `--border-width-strong` `--color-danger-text` and the box keeps the width and height it had before the send
- **AND** the second run shows the same text on "Fruit", never the raw key, and the third shows the text of `fieldErrors.TOO_LONG`
- **AND** a column's mark and message clear when its list of words changes and only then: the take-back clears "Animals" and keeps "Fruit", and "Start again" clears "Fruit"

#### Scenario: web-item-sort/R5-S8 The other failures are the frame's banners, and nothing is marked
- **GIVEN** a sort item with every word placed and a `PUT` answering 400 with `errors` `[{"field": "answer", "code": "TOO_SHORT"}]`, and further runs answering 404 (the lesson still there), 409 `HOMEWORK_LOCKED`, 413 `FILE_TOO_LARGE`, 500 and a network failure (a component test)
- **WHEN** the student sends
- **THEN** the first run shows the banner "This item changed. Reload the lesson and answer again." with "Reload" (web-student-content R4-S11), and each further run the outcome of web-student-content R4-S12 and R4-S13
- **AND** the words stay in their columns, no word and no column is marked, and the banner clears when the next send starts

#### Scenario: web-item-sort/R5-S9 Focus after a pointer press never scrolls in the answer form
- **GIVEN** the controlled `View` under a parent that passes each report back (a component test over the `focus` call)
- **WHEN** the student presses "Put here", a placed word and "Start again" with a pointer, and then each from the keyboard
- **THEN** every focus move that follows a pointer press is made with `preventScroll`, and none that follows a key press is

#### Scenario: web-item-sort/R5-S10 The marks, the messages and Send fit a phone in English and Russian
- **GIVEN** a sort item of 10 columns and 50 words with a 100-letter word and a 100-letter title, nothing placed, at 360 CSS px and in a second run at 320 CSS px, UI language `en` and in further runs `ru` (a browser test against the real backend); and in a further run every word placed with a stubbed 400 at `answer[9]`
- **WHEN** the student presses "Send" with the page scrolled to it
- **THEN** every word, the message and the columns wrap, none is clipped, and the page has no horizontal scroll
- **AND** focus is on the first loose word, and in the further run on the marked column, scrolled into view and not hidden by the tab bar (WCAG 2.4.11), and "Send" is full width

### Requirement: R6 The result and the stored answer of a sort item

After a send and after a reload the sort item SHALL show its stored words in their columns, found by text, and its result under "Send": the item result once, then `AnswerResult`, one row per placed word in the answer's order with its mark, the word and its column's title, and the right column's title for a wrong word. An unplaced word has no row. No rows when the lists do not line up or nothing was placed. A changed item shows none (web-student-content R5).

#### Scenario: web-item-sort/R6-S1 A correct result has a row for every placed word
- **GIVEN** a sort item of R3-S1's first content answered `[["cat", "dog"], ["apple", "pear"]]` with `marks` of four `correct` and `acceptedAnswers` `[["Animals"], ["Animals"], ["Fruit"], ["Fruit"]]`, `itemChanged` false, content language `en`, UI language `en`, in a second run `ru` (a component test of the `AnswerResult`, and the page over stubbed requests)
- **WHEN** the result is shown
- **THEN** under the item result "Correct" (Russian «Верно») an ordered list named "Result per word" («Результат по словам») has one row per placed word, column by column in the answer's order: the `right` icon (`aria-hidden`), the visually hidden word "Correct", the word "cat" and "Your column: Animals" («Ваш столбец: Animals») on one line, the word and the title each in a span with the content language as `lang`
- **AND** in a browser test at 1280 CSS px the icon, the word "cat" and "Your column: Animals" of its row stand on one line
- **AND** a correct row has no "Right answer" line, the item result word is the only visible word of the result, and no row is a tab stop

#### Scenario: web-item-sort/R6-S2 A wrong word is marked and the right column is named
- **GIVEN** the same item answered `[["cat", "apple"], ["dog", "pear"]]` with the result `wrong`, `marks` `["correct", "wrong", "wrong", "correct"]` and `acceptedAnswers` `[["Animals"], ["Fruit"], ["Animals"], ["Fruit"]]`, and in a second run a content whose first title is blank, whose second title is `<b>y</b> $$z$$` and which has the word `<b>x</b>` in place of "cat", answered `[["<b>x</b>", "apple"], ["dog", "pear"]]` with `marks` `["correct", "wrong", "correct", "correct"]` and the right column of "apple" the second
- **WHEN** the result is shown, in `en` and in `ru`
- **THEN** in the first run, under "Not correct" («Неверно») the rows of "apple" and "dog" have the `wrong` icon, the hidden word and the lines "Right answer: Fruit" and "Right answer: Animals" («Правильный ответ: …»), and the rows of "cat" and "pear" have the `right` icon and no such line
- **AND** in the second run the blank title reads "Column 1" («Столбец 1») in "Your column: …"; the word `<b>x</b>` and the title `<b>y</b> $$z$$`, in "Your column: …" of "dog" and "pear" and in "Right answer: …" of "apple", stand as those characters with no `b` element and no formula; words and titles are plain text, never clamped (in a browser: R6-S8)
- **AND** the strings are the keys `items.sort.result.perWord`, `items.sort.result.yourColumn` and `items.sort.result.rightAnswer`

#### Scenario: web-item-sort/R6-S3 A partly placed stored answer has rows for the placed words only
- **GIVEN** the item of R6-S1 whose stored answer is `[null, ["apple"]]` with the result `wrong`, `marks` `["correct"]` and `acceptedAnswers` `[["Fruit"]]` (the backend accepts it, though "Send" does not send it), and in a second run `[[], []]` with `marks` `[]` and `acceptedAnswers` `[]` (a component test)
- **WHEN** the page is shown
- **THEN** the first run shows "apple" in "Fruit", the other words in the bank, "Not correct" and one row, for "apple"; no row and no mark exists for an unplaced word
- **AND** the second run shows every word in the bank and "Not correct" with no list of rows

#### Scenario: web-item-sort/R6-S4 After a result the View stays editable and a new send replaces the rows
- **GIVEN** the item of R6-S2 (its first run) shown with its result (a component test)
- **WHEN** the student takes "apple" and "dog" back, places each in its other column, and presses "Send"
- **THEN** before the send the rows, the marks and the item result do not change and the live region of the result is not written; "Send" has the same label and is enabled
- **AND** the `PUT` carries `[["cat", "dog"], ["pear", "apple"]]`, the old result block stays with `aria-busy="true"` while it is held, and when the re-read returns, the result and the rows are replaced together and the result word is announced again

#### Scenario: web-item-sort/R6-S5 Rows that do not line up are not drawn
- **GIVEN** the `AnswerResult` of `sort` over the content of R3-S1 and the answer `[["cat"], ["apple"]]`, `marks` of two `correct` and `acceptedAnswers` of two lists, each case changing only what it names (a unit test, one case per row): `marks` null; `marks` of one element; `marks` `["correct", 5]`; `acceptedAnswers` of three lists; `acceptedAnswers` `[["Animals"], "Fruit"]`; `answer` null; `answer` `"cat"` with `marks` and `acceptedAnswers` of three; `answer` `[["cat"], 5]` with two of each; `answer` `[["cat", 5], ["apple"]]` with three of each; `answer` `[["cat"], ["apple"], ["pear"]]`, three columns over two titles, with three of each; `answer`, `marks` and `acceptedAnswers` all null
- **WHEN** it is rendered for each case
- **THEN** it renders nothing and never throws, so the page shows the item result line alone
- **AND** with lists that line up it renders the rows, a `null` column counting no word

#### Scenario: web-item-sort/R6-S6 A reload shows the stored words in their columns and the result
- **GIVEN** a lesson with a sort item of R3-S1's content whose `GET .../answers` entry holds `answer` `[["dog"], ["cat", "apple"]]` with the result `wrong`, a second sort item with no entry, and `[]` in a second run (a component test); and in a browser test against the real backend the same lesson where the student has placed "dog" in "Animals" and "cat", "apple", "pear" in "Fruit" and pressed "Send"
- **WHEN** the page is shown
- **THEN** the first item shows "dog" in "Animals" and "cat" then "apple" in "Fruit", found by their text, "pear" in the bank, "Start again" enabled and its result block with the rows; nothing is announced and focus does not move
- **AND** the second item and the second run show every word in the bank and no result, and with the stored answers failing to load the View and "Send" are held as web-student-content R4-S14 says
- **AND** in the browser test, after a reload, the first item shows "dog" in "Animals", "cat", "apple", "pear" in "Fruit" in that order, "All words are placed.", "Start again" enabled and its result block with four rows, and the second item no result

#### Scenario: web-item-sort/R6-S7 A changed item shows the note, the words that still exist and no rows
- **GIVEN** a sort item answered `[["cat", "apple"], ["dog"]]` with `itemChanged` true, while the teacher has since removed "apple" and added "fig" (a component test), and in a second run an item answered over three columns `[["cat"], ["dog"], ["pear"]]` that now has two; and in a browser test against the real backend an item of R3-S1's content answered by "Send" as `[["cat", "apple"], ["dog", "pear"]]`, after which the teacher removes "apple" and adds "fig" through the API
- **WHEN** the page is shown, and in the first run the student places the loose words and sends
- **THEN** the neutral note "The teacher changed this item after your answer." (Russian «Учитель изменил этот элемент после вашего ответа.») stands above the item result line, with no rows; "cat" is in "Animals", "dog" in "Fruit", "apple" is shown nowhere and "fig" is in the bank with the other loose words
- **AND** the second run keeps "cat" and "dog" in the first two columns (matched by index) and has "pear" in the bank
- **AND** after the new send of the current item the rows are shown again
- **AND** the browser test shows the note and no rows, "cat" in "Animals", "dog" and "pear" in "Fruit", "fig" in the bank and "apple" nowhere

#### Scenario: web-item-sort/R6-S8 The rows fit a phone screen in English and Russian
- **GIVEN** a sort item of 10 columns and 50 words with a 100-letter word and a 100-letter title, every word sent in a wrong column, in `en` and in `ru` (a browser test against the real backend)
- **WHEN** the result is shown at 360 and 320 CSS px
- **THEN** the words, the lines "Your column: …" and "Right answer: …" wrap and are not clipped, the item result wraps whole, and the page has no horizontal scroll

#### Scenario: web-item-sort/R6-S9 The teacher's results page shows the same rows
- **GIVEN** a teacher's results page (web-course-students R6) over a sort item answered `[["apple"], ["cat"]]` with `marks` `["wrong", "wrong"]` and `acceptedAnswers` `[["Fruit"], ["Animals"]]`, a course whose content language cannot be read (`lang` is `''`) and in a second run `en`, UI language `en` (a component test)
- **WHEN** the page is shown
- **THEN** the item shows the result line "Not correct" and two rows, "apple" and "cat", with their "Your column: …" and "Right answer: …" lines, and no `View`
- **AND** with `lang` `''` no span carries a `lang` attribute, and in the second run the spans carry `en`

## MODIFIED Requirements

### Requirement: R1 The Sorting type, its draft and its row

The client SHALL register the item type `sort` ("Sorting into columns", short name "Sort") as the tenth registry entry, after Ordering in the picker group "Order and match". A new item opens as a draft (`initialPayload` is `null`, `draftPayload` is two empty columns) and the first Save creates it. `project` gives the student's shape, `outlineText` the column titles joined by " / ".

#### Scenario: web-item-sort/R1-S1 The sort entry
- **GIVEN** the application's registry, the UI language `en` and in a second run `ru` (unit tests of the entry)
- **WHEN** the entry of the code `sort` is read and its functions are called with the content language `"en"` and again with `"ru"`
- **THEN** it is the tenth entry of the registry (index 9), after Theory, gap fill, the list choice, Matching, Multiple choice, Number answer, Written answer, True or false and Ordering (web-item-reorder R1, the ninth, which stays so), and the picker lists it in the group "Order and match" after Ordering, because the picker takes its order from the catalogue; its names are the keys `items.types.sort.short`, `.full` and `.description` of the catalogue ("Sort", "Sorting into columns", "The student sorts words into columns."; «Группы», «Сортировка по столбцам», «Ученик раскладывает слова по столбцам.»), and its icon is `tSort`
- **AND** `initialPayload("en")` and `initialPayload("ru")` return `null`, and `draftPayload("en")` and `draftPayload("ru")` return `{"columns": [{"title": "", "words": []}, {"title": "", "words": []}]}`, a new object on each call (a new `columns` array, new column objects and new `words` arrays), whatever the content language is
- **AND** the entry has an `AnswerResult` and a `check` (R5, R6) and no `answerBody`, so the answer is sent as `{answer: value}`

#### Scenario: web-item-sort/R1-S2 `project` gives the student's shape, shuffles all words together and never shows the stored grouping
- **GIVEN** the `sort` entry (a unit test) and the payload `{"columns": [{"title": "Animals", "words": ["cat", "dog"]}, {"title": "Fruit", "words": ["apple", "pear"]}]}`, the same words in another arrangement (`apple`, `dog` under Animals and `cat`, `pear` under Fruit), a payload with one word only (`["cat"]` under Animals and no word under Fruit), a payload in which a word is repeated (`["cat", "dog", "cat"]` and `["pear"]`), a column whose words hold `null`, `5` and a blank string beside `"cat"`, a title that is `5` and a `null` column, a Russian payload `{"columns": [{"title": "Животные", "words": ["ёж", "еж", "Ёж", "кот"]}, {"title": "Фрукты", "words": ["яблоко", "ель"]}]}`, and the payloads `null`, `{"columns": "x"}` and `{}`
- **WHEN** `project` is called with each, twice with the first and with the Russian one
- **THEN** the first result is an object with the keys `titles` and `words` only: `titles` is `["Animals", "Fruit"]` in the stored order and `words` holds the four words in one list; no other key appears in its JSON, and no word-to-column mapping appears anywhere in it
- **AND** both calls with the first payload return equal results; the words of the result are the stored words (the words of all columns taken column by column) as a multiset, and for 2 or more words the result order is never equal to the stored order, whatever the arrangement: a shuffle that happens to equal the stored order is rotated by one place; the shuffle is made from the sorted words, so the same words in another arrangement give the same list unless that rotation applies
- **AND** for the Russian payload the result holds the six words as a multiset (`ёж`, `еж` and `Ёж` are three words: no case folding, no `ё` to `е` folding), two calls give equal results, the same words in another arrangement give the same list unless the rotation applies, and the sort the shuffle is seeded from is by UTF-16 units (`Ёж` U+0401 first, then `еж`, `ель`, `кот`, `яблоко`, and `ёж` U+0451 last, unlike a collation order), so the result is never equal to the stored order
- **AND** the preview's order may differ from the student's backend order (item-sort R1): the client does not copy the backend's generator, and the accepted result is only that the same words give the same shuffle in every call
- **AND** a word that is not a non-blank string is left out, a word repeated is kept once (the first), a title that is not a string reads `""`, a `null` column gives the title `""` and no word, so the titles keep one place for each stored column; `null`, `{"columns": "x"}` and `{}` give `{"titles": [], "words": []}` without throwing

#### Scenario: web-item-sort/R1-S3 `outlineText` gives the non-blank titles joined by " / " and never throws
- **GIVEN** the `sort` entry (a unit test) and the payloads: titles `Animals` and `Fruit`; titles `Animals`, an empty title and `Fruit`; titles `` (empty) and three spaces; titles `Animals` and `Fruit` and eight more titles `A3` to `A10` (ten columns); `{"columns": [null, {"title": "Fruit", "words": []}]}`; `{"columns": [{"title": 5}, {"title": "Fruit"}]}`; `{"columns": []}`; `null`; `{"columns": "x"}`; the Russian titles «Животные» and «Фрукты»; the titles «Ёж» and «ёж»
- **WHEN** `outlineText` is called with each
- **THEN** the results are "Animals / Fruit", "Animals / Fruit" (a blank title is skipped, with no separator left over), "" (no usable title, so the row shows the short name alone), "Animals / Fruit / A3 / A4 / A5 / A6 / A7 / A8 / A9 / A10", "Fruit" (a `null` column is skipped), "Fruit" (a title that is not a string counts as blank), "", "" and "", "Животные / Фрукты" and "Ёж / ёж" (the titles as stored: no case folding, no `ё` folding)
- **AND** the separator is a space, an ASCII slash and a space, a title is used as stored (blank is the whole of `items/isBlank.ts`: a no-break space is content), the result is never clamped or ended with an ellipsis, and the function never throws, since the rows call it for every item, a corrupt one too

#### Scenario: web-item-sort/R1-S4 The row shows the icon, the short name and the titles, wrapped
- **GIVEN** a part with a theory item "Hello, my name is Anna." and a sort item whose columns are titled "Animals that live in the forests and the mountains of the north" and "Fruit that grows on trees in the orchards and gardens of the south", at 80rem and wider and at 360 CSS px, UI language `en`, and in a second run `ru` with the titles «Животные, которые живут в лесах и горах на севере» and «Фрукты, которые растут на деревьях в садах на юге» (a browser test against the real backend); and, in a stubbed component run (a stubbed `GET`: states the backend refuses to store), a third sort item whose titles are all blank, a fourth whose payload is corrupt (`{"columns": 5}`), and an item whose titles are `<b>x</b>` and `**a**`
- **WHEN** the teacher opens the lesson page and chooses the sort row
- **THEN** the row has the muted icon `tSort` and the short name "Sort" (Russian «Группы») in the type column, which fits `--type-label-width` without breaking the word (web-content-items R13-S1), and the whole text of the row (the two titles joined by " / ") wrapped on as many lines as it needs, never clamped; in the stubbed run the rows of the all-blank and of the corrupt item show the short name alone
- **AND** in the stubbed run the row of the literal item shows `<b>x</b> / **a**` as characters, with no `b`, `strong` or `a` element made from them: the outline row, the View's column headings and its word buttons (R3-S1) show a title's or a word's text literally
- **AND** the accessible name of the row is "Sort, " followed by the whole text of the row, the selected row is marked as the other rows are, the editor heading of the item is "Sorting into columns" («Сортировка по столбцам»), and the page has no horizontal scroll at 360 CSS px

#### Scenario: web-item-sort/R1-S5 A pick of "Sorting into columns" opens the draft and the first Save creates the item, against the real backend
- **GIVEN** the real backend, a teacher with a course whose target language is `en`, a lesson with a part holding no item, and the picker open, at 1280 x 800 CSS px (`desktop-chromium`, the viewport height set by the test, so the picker panel does not scroll inside in either language and no assertion depends on it) and in a second and a third run at 360 CSS px (`phone-chrome` and `phone-safari`)
- **WHEN** the teacher activates the entry "Sorting into columns", types "Animals" in the "Column title" of column 1 and "cat" and "dog" on two lines in its words, types "Fruit" in the "Column title" of column 2 and "apple" in its words, and presses "Save" once
- **THEN** after the pick no request of any kind has been sent, the editor shows two columns with their titles and words empty, the counts "0 of 25 words", the counters "Columns: 2 of 10" and "Words in all columns: 0 of 50", "Up", "Down" and "Remove column" natively `disabled` where R2-S3 says, and the muted preview line "Appears here after you save the item." stands in place of the box (web-content-items R15-S1, R15-S2)
- **AND** at 1280 CSS px the part holds one row "Sort, Not saved yet" with `?item=new`; at 360 CSS px no draft row is shown, since the outline is not shown (R15-S3), and `?item=new` is in the address
- **AND** after the typing the counts read "2 of 25 words" and "1 of 25 words" and the counter "Words in all columns: 3 of 50"; after "Save" exactly one `POST` is sent with the body `{"type": "sort", "payload": {"columns": [{"title": "Animals", "words": ["cat", "dog"]}, {"title": "Fruit", "words": ["apple"]}]}}`, with no `title` key (R16-S1)
- **AND** the answer 201 gives the new id in the address, the note "Saved", the preview box with the View, and focus on the editor heading (R16-S2); at 1280 CSS px the part holds exactly one row "Sort, Animals / Fruit" with the new id, and at 360 CSS px the editor view stays (R16-S3)

#### Scenario: web-item-sort/R1-S6 Discarding an edited sort draft sends nothing, against the real backend
- **GIVEN** the draft of R1-S5 open and edited with a title and words in column 1, at 1280 CSS px and in two runs at 360 CSS px
- **WHEN** the teacher presses "Discard", and then "Discard changes"
- **THEN** "Discard changes?" is asked first (web-content-items R17-S2), and after "Discard changes" focus is on the part's "Add item" and the part holds no item: at 1280 CSS px the draft row is gone, at 360 CSS px the outline is shown (R17-S7) with no draft row
- **AND** no `POST` and no other request of the item was sent during the run

### Requirement: R3 The interactive view: pick a word, then put it in a column

The `View` SHALL show the words as native buttons in one bank, the columns as named groups with a count and a "Put here" button, and "Start again". A press on a bank word picks it, "Put here" places it, a press on a placed word takes it back, over its own state without `onAnswer` and controlled with it (R5). Focus goes to a named control after every action and one polite status says it. Columns stack on a phone and go two across from a container width of 28rem.

#### Scenario: web-item-sort/R3-S1 The view shows the bank, the columns with their count and "Put here", and "Start again", in this DOM order
- **GIVEN** a sort content `{"titles": ["Animals", "Fruit"], "words": ["pear", "cat", "apple", "dog"]}` (the words in the order the student receives them; a component test of the `View`), UI language `en`, content language `en`; in a second run the UI language `ru` with the titles «Животные» and «Фрукты» and the words «груша», «кот», «яблоко», «пёс»; in a third run the titles `<b>x</b>` and `**a**` with the words `$$a$$` and `[l](u)`; and in a fourth run the content of two columns with the words `["go", "go", "went"]`
- **WHEN** the `View` is shown with no `answer`, `onAnswer`, `disabled` or `errors` prop
- **THEN** at the top stands one muted `--text-small` line, not live, "Select a word, then select the column it belongs to. Select a placed word to take it back." (Russian «Выберите слово, затем столбец, в который оно относится. Чтобы вернуть слово, выберите его в столбце.»), and under it in this DOM order, which is the visual order: the bank, the columns and "Start again"
- **AND** the bank is a caption "Words to sort" («Слова для сортировки», `--text-small`, weight 600, muted) over an unordered list of the same name with one item per word, each holding a native `<button type="button">` named by the word's text and nothing else (no suffix, no key handler), in the received order: "pear", "cat", "apple", "dog"; every bank button carries `aria-pressed="false"`
- **AND** the columns follow in the stored order, each a `div` with `role="group"` named by the heading and the count line it holds (its accessible name is the title and the count line joined by one space, "Animals 0 words"; how a screen reader reads it is a live-check item), holding in this order a level-4 heading with the title (the content language as `lang`, wrapping), the muted `--text-small` count line "0 words" («0 слов»), the button "Put here" («Положить сюда») named "Put here: Animals" («Положить сюда: Животные»), natively `disabled` while nothing is picked, and, once the column holds a word, the list of the placed words (R3-S3); a column with no word renders no list, only the empty body of R3-S16
- **AND** then the quiet button "Start again" («Начать заново»), natively `disabled` while nothing is placed and never absent; the View has no heading of its own and the item title above it is the item's
- **AND** the words and titles are shown through the shared plain text component (wrapping anywhere), so in the third run the buttons' and headings' text nodes hold the characters `<b>x</b>`, `**a**`, `$$a$$` and `[l](u)` as text, with no `b`, `strong`, `a` or formula element made from them; in the fourth run (a content the backend never sends, since a word repeats) the two buttons named "go" are told apart by their slot, never by their text; the DOM holds no `data-*` attribute, no `correct` flag and no index that tells which column a word belongs to, and no live region besides the status of R3-S8
- **AND** the accessible names read the typed characters literally as well: in the third run the group's name is "<b>x</b> 0 words" and the button's name "Put here: <b>x</b>" (a name is text, never markup); the places a typed text appears and the literal run of each are listed in design.md "Places a typed text appears" (R1-S4 the row, R2-S14 the repeat line, R3-S1 the headings, the buttons and the names, R3-S8 the status)

#### Scenario: web-item-sort/R3-S2 A press on a bank word picks it, a second press cancels, and another word moves the pick
- **GIVEN** the `View` of R3-S1 (the first content), UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher presses "cat", then "cat" again, then "cat", then "dog"
- **THEN** after the first press "cat" has `aria-pressed="true"` and the look of R3-S12, every other bank word has `aria-pressed="false"`, every "Put here" is enabled, the word stays in the bank, "Start again" is still `disabled`, and focus stays on "cat"
- **AND** after the second press "cat" has `aria-pressed="false"` again, every "Put here" is `disabled` again and focus stays on "cat"
- **AND** after the fourth press "dog" has `aria-pressed="true"` and "cat" has `aria-pressed="false"` (the pick moves, nothing is placed), focus stays on "dog", and no request is sent, the page does not scroll by the View's own doing, and only the status of R3-S8 is announced

#### Scenario: web-item-sort/R3-S3 "Put here" places the picked word in its column, and focus goes to the word that took its place, per case
- **GIVEN** the `View` of R3-S1 (the first content, the bank "pear", "cat", "apple", "dog"), each case on a fresh copy, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher presses "cat" (a middle word of the bank) and then "Put here: Animals"; in another case "pear" (the first word) and then "Put here: Fruit"; in another case "dog" (the last word, with others remaining) and then "Put here: Animals"
- **THEN** after the first case "cat" is no longer in the bank ("pear", "apple", "dog" remain, in that order) and stands as a native button in the list of the column "Animals", whose count line reads "1 word" («1 слово»), "Put here: Animals" is `disabled` again (nothing is picked), "Start again" is enabled, and focus is on "apple" (the word that took the slot of the next one in the bank)
- **AND** after the second case focus is on "cat" (the next in the bank), and the word "pear" stands in "Fruit"
- **AND** after the third case focus is on "apple" (there is no next, so the previous in the bank), and in no case is focus on `<body>`, on the pressed "Put here" that has just been disabled, or on the word that has left the bank
- **AND** a word placed keeps the look of a word in its column, in the order of the placing (the second word placed in "Animals" stands after the first), the count line follows, no request is sent, and the other columns are unchanged

#### Scenario: web-item-sort/R3-S4 After the last bank word is placed focus goes to the word just placed, not to "Start again"
- **GIVEN** the `View` of R3-S1 with "pear", "cat" and "apple" placed, so that only "dog" is in the bank, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher presses "dog" and then "Put here: Animals"
- **THEN** the bank is empty and shows the muted line "All words are placed." («Все слова разложены.») in its place, "dog" stands in the column "Animals" and focus is on that word, never on `<body>` and never on "Start again"
- **AND** "Start again" is enabled and the status ends with "All words are placed." (R3-S8); a further press on the focused word takes "dog" back (R3-S5): the focus rule keeps one more Enter or Space from reaching "Start again" and clearing everything (design.md records the other option and why it was not chosen)

#### Scenario: web-item-sort/R3-S5 A press on a placed word takes it back, and focus goes by case
- **GIVEN** the `View` of R3-S1's shape over the titles "Animals" and "Fruit" and the six words `pear`, `cat`, `apple`, `dog`, `bird`, `fig`, with the words placed as: "Animals" holds "cat", "dog" and "bird" in that order, "Fruit" holds "apple", each case on a fresh copy, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher presses "dog" in the column "Animals" (a middle word); in another case "cat" (the first); in another case "bird" (the last); in another case "apple" in "Fruit" (the only word of its column)
- **THEN** after "dog" it is in the bank again (at its own place by the received order), the count line of "Animals" reads "2 words", the status reads "“dog” taken back. “Animals” has 2 words." and focus is on "bird" in the column (the next placed word of the same column)
- **AND** after "cat" focus is on "dog" in the column (the next), and after "bird" focus is on "dog" in the column (there is no next, so the previous)
- **AND** after "apple", the only word of "Fruit", the column shows its empty body (R3-S16), the count line reads "0 words" and focus is on "apple" in the bank (the word that has just returned), never on `<body>`, never on the "Put here" of "Fruit" and never on "Start again"
- **AND** a pending pick stays pending when a placed word is taken back (it is not cleared and not moved), and a take-back needs no pick

#### Scenario: web-item-sort/R3-S6 "Start again" clears every placement and the pick, and focus goes to the first bank word
- **GIVEN** the `View` of R3-S1 with "cat" placed in "Animals" and "apple" picked, and in a further run with all four words placed (the bank empty), UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher presses "Start again"
- **THEN** every column is empty again, the bank reads "pear", "cat", "apple", "dog" (every word back in the received order), nothing is picked (every `aria-pressed` is `false`), the status reads "Started again. 0 of 4 words placed." and focus is on "pear" in the bank (moved before the button is disabled), never on `<body>` and never on the disabled "Start again"
- **AND** "Start again" is `disabled` after the press, so it cannot clear twice, and the same holds in the further run with the empty bank (focus on the first bank word, the one that has returned first in the received order)

#### Scenario: web-item-sort/R3-S7 A word returns to its own place in the bank, and equal words are told apart by slot
- **GIVEN** the `View` of R3-S1 in its fourth run (the words `["go", "go", "went"]` and two columns), UI language `en` (a component test)
- **WHEN** the teacher places "went" in column 1, then places the second button named "go" (slot 2) in column 1, then takes back "went", then takes back "go"
- **THEN** after the two placements the bank reads one "go" (slot 1); after the take-back of "went" the bank reads "go", "went" ("went" returns to its own place, slot 3, after the word of slot 1), and after the take-back of the placed "go" (slot 2) the bank reads "go", "go", "went" (it returns before "went", by the received order)
- **AND** the state is kept by the word's slot in the received list, never by the text, so two equal texts never exchange places by themselves and no pick is lost or doubled

#### Scenario: web-item-sort/R3-S8 Every action is announced once by one polite status, with a repeated text said again
- **GIVEN** the `View` of R3-S1, in a second run `ru`, and in a third run the content of R3-S1's third run (the titles `<b>x</b>` and `**a**`, the words `$$a$$` and `[l](u)`) (a component test)
- **WHEN** the teacher presses "cat", then "cat" again, then "cat" and "Put here: Animals", then "cat" in "Animals" (take back), then places "pear" and "apple" in "Fruit" and "cat" and, last, "dog" in "Animals", then presses "Start again", and in a further run presses "cat" and then "dog"
- **THEN** the View holds exactly one visually hidden status (`role="status"`, polite, always rendered, empty at mount), written once per action with texts that quote the word and the column title (each at most 100 characters), in this order: "“cat” selected. Select a column to put it in.", "“cat” is no longer selected.", "“cat” selected. Select a column to put it in.", "“cat” put in “Animals”. It has 1 word.", "“cat” taken back. “Animals” has 0 words.", after the fourth placement a text of the form "“dog” put in “Animals”. It has 2 words. All words are placed." (the last placement), and "Started again. 0 of 4 words placed."; in the further run the second press writes the "selected" text of "dog" only (moving the pick writes no "no longer selected")
- **AND** in Russian the texts are «Выбрано слово «cat». Выберите столбец, в который его положить.», «Слово «cat» больше не выбрано.», «Слово «cat» помещено в столбец «Animals». В нём 1 слово.», «Слово «cat» возвращено. В столбце «Animals» 0 слов.», «… Все слова разложены.» and «Начато заново. Разложено 0 из 4 слов.» (a draft no Russian speaker has read); the numbers go through `Intl.NumberFormat`
- **AND** the writer is the one the editors use: a text equal to the current text is written with one no-break space (U+00A0) after it so a screen reader says it again, proven by a unit test of the writer and by a real case of the View in R3-S14 (a plain sequence of presses seldom repeats a text, but a change of the received words drops the placements and keeps the status text, so the same text can follow)
- **AND** in the third run the press of `$$a$$` and "Put here: <b>x</b>" writes the status “$$a$$” put in “<b>x</b>”. It has 1 word., with the typed characters as text in one text node and no element made from them
- **AND** the status is not read at mount, and the visible instruction line is not live

#### Scenario: web-item-sort/R3-S9 The count of a column follows its words and is said with the right plural form in both languages
- **GIVEN** the `View` of R3-S1 over a content of one column titled "Animals" and one titled "Fruit" with 22 words in all, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** 0, 1, 2, 5, 11 and 21 words are in the column "Animals" in turn (placed and taken back)
- **THEN** the count line reads "0 words", "1 word", "2 words", "5 words", "11 words", "21 words" and in Russian «0 слов», «1 слово», «2 слова», «5 слов», «11 слов», «21 слово»; the number and its noun are joined by one no-break space (U+00A0), proven by character code, and the number goes through `Intl.NumberFormat`
- **AND** the accessible name of the group is the title and the count line joined by one space ("Animals 2 words"), so a screen reader that reads a group's name says the count when the group is entered; the count line is no live region, and the status of R3-S8 says the count after a placement and a take-back

#### Scenario: web-item-sort/R3-S10 The columns stack on a phone and go two across from 28rem of the View's own width, never three
- **GIVEN** a sort content of ten columns with five words each, in the preview box at 360 CSS px (box 312), and on `desktop-chromium` at 1280 (tree shown, box 527; tree hidden, 616), 1440 (tree shown, 616; tree hidden, 427.5), 1600 (tree shown, 395.5; tree hidden, 507.5) and 1920 (tree shown, 555.5; tree hidden, 667.5) CSS px, on the lesson preview page at 1280 CSS px (its width is not measured: it is read from the DOM, informational only), and on the student page at 360 and 1280 CSS px (item column 336 and 640), in `en` and in `ru` (a browser test); for information the View measured 342 at 390 CSS px (Safari) and 364 at 412, and the student item column 366 at 390 and 388 at 412, so every phone container is stacked
- **WHEN** the `View` is shown, with the whole bank, and again with a part of the words placed
- **THEN** the View is its own container (`container-type: inline-size` on its host, not the editor pane, since a bare container query would resolve to the pane, 711 against the View's 616 at 1440 with the tree shown), and its columns are stacked (one column, each column's box below the one before it by the gap) when the View is narrower than 28rem (448 CSS px): the preview box at 360 (312), 1440 with the tree hidden (427.5), 1600 with the tree shown (395.5) and the student item column at 360 (336)
- **AND** from 28rem the columns go two across in rows, the first and second columns on one row (their tops equal, their left edges differing, their widths equal) and the third below them, and so on row by row: the preview box at 1280 (527 and, tree hidden, 616), 1440 (616), 1600 (tree hidden, 507.5), 1920 (555.5 and, tree hidden, 667.5), the student page at 1280 (640) and the lesson preview page at 1280 (its width read from the DOM, no number asserted: two across when it is 28rem or wider, stacked below); a third column never stands on the row of the first two, whatever the width, and ten columns wrap in five rows of two
- **AND** columns are `--space-block` apart in a row and between rows, the DOM order is the visual order (row by row, left to right), no column overlaps another or leaves the container, and no scenario asserts a measured width as an edge: the nearest measured width to 28rem is 427.5, 20.5 CSS px below it, so no scenario is at an edge, and the arithmetic widths of two columns at 640 and 667.5 (about 314 and 328) are information only
- **AND** the editor has no such query (R2-S2), the rule is the same in `ru`, and no column box has a horizontal scroll

#### Scenario: web-item-sort/R3-S11 Words and titles wrap by a rule read from the DOM, touch targets stay large, and nothing overflows
- **GIVEN** a sort content with twelve short words in two columns, a word of 100 letters with no space, a column title of 100 letters with no space, in the preview box at 360 CSS px (box 312), and on `desktop-chromium` at 1280 (box 527), 1440 (box 616), 1440 (tree hidden, 427.5), 1600 (395.5) and 1920 (555.5) CSS px, on the lesson preview page at 1280 CSS px, and on the student page at 360 and 1280 CSS px, in `en` and in `ru` (a browser test)
- **WHEN** the `View` is shown, with the whole bank, and again with a part of the words placed
- **THEN** in every run the bank and the placed words of a column are wrapping rows of content-sized buttons: buttons on one line are `--space-inline` apart, buttons on different lines are at least that far apart vertically, no button overlaps or touches another, and every button's right edge is inside the content box of its list
- **AND** every word button, every "Put here" and "Start again" is at least `--control-height` high (40 CSS px with a fine pointer, 44 with a touch pointer, also for a wrapped text of several lines); the word of 100 letters wraps inside its own button and the title of 100 letters inside its heading (the text wraps anywhere, is never clamped and never wider than its box), and no list, no column and no page has a horizontal scroll (at 360 CSS px too, web-client R7)
- **AND** an empty column keeps the height of one word row, so the first placement moves no column or control below it; the bank keeps the height of one word row when it is empty; no scenario asserts the number of lines or of buttons per line, and none asserts how the preview box (312 at 360) wraps against the student column (336), which differ

#### Scenario: web-item-sort/R3-S12 The look of the words, the picked word, "Put here" and the columns
- **GIVEN** the `View` of R3-S1 in the preview at 1280 CSS px with one word placed and another picked (a browser test with computed styles)
- **WHEN** the buttons are measured, one is hovered with a pointer, one is focused with the keyboard and one is pressed
- **THEN** an idle word button has the `--color-surface` fill, a `--border-width` `--color-control-border` border, the radius `--radius`, `--text-reading`, the text colour `--color-text`, a minimum height of `--control-height`, `--space-group` padding and `touch-action: manipulation`, the look of the matching items (web-item-matching R3) and of a placed word alike; a column box has the `--color-surface` fill, a `--border-width` `--color-divider` edge, the radius `--radius` and `--space-group` padding
- **AND** the picked word has `aria-pressed="true"`, the `--color-accent-subtle` fill and a `--border-width-strong` `--color-accent` edge with the padding compensated so its size does not change (the look of the picked matching item: never colour alone, the edge and the `aria-pressed`), and no other bank word has it
- **AND** under a pointer the border of a word button is `--color-text-muted` (only under `@media (hover: hover)`), the keyboard focus ring (2px with the offset of 2px) is complete, lies in the gap and never touches a neighbouring button, a pressed button shifts no layout, and the colour changes are not animated under `prefers-reduced-motion`
- **AND** "Put here" has the secondary button look, full width of its column; while nothing is picked it is natively `disabled` with the disabled opacity and `cursor: not-allowed`, and while a word is picked it is enabled at full opacity; "Start again" has the quiet button look with the word only (no icon), natively `disabled` while nothing is placed, enabled otherwise

#### Scenario: web-item-sort/R3-S13 The keys are the browser's: Enter and Space on a button, and the tab order is the DOM order
- **GIVEN** a browser test on Linux Chromium at 1280 CSS px on `desktop-chromium` (the key run is skipped with `test.skip` on `phone-chrome` and `phone-safari` and on any WebKit run) over the `View` of R3-S1 in the preview, UI language `en`
- **WHEN** the teacher puts focus on the last enabled control before the preview (a footer control) and presses Tab, then presses Enter on "pear", then four Tabs ("cat", "apple", "dog", "Put here: Animals") and Enter, then three Tabs ("apple", "dog" and the placed "pear": "Put here: Animals" is disabled now and skipped) and Space, then presses Escape
- **THEN** the Tab order is the DOM order: the bank words, then per column its "Put here" and its placed words, then "Start again"; the first Tab from the last footer control reaches "pear" (the footer controls stand between the editor and the preview in the DOM)
- **AND** Enter on "pear" picks it, the next Tab moves to the next bank word and not to a column, Enter on "Put here: Animals" places the picked word and focus moves as R3-S3 says, Space on the placed word takes it back as a click does, and Space and Enter act as the native button's keys on every control
- **AND** Escape does nothing of the page's (no dialog, no request, no submit, since the preview is outside the editor form), and the page has no key handler of its own on the buttons

#### Scenario: web-item-sort/R3-S14 The state is kept by slot while the received words are unchanged, and without `onAnswer` the other controlled props are ignored
- **GIVEN** the `View` of R3-S1 with "cat" placed in "Animals" and "apple" picked, then rendered again with a title changed, then with a third column added, then with the second column removed, then with the text of one word changed, then with the same words in another order, then with `answer`, `disabled` and `errors` props given and no `onAnswer` (a component test)
- **WHEN** the content changes as said, and a word is pressed in the last run
- **THEN** after the title change the placement and the pick stay; after the third column is added they stay; after the second column is removed the placements into it are dropped (the words return to the bank) and the others stay; after the change of a word's text or order (the list of received words changed, so a slot no longer names the same word) every placement and the pick are dropped, and re-rendering with an equal content changes nothing
- **AND** with `answer`, `disabled` and `errors` given and no `onAnswer` the `View` works on its own state: a press changes the placements, `disabled` does not disable the buttons and `errors` marks nothing; with `onAnswer` it is controlled by the answer frame (R5)
- **AND** in a further run with "cat" picked (the status reads “cat” selected. Select a column to put it in.) and then the text of one other word changed, the pick and the placements are dropped and the status keeps its text; picking "cat" again writes the equal text with one no-break space (U+00A0) after it, so a screen reader says it again
- **AND** a focus move that follows a pointer press (a tap) is made with `preventScroll`, so the page does not jump when the focus target is below the fold of a phone (proven by a component test over the `focus` call; the key presses move focus as the browser does)

#### Scenario: web-item-sort/R3-S15 Content with no usable column or word shows the muted line, a blank title reads "Column n", and a corrupt shape never throws
- **GIVEN** the `View` (a component test), UI language `en`, over: `{"titles": [], "words": []}`; `{}`; `null`; one title and two words; two titles and no word; the titles `Animals` and an empty title with the words `cat`, `dog`; the titles `5`, `null` and `Fruit` with the words `cat`, `dog`; the titles `Animals` and `Fruit` with the words `null`, `5`, a blank string and `cat`; `{"titles": "x", "words": "y"}`
- **WHEN** it is shown
- **THEN** the first five show the muted line `items.editor.preview.empty` and no bank, group or button (fewer than 2 titles or no word is no usable content), the sixth shows two columns, the second headed "Column 2" («Столбец 2») with the group name "Column 2 0 words" (a blank title reads "Column n" in the preview, so the column count never jumps while the teacher types), the seventh shows the headings "Column 1", "Column 2" and "Fruit" in the stored places, the eighth shows only the word `cat` in the bank, and the ninth shows the muted line
- **AND** no case throws, and the `View` never changes the received order of the words

#### Scenario: web-item-sort/R3-S16 An empty bank has a text, an empty column keeps the height of a word row
- **GIVEN** the `View` of R3-S1 (the first content), UI language `en`, and in a second run `ru` (a component test and a browser test for the heights)
- **WHEN** the `View` is shown idle, then "cat" is picked and placed in "Animals", then all words are placed
- **THEN** idle, each empty column shows its title, the count line "0 words", the disabled "Put here" and a body of the height of one word row (the height of one word button, at least `--control-height`), with no text beyond the count line; the first placement into a column moves no control below it
- **AND** when the bank is empty it shows the muted line "All words are placed." at the height of one word row, so "Start again" and the columns do not move up into its place and a quick second press cannot land on them

### Requirement: R4 The picker, the preview and the pages

The picker SHALL list "Sorting into columns" after "Ordering" in the group "Order and match". The "How students see it" box and the lesson preview page SHALL show the `View` over its own state: nothing is sent, and the picks are lost on Discard and on another item. On the student page the `View` sits in the answer frame, with "Send" (R5, R6).

#### Scenario: web-item-sort/R4-S1 The picker lists "Sorting into columns" after "Ordering" in the group "Order and match"
- **GIVEN** the lesson page with the application's registry, at 80rem and wider (a viewport of 1280 x 800 set by the test, so no assertion depends on the panel's inner scroll) and at 360 CSS px, UI language `en`, and in a second run `ru` (a browser test and a component test over the registry); for information the picker panel with ten entries measured 699.1 CSS px high in `en` and 735.5 in `ru` at 320 CSS px wide, so in `ru` at 1280 x 720 (704 usable) it scrolls inside by the rule of web-content-items R2-S4
- **WHEN** the teacher presses "Add item"
- **THEN** the group "Order and match" («Порядок и соответствие») lists "Sorting into columns" (600, with the muted line "The student sorts words into columns.", Russian «Сортировка по столбцам» with «Ученик раскладывает слова по столбцам.») after "Ordering", each a native button with its type icon, `tSort` for "Sorting into columns"; the groups before it and their entries are as web-content-items R2-S2 says, "Questions" with its four entries
- **AND** at 360 CSS px the inline panel has no horizontal scroll and no clipped name or description in either language, and a pick of "Sorting into columns" opens the draft of R1-S5 and sends nothing
- **AND** the Tab order through the picker is that of web-content-items R2-S20, the last entry being "Sorting into columns"

#### Scenario: web-item-sort/R4-S2 The preview follows the typed columns and keeps the placements while the words are unchanged
- **GIVEN** a selected sort item with the columns of R2-S1, in the editor at 80rem and wider (a component test, the preview delay passed), with "cat" placed in the first column in the preview
- **WHEN** the teacher types in the title of column 1, then adds a word to column 2, then presses "Add column", then places a word in the preview, then presses "Down: Column 1", then clears the title of column 2, and then clears the words of every column
- **THEN** after the preview delay the preview shows the current columns as `project` gives them (R1-S2): the title change keeps the placement (the received words are unchanged), the added word drops every placement (the received list changed, R3-S14), the added column keeps the new placement (the words are unchanged), "Down" swaps the headings and a placement stays at its column's index, a blank title reads "Column 2" («Столбец 2»), and the cleared words leave no usable content, so the preview shows the muted line of R3-S15
- **AND** the preview never shows the stored grouping as a word-to-column mapping: it holds the words in one bank (R1-S2), with no result, no mark and no Send; the shuffle of the preview may differ from the student's

#### Scenario: web-item-sort/R4-S3 The preview of an empty or incomplete item and the resets
- **GIVEN** a selected sort item whose columns are `{"", []}` and `{"", []}` (the texts cleared by the teacher), in a second run two titled columns with one word, and in a third run a draft with whatever is typed
- **WHEN** the preview is shown
- **THEN** the first run shows the muted line "The text appears here as students will see it." («Здесь появится текст так, как его увидят ученики.») in the box and no group, the second shows the bank of one word and the two columns, and the preview of a draft shows the muted line of web-content-items R15-S2 and no box, whatever is typed
- **AND** in further runs with a word placed, the placement is cleared by a confirmed "Discard changes", by "Load saved version" (web-content-items R8-S17) and by opening another item, including another sort item: the preview is keyed by the item id and its resets, as the preview of a gap-fill item is (web-content-items R11-S3)

#### Scenario: web-item-sort/R4-S4 The lesson preview page shows the columns and sends nothing
- **GIVEN** a lesson with a sort item of three columns, a theory item and a log of every request the page makes, the lesson preview page (web-content-items R21, R22) at 1280 CSS px and at 360 CSS px, UI language `en`
- **WHEN** the page is shown and the teacher picks a word, places it, takes it back, places two words and presses "Start again"
- **THEN** the item shows its title when it has one, the instruction line, the bank and the columns with their count, "Put here" and "Start again" in the reading column, the words in the order `project` gives them, and the page mounts the `View` for this type where it showed "This item cannot be shown yet." before
- **AND** no request is sent for the presses, nothing but the hidden status of R3-S8 is announced, there is no form and no button of the item besides the word buttons, "Put here" and "Start again", and the DOM holds no `data-*` attribute that tells which column a word belongs to

#### Scenario: web-item-sort/R4-S5 A student sees the answer form with the View and Send
- **GIVEN** the application's registry and a student's lesson page holding a sort item (its `content` the student's shape `{"titles": [...], "words": [...]}` as the backend gives it, the words already sorted and shuffled), a theory item and an item of an unregistered type, in a component test over a stubbed lesson in `en` and in `ru` with no stored answer, and a browser test at 360 CSS px (the phone projects set the viewport to 360) and at 1280 CSS px (the item column measured by the sort change: 336 CSS px at 360 and 640 at 1280)
- **WHEN** the page is shown and the student picks, places and takes back words
- **THEN** the sort item is one form holding the instruction line, its words in exactly the order received (the `View` never shuffles or sorts them), the columns in the order of the titles with their count and "Put here", "Start again" and one "Send" button (web-student-content R4-S1), since its entry has an `AnswerResult`; the placements are shown in the columns, and no request is sent for them
- **AND** at 360 CSS px the columns are stacked and at 1280 CSS px two across (R3-S10), the wrap follows the rule of R3-S11 read from the DOM in the run, with no horizontal scroll, and no scenario asserts a wrap count
- **AND** the preview boxes and the lesson preview page keep their local `View` with no Send (R4-S2 to R4-S4); the line "This item cannot be shown yet." is not shown for this type, the unregistered item keeps its muted line and the theory item is shown as usual
