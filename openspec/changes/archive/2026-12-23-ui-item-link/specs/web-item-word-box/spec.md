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
- **GIVEN** the real backend, a teacher with a course whose target language is `en`, a lesson with a part holding no item, and the picker open, at 1280 CSS px wide (`desktop-chromium`, the viewport height set by the test; the picker panel may scroll inside and no assertion depends on it) and in a second and a third run at 360 CSS px (`phone-chrome` and `phone-safari`)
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

### Requirement: R4 The picker, the preview and the pages

The picker SHALL list "Gap fill with a word box" after "List choice" in the group "Gaps". The "How students see it" box and the lesson preview page SHALL show the `View` over its own state: nothing is sent, and the picks are lost on Discard and on another item. On the student page the `View` sits in the answer frame, with "Send" (R5, R6).

#### Scenario: web-item-word-box/R4-S1 The picker lists "Gap fill with a word box" after "List choice" in the group "Gaps"
- **GIVEN** the lesson page with the application's registry, at 80rem and wider (a viewport height set by the test, high enough that the panel does not scroll inside in either language; no assertion depends on the number) and at 360 CSS px, UI language `en`, and in a second run `ru` (a browser test and a component test over the registry); for information the picker panel with eleven entries measured 765.9 CSS px high in `en` and 802.2 in `ru` at 320 CSS px wide, the word-box row 66.8, so at 1280 x 720 (704 usable) the panel scrolls inside by the rule of web-content-items R2-S4 in both languages, and the entries added since, "Video" and "Link", only add to it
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
