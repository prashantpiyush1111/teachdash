## MODIFIED Requirements

### Requirement: R1 The Ordering type, its draft and its row

The client SHALL register the item type `reorder` ("Ordering", short name "Order") as the ninth registry entry, after Matching in the picker group "Order and match". A new item opens as a draft (`initialPayload` is `null`, `draftPayload` is `{mode: "words", entries: [{units: []}]}`) and the first Save creates it. `project` gives the student's shape with each entry's units shuffled, `outlineText` the first entry's units joined.

#### Scenario: web-item-reorder/R1-S1 The reorder entry
- **GIVEN** the application's registry, the UI language `en` and in a second run `ru` (unit tests of the entry)
- **WHEN** the entry of the code `reorder` is read and its functions are called with the content language `"en"` and again with `"ru"`
- **THEN** it is the ninth entry of the registry (index 8), after Theory, gap fill, the list choice, Matching, Multiple choice, Number answer, Written answer (web-item-free-text R1, the seventh entry, which stays so) and True or false (web-item-true-false R1, the eighth), and the picker lists it in the group "Order and match" after Matching, because the picker takes its order from the catalogue; its names are the keys `items.types.reorder.short`, `.full` and `.description` of the catalogue ("Order", "Ordering", "The student puts words, sentences or letters in order."; «Порядок», «Расстановка по порядку», «Ученик расставляет слова, предложения или буквы по порядку.»), and its icon is `tReorder`
- **AND** `initialPayload("en")` and `initialPayload("ru")` return `null`, and `draftPayload("en")` and `draftPayload("ru")` return `{"mode": "words", "entries": [{"units": []}]}`, a new object on each call (and a new `entries` array and `units` array), whatever the content language is
- **AND** the entry has no `AnswerResult` and no `answerBody`: the student's answer and its result are the issue #537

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

### Requirement: R4 The picker, the preview and the pages

The picker SHALL list "Ordering" after "Matching" in the group "Order and match". The "How students see it" box, the lesson preview page and the student lesson page SHALL show the `View` over its own state: nothing is sent, and the picks are lost on Discard and on another item. The student page has no "Send" button until #537.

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
- **THEN** each reorder item shows its units in exactly the order received (the `View` never shuffles or sorts them), the line, the hint and "Start again", and no "Send" button, since its entry has no `AnswerResult` (web-student-content R3-S3); the picks are shown in the line, and no request is sent for them
- **AND** the wrap follows the rule of R3-S11 read from the DOM in the run, with no horizontal scroll, and no scenario asserts a wrap count
- **AND** this is the state the issue accepts until #537 adds the answer frame, the controlled mode and `AnswerResult`: the line "This item cannot be shown yet." is no longer shown for this type, the unregistered item keeps its muted line and the theory item is shown as usual
