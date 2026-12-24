# Spec Delta

## MODIFIED Requirements

### Requirement: R1 Items in a part, selection and the editor pane

The lesson page SHALL show each part's items as rows under its head with the part's item count beside its name, keep the selected item in the address as `?item=<id>` (`new` for an open draft, R15), and from 64rem show an editor pane with the item's head and, for a registered type, its editor (R7, R8). A row is one button with no button inside, showing the type's short name and outline text (R7), wrapping and never truncated; an open draft is one more row, last in its part.

#### Scenario: web-content-items/R1-S1 Each part lists its items as rows
- **GIVEN** the lesson "Greetings" with the parts "Vocabulary" (items "Hello, my name is Anna." and "Goodbye!", both theory) and "Dialogues" (no items), and the course language `en`
- **WHEN** the teacher opens the lesson page at 80rem and wider
- **THEN** under the head of "Vocabulary" a list named "Items in “Vocabulary”" holds two rows in the order returned, each a `button` with the type icon, the short type name "Theory" and the item text, and the accessible name "Theory, " followed by the text
- **AND** no row contains a button, and each row is one tab stop
- **AND** one items request per part is sent

#### Scenario: web-content-items/R1-S2 The part head shows the item count beside the name
- **GIVEN** the parts "Vocabulary" with 12 items, "Dialogues" with 1 item and "Quiz" with none, and in a second run the UI language `ru`
- **WHEN** the teacher opens the lesson page
- **THEN** each head shows its count as muted plain text beside the name, in a sibling of the `h2`, so the heading's text is still the part title: "12 items", "1 item" and "0 items" (the space between the number and the word is U+00A0 in both languages, as in the existing count strings)
- **AND** in Russian the counts read «12 элементов», «1 элемент» and «0 элементов», and 2 reads «2 элемента»
- **AND** the count is not a live region and the head shows no badge

#### Scenario: web-content-items/R1-S3 A row shows the first non-blank line and wraps it
- **GIVEN** a part with an item whose text is "\n\nЙогурт и ёмкость: Съешьте ещё этих мягких французских булок\nSecond line" and an item whose text is one 200-letter Cyrillic word, at 360 CSS px and at 80rem and wider
- **WHEN** the teacher opens the lesson page
- **THEN** the first row shows only "Йогурт и ёмкость: Съешьте ещё этих мягких французских булок", shown as written (no Markdown) and wrapped over as many lines as it needs, never clamped or ended with an ellipsis, and the icon and the type name sit on its first line
- **AND** the second row shows the whole 200-letter word wrapped, and the page has no horizontal scroll at 360 CSS px

#### Scenario: web-content-items/R1-S4 An item of another type is shown as "Other"
- **GIVEN** a part whose items include one of the type `unregistered-type` (a code with no registry entry), and in a second run the UI language `ru`
- **WHEN** the teacher opens the lesson page
- **THEN** the row has an empty icon slot and the short type name "Other" («Другое»), and no text line when its payload holds no `text`
- **AND** choosing it opens the editor with the heading "Other item" («Другой элемент») and no body: no sunken box is drawn, since an empty box could pass for an input, and the pane shows the head alone

#### Scenario: web-content-items/R1-S5 A part whose items are loading shows "Loading…"
- **GIVEN** the items request of "Vocabulary" is held and the one of "Dialogues" answers
- **WHEN** the teacher opens the lesson page
- **THEN** the body of "Vocabulary" shows the muted text "Loading…" with `aria-busy="true"` and no rows, no count and no "Add item" button, and its head shows its actions
- **AND** "Dialogues" shows its rows and its count at once, and the page is not disabled as a whole

#### Scenario: web-content-items/R1-S6 A part whose items could not be loaded can retry
- **GIVEN** the items request of "Vocabulary" fails with a server error and the one of "Dialogues" answers
- **WHEN** the teacher opens the lesson page, and then presses "Try again" after the backend recovers
- **THEN** the body of "Vocabulary" shows an alert "The items could not be loaded." (Russian «Не удалось загрузить элементы.») with a secondary "Try again" button, no rows, no count and no "Add item", and its head shows its actions
- **AND** "Dialogues" is unaffected
- **AND** after "Try again" the rows, the count and "Add item" of "Vocabulary" are shown, and when focus was on "Try again" and was not moved to another control while the request ran, it moves to that part's "Add item"
- **AND** in a further run the teacher moves focus from "Try again" to a row of "Dialogues" while the retried request is held: after it answers, focus stays on that row

#### Scenario: web-content-items/R1-S7 An empty part shows its text and "Add item"
- **GIVEN** the items request of "Dialogues" answers an empty list
- **WHEN** the teacher opens the lesson page
- **THEN** the part shows the text "No items yet. Use the button below to add the first one." (Russian «Элементов пока нет. Добавьте первый элемент кнопкой ниже.») and then the quiet button "Add item", with no list
- **AND** its count reads "0 items" and its head shows its actions

#### Scenario: web-content-items/R1-S8 A row in its default state
- **GIVEN** a part with three items and no item selected
- **WHEN** the teacher opens the lesson page at 80rem and wider
- **THEN** each row has the surface fill, a divider edge and no `aria-current`, the rows are the same distance apart, and the type names line up in one column

#### Scenario: web-content-items/R1-S9 A row under the pointer turns sunken
- **GIVEN** a device that can hover and a row that is not selected
- **WHEN** the pointer is over the row
- **THEN** its fill is the sunken surface, and the selected row's fill does not change on hover (R1-S11)

#### Scenario: web-content-items/R1-S10 A row being pressed shows the pressed fill
- **GIVEN** a row that is not selected
- **WHEN** the mouse button is held down on it
- **THEN** its fill is the neutral background colour, and after the button is released off the row (a release on the row chooses it, R1-S15) the row shows the hover fill again when hovered

#### Scenario: web-content-items/R1-S11 The selected row at 64rem and wider
- **GIVEN** the lesson page at 64rem and wider with a row selected
- **WHEN** the page is shown
- **THEN** that row alone has `aria-current="true"`, the accent-subtle fill, a 3px accent bar over its left edge and an accent type icon
- **AND** no other row has any of these

#### Scenario: web-content-items/R1-S12 A focused row shows the focus ring
- **GIVEN** a row that is not selected
- **WHEN** it receives keyboard focus
- **THEN** it shows the outer focus ring (`:focus-visible`), clear of the row's edge
- **AND** the ring reaches out 4px and the rows are `--space-inline` (8px) apart, so the ring clears the neighbouring row by 4px and touches nothing

#### Scenario: web-content-items/R1-S13 A focused selected row keeps its ring clear of the bar
- **GIVEN** the selected row at 64rem and wider
- **WHEN** it receives keyboard focus
- **THEN** the outer ring is shown beside the 3px bar without covering it, and the fill is unchanged

#### Scenario: web-content-items/R1-S14 Phones have no selected row
- **GIVEN** the lesson page at 360 CSS px, an item chosen and then the back button pressed (R1-S25)
- **WHEN** the outline is shown again
- **THEN** no row has `aria-current`, the accent-subtle fill, the bar or an accent icon, and no row has a hover fill

#### Scenario: web-content-items/R1-S15 Choosing a row at 64rem and wider selects it and keeps focus
- **GIVEN** the lesson page at 80rem and wider with no item selected, and the address `/teacher/courses/c1/lessons/l1`
- **WHEN** the teacher activates a row with a click, and in a second run with Enter, and in a third run with Space
- **THEN** in every run the address gets `?item=` and the item's id by replacing the history entry (the history length does not grow), the row is selected (R1-S11) and the editor pane shows the item (R1-S19)
- **AND** focus is on the row: the page focuses it after the activation (programmatic, so a click shows no ring and is not a keyboard focus source for web-content-structure/R9-S23), because Safari and Firefox on macOS do not focus a clicked button

#### Scenario: web-content-items/R1-S16 A deep link selects the item after the items load
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=i2`, where `i2` is an item of "Dialogues", and the items request of "Dialogues" is held
- **WHEN** the teacher opens the page at 80rem and wider, and then the request answers
- **THEN** while held (the id is found in no loaded part and a part is loading), the editor pane shows the muted text "Loading…" and no head
- **AND** once answered, the row is selected and the editor pane shows its head and body

#### Scenario: web-content-items/R1-S17 An unknown item id is dropped
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=nope`, in a second run an id that belongs to another lesson, and every items request has answered
- **WHEN** the page is shown at 80rem and wider
- **THEN** the search string is removed by replacing the history entry, no row is selected and the editor pane shows the prompt of R1-S18, with no message
- **AND** while the items of any part are still loading or have failed, the id is kept in the address, since it may belong to that part

#### Scenario: web-content-items/R1-S18 With no selection the editor pane shows a prompt
- **GIVEN** the lesson page at 64rem and wider with no item selected
- **WHEN** the page is shown
- **THEN** the editor pane shows the muted text "Select an item to open it here." (Russian «Выберите элемент в списке, чтобы открыть его здесь.») at the top of the pane, not centred, and no head
- **AND** the pane has the surface fill and a divider on its left edge

#### Scenario: web-content-items/R1-S19 A selected item shows its head and its text read-only
- **GIVEN** the second of three theory items of "Vocabulary", untitled, with the text "Hello, my name is Anna.", selected at 80rem and wider, in a course whose language is `en`
- **WHEN** the editor pane is shown
- **THEN** the head shows the muted type icon, the heading (`h2`, `tabindex="-1"`) "Theory", and the muted line "Item 2 of 3 in “Vocabulary”" (Russian «Элемент 2 из 3 в части «Лексика»»)
- **AND** below the head, in this order, the pane shows the empty field "Title (optional)", the Theory editor (web-content-items/R7) whose textarea "Text" holds "Hello, my name is Anna.", the footer of web-content-items/R8 with "Save", "Discard" and the note "Saved", and the heading "How students see it" (`h3`) over a read-only sunken box that shows the text through the shared content renderer with `lang="en"` and headings placed from level 4
- **AND** the head, the form and the box are laid out as R3-S27 and R3-S31 say for the editor's width
- **AND** the pane is named "Item" and its Up, Down and Delete buttons are specified in web-content-items/R3

#### Scenario: web-content-items/R1-S20 An item with no title is headed by its type name
- **GIVEN** an item whose `title` is null, of the type `theory`, and in a second run of an unknown type, UI language `en`, and in a third run `ru`
- **WHEN** it is selected
- **THEN** the heading reads "Theory" in the first run, "Other item" in the second and «Теория» in the third, and the same string is the name used in the button names and the delete dialog

#### Scenario: web-content-items/R1-S21 A long title wraps and is never truncated
- **GIVEN** an item with a 200-letter Cyrillic title and in a second run a 40-letter word with no spaces, at 80rem and wider
- **WHEN** the item is selected
- **THEN** the heading wraps over as many lines as it needs, the position line follows below it, and neither is truncated or ended with an ellipsis
- **AND** the editor head has no horizontal scroll, and the placement of the buttons is R3-S1 or R3-S2 by the width

#### Scenario: web-content-items/R1-S22 The item text is shown in the course language and as safe content
- **GIVEN** the UI language `en` and a theory item whose text holds `**bold**` and a formula, in a course with the instruction language `ru` and the target language `en`; in a second run a course with the instruction language `ru` and no target language; in a third run the UI language `ru` and the course request failed
- **WHEN** the item is selected
- **THEN** in the first run the Title field, the textarea and the root of the "How students see it" box carry `lang="en"` (the target language), and the type's `Editor` and `View` receive `en` as `lang`
- **AND** in the second run they carry `lang="ru"` and receive `ru` (the instruction language), and in the third run they carry the UI language `ru`
- **AND** the box renders the text as in web-content-items/R4 and R5 and holds nothing that can be typed into, and the labels, the footer and the other UI text carry the UI language

#### Scenario: web-content-items/R1-S23 The lesson page has three panes from 64rem
- **GIVEN** the lesson page at 1280 CSS px, then at 1024 CSS px
- **WHEN** the page is shown with an item selected
- **THEN** at 1280 the tree, the outline and the editor pane sit side by side, the editor pane has the rest of the width and stays in view while the outline scrolls (sticky, the height of the viewport, scrolling its own content)
- **AND** at 1024 the tree is the drawer of web-content-structure/R9-S11, and the outline and the editor pane sit side by side, with no horizontal scroll

#### Scenario: web-content-items/R1-S24 On phones a row opens the editor view
- **GIVEN** the lesson page at 360 CSS px with the outline shown
- **WHEN** the teacher taps a row
- **THEN** the address gets `?item=` and the item's id by adding a history entry, the outline is replaced by the editor view, the title bar keeps the lesson `h1` and the course parent line, and its back button is named "Back: " followed by the lesson title
- **AND** the editor view shows the head and the text (R3-S3 gives the head's placement) and focus is on the item's heading
- **AND** the editor pane and the outline are never shown together below 64rem

#### Scenario: web-content-items/R1-S25 On phones back returns to the outline and the open row
- **GIVEN** the editor view of an item opened from the outline by a tap at 360 CSS px, the tap having pushed an entry that carries the page's marker in its state
- **WHEN** the teacher presses the title bar's back button, and in a second run the browser's Back
- **THEN** in both runs the outline is shown, the `?item` search string is gone, and focus is on the row of the item that was open
- **AND** the back button goes back one history entry because the current entry carries the marker (the history length does not grow), so the browser's Forward would reopen the item

#### Scenario: web-content-items/R1-S26 A deep link on phones opens the editor view and back reaches the outline
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=i2` opened directly at 360 CSS px, in a second run with an item that has been deleted in another tab
- **WHEN** the items have loaded, and the teacher presses the title bar's back button
- **THEN** the editor view of the item is shown, and the back button shows the outline with `?item` removed by replacing the history entry (the entry carries no marker: a deep link has no previous entry of the page to go back to), and focus is on the row of the item that was open
- **AND** in the second run, once every part has answered, the id is unknown, so the outline is shown (R1-S17) with no message; before that the editor view shows "Loading…" (R1-S31)

#### Scenario: web-content-items/R1-S27 Items load in Russian, fit a phone and are reachable by keyboard
- **GIVEN** the UI language `ru`, a part with eight items including a 200-letter Cyrillic text and a 40-letter word, at 360 CSS px, and in a second run at 80rem and wider
- **WHEN** the teacher opens the lesson page and tabs from the top of the outline
- **THEN** the list is named «Элементы части «Лексика»», each row reads «Теория, » and its text, the short name «Теория» fits its column without clipping, and the page has no horizontal scroll at 360 CSS px
- **AND** the tab order at 80rem and wider, with the item `i2` selected as in this run, has as the first stop of the part list (after the outline head's "Rename", then its "Preview") the skip link "Go to the item editor", then each part's revealed actions, then its rows in order with a second such link right after the selected row (R14), then its "Add item", then the next part, and after "Add part" the editor pane's controls; with no item selected the order is the same without the two links

#### Scenario: web-content-items/R1-S28 The session ends during an items request
- **GIVEN** a logged-in teacher
- **WHEN** an items request of a part is answered with 401, and in a second run the list request after an action is
- **THEN** in every run the session-ended flow of web-auth R6 runs and the login page is shown

#### Scenario: web-content-items/R1-S29 A found item is shown while another part is still loading
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=i2`, where `i2` is an item of "Vocabulary", the items request of "Vocabulary" answered and the one of "Dialogues" held, at 80rem and wider
- **WHEN** the page is shown
- **THEN** the row of `i2` is selected and the editor pane shows its head and body, not "Loading…"
- **AND** "Dialogues" shows its own "Loading…" and the id stays in the address

#### Scenario: web-content-items/R1-S30 An id that cannot be resolved while a part failed is kept
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=i9`, where `i9` is in no loaded part, every items request answered and the one of "Dialogues" failed, at 80rem and wider, and in a second run at 360 CSS px
- **WHEN** the page is shown
- **THEN** at 80rem and wider the editor pane shows the prompt of R1-S18 and the id stays in the address, with no row selected
- **AND** at 360 CSS px the editor view is shown with the title bar's back button named "Back: " followed by the lesson title and the same prompt text as its body, and the back button leads to the outline (replacing the entry, as in R1-S26)
- **AND** after "Try again" of "Dialogues" brings its items, an `i9` found there is selected, and one not found is dropped (R1-S17)

#### Scenario: web-content-items/R1-S31 The phone editor view shows "Loading…" while the id is unresolved and a part loads
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=i2` opened at 360 CSS px with the items request of the part holding `i2` held
- **WHEN** the page is shown
- **THEN** the editor view shows the title bar with the back button named "Back: " followed by the lesson title and the muted text "Loading…" as its body, no head
- **AND** once the request answers, the head and the body of the item are shown, and the back button works while loading

#### Scenario: web-content-items/R1-S32 A part created after the page loaded shows no items and "Add item"
- **GIVEN** the lesson page with a loaded part and the teacher adds a part "Quiz" (web-content-structure/R10), the exact-URL mock answering 500 for any items request of the new part
- **WHEN** the new part appears
- **THEN** it shows the empty text of R1-S7, the count "0 items", its actions (web-content-structure/R9-S18) and "Add item", and no items request is sent for it

#### Scenario: web-content-items/R1-S33 A renamed or moved part keeps its items and its selected item
- **GIVEN** the item B of "Vocabulary" selected at 80rem and wider
- **WHEN** the teacher renames "Vocabulary" to "Words" (web-content-structure/R11), and in a second run moves it down
- **THEN** its rows, count and the selection are unchanged, the position line reads "Item 2 of 3 in “Words”" after the rename, and no items request is sent for the part
- **AND** `?item` is unchanged

#### Scenario: web-content-items/R1-S34 Deleting the part that holds the selected item clears the selection
- **GIVEN** the item B of "Vocabulary" selected at 80rem and wider, and the part delete dialog of "Vocabulary" (web-content-structure/R12) confirmed with 204
- **WHEN** the part leaves the list
- **THEN** `?item` is removed by replacing the history entry, no row is selected and the editor pane shows the prompt of R1-S18
- **AND** the delete dialog's text "The part and everything in it are deleted. This cannot be undone." stays true, the items of the part being deleted with it

#### Scenario: web-content-items/R1-S35 A selected row pressed keeps its fill, a hovered focused row shows the ring
- **GIVEN** the selected row at 80rem and wider on a device that can hover, and a second row that is not selected
- **WHEN** the mouse button is held down on the selected row, and in a second run the second row is focused by keyboard with the pointer over it
- **THEN** in the first run the selected row keeps the accent-subtle fill and the bar (as under hover, R1-S11)
- **AND** in the second run the row shows the outer focus ring on the sunken hover fill

#### Scenario: web-content-items/R1-S36 Back after the window was narrowed decides by the entry's marker
- **GIVEN** the lesson page at 1024 CSS px with an item chosen by a row (the entry replaced, no marker, R1-S15), and in a second run an item chosen by a tap at 360 (the entry pushed, with the marker), then the window widened to 1100 and narrowed again
- **WHEN** the window is narrowed below 64rem (1024 to 768 in the first run) so that the editor view is shown, and the teacher presses the title bar's back button
- **THEN** in the first run the entry has no marker, so the back button replaces it with the outline address (the history length does not grow), the outline is shown, `?item` is gone, focus is on the row that was open, and the page does not leave the lesson page for the course page
- **AND** in the second run the entry still carries the marker, so the back button goes back one entry to the outline, as in R1-S25
- **AND** an entry replaced by a later choice of a row at 64rem and wider carries no marker

#### Scenario: web-content-items/R1-S37 On phones a tapped row focuses the item heading after a picker or a move alert
- **GIVEN** the lesson page at 360 CSS px with the outline shown and a part with items whose "Add item" was pressed, so its inline panel is open (R2-S7); in a second run a failed move (R3-S11) whose alert was shown in the editor view, and the back button then pressed to the outline
- **WHEN** the teacher taps a row of that part
- **THEN** in both runs the editor view of the tapped item is shown as in R1-S24 and focus is on the item's heading, not on `<body>`

#### Scenario: web-content-items/R1-S38 An items request answered 404 reloads the parts list
- **GIVEN** the parts "Vocabulary", "Words" and "Dialogues" at 80rem and wider, and "Words" deleted in another tab after the parts list answered, so the first items request of "Words" answers 404 `NOT_FOUND`; in a second run the items of "Words" failed with 500, so its alert "The items could not be loaded." with "Try again" is shown (R1-S6), and "Words" then deleted in another tab; in a third run the same with the alert of R3-S12 left by a failed list request after a move; in a fourth run the second run with the whole lesson deleted in another tab, so the parts request answers 404 as well
- **WHEN** the teacher opens the lesson page, and in the second to fourth runs presses "Try again" of "Words", which answers 404 `NOT_FOUND`
- **THEN** in the first three runs the parts list is requested again and no longer holds "Words", so "Words" leaves the outline with its alert, and the message "This part no longer exists. The list has been updated." is shown above the list as an alert, as in R3-S28
- **AND** in the second and third runs focus, which was on "Try again", is on the head of "Dialogues", the next part (else the previous part's head, else "Add part")
- **AND** in the fourth run the page shows the lesson not-found state of web-content-structure/R9-S6 with focus on its `h1`
- **AND** in no run is a "Try again" left that can never succeed
- **AND** in a further run of the first, the items request of "Words" is held while the parts are shown and focus is on a button of the head of "Words" (web-content-structure/R9-S19): after the 404, focus is on the head of "Dialogues", the next part (else the previous part's head, else "Add part"), never on `<body>`; focus on a control outside "Words" stays where it is
- **AND** in one more such run the parts request after the 404 is held too, and focus is moved onto the head of "Words" only while it is held: when it answers, focus is on the head of "Dialogues" likewise, never on `<body>`

#### Scenario: web-content-items/R1-S39 A part found gone by a create or an items request drops the selection of its item
- **GIVEN** at 80rem and wider the items of "Dialogues" failed (so an id found in no part would be kept, R1-S30), "Words" deleted in another tab, and the item X of "Words" selected with `?item` naming X; in a second run the items A and X of "Words" with A selected, the move of A held, and X then chosen by a row press (R3-S29)
- **WHEN** the teacher picks "Theory" in the picker of "Words", so the create answers 404 and the parts list no longer holds "Words" (R2-S27), and in the second run the move of A answers 404 and the items request of "Words" after it answers 404 too (R3-S28)
- **THEN** in both runs `?item` is removed by replacing the history entry, no row is selected and the editor pane shows the prompt of R1-S18, as when a part action finds the part gone (R1-S34)
- **AND** the id is dropped although "Dialogues" failed, since X belonged to the part that left
- **AND** when X has unsaved changes (web-content-items/R8; typed after the row press, or during the create), "Words" leaves the outline as above, but the editor pane shows the state of web-content-items/R8-S19 with the typed title and text kept, `?item` still naming X and focus on "Close item", and "Close item" then drops the selection and the id as above and moves focus to the head of the part after "Words", as in web-content-items/R3-S28 (else the previous part's head, else "Add part"), never to `<body>`

#### Scenario: web-content-items/R1-S40 An open draft is one more row, last in its part, and is not counted
- **GIVEN** the part "Vocabulary" with two theory items and a draft open in it (R15-S1) at 80rem and wider, and the course language `en`
- **WHEN** the lesson page is shown
- **THEN** the list "Items in “Vocabulary”" holds three rows, the two saved rows in the order returned and the draft's row last, and no other draft row exists on the page
- **AND** the draft's row is a `button` with no button inside, showing the type icon, the entry's short name "Stub" as any row does, and the muted text "Not saved yet" in place of an outline text, wrapped and never truncated, with the accessible name "Stub, Not saved yet"
- **AND** the draft's row alone has `aria-current="true"` and the selected look of R1-S11 (the accent-subtle fill, the 3px bar, the accent icon), and no saved row is selected
- **AND** the part's count reads "2 items": it counts saved items only, and the head's count is not a live region

#### Scenario: web-content-items/R1-S41 `?item=new` with no draft is an unknown id
- **GIVEN** the address `/teacher/courses/c1/lessons/l1?item=new` opened directly at 80rem and wider, in a second run after a reload with a draft open, in a third run reached by the browser's Forward, and in a fourth run opened at 360 CSS px; every items request has answered
- **WHEN** the page is shown
- **THEN** the id is dropped as R1-S17 says: the search string is removed by replacing the history entry, no row is selected and the pane shows the prompt of R1-S18 (at 360 CSS px the outline is shown), with no message and no question
- **AND** the word `new` is no item id, since item ids are UUIDs, so it never selects an item

#### Scenario: web-content-items/R1-S42 A part found gone by its rename keeps the unsaved changes of its item
- **GIVEN** the parts "Vocabulary", "Words" and "Dialogues" at 80rem and wider, an item X of "Words" open with its title and text typed and unsaved, and "Words" deleted in another tab; in a second run X has no unsaved changes
- **WHEN** the teacher presses "Rename" of "Words" and submits the dialog, so the rename answers 404 `NOT_FOUND`
- **THEN** in both runs the dialog closes, "Words" leaves the outline and "This part no longer exists. The list has been updated." is shown above the list as an alert
- **AND** in the first run the editor pane shows the state of web-content-items/R8-S19 with the typed title and text kept, `?item` still names X and focus is on "Close item"; "Close item" sends no request, shows no second alert, clears the selection and `?item` and moves focus to the head of "Dialogues" (else the previous part's head, else "Add part"), never to `<body>`
- **AND** in the second run `?item` is removed by replacing the history entry, the editor pane shows the prompt of R1-S18 and focus is on the head of "Dialogues", as in web-content-structure/R11-S5

### Requirement: R3 Move and delete an item from the editor head

The editor head SHALL hold the word buttons "Up", "Down" and "Delete". "Up" and "Down" move the selected item by one position and are disabled at the ends; "Delete" opens a confirmation dialog with the safe choice first and the affected-student line of web-content-structure R13-R15, and removes the item once confirmed. Each placement of the head and the focus after each action is a scenario.

#### Scenario: web-content-items/R3-S1 The actions sit at the right of the title when they fit
- **GIVEN** the editor column (the pane's inner width up to `--reading-width`) at 80rem and wider with enough width for the title block's minimum plus the buttons, an item "Theory" selected, UI language `en`
- **WHEN** the editor head is shown
- **THEN** the buttons "Up", "Down" and "Delete" sit in one group at the right on the baseline of the title's first line, `--space-adjacent` apart, and the identity block (icon, title, position line) fills the rest of the line to their left
- **AND** the tab order is "Up", "Down", "Delete" and their accessible names are "Up: ", "Down: " and "Delete: " followed by the item's title (or type name)

#### Scenario: web-content-items/R3-S2 The actions drop under the title when the head is too narrow
- **GIVEN** the editor column whose inner width is less than the title block's minimum width (20rem, `calc(var(--reading-width) / 2)`, no token) plus the actions plus the gap (the UI language `ru` at 1024 CSS px, where «Вверх», «Вниз» and «Удалить» are wide; measured by the probe of task 4.2: the actions group is about 237px, so the head needs about 565px, against an inner width of 519px at 1024 and 551px at 1280 with the tree; design.md Risks)
- **WHEN** the editor head is shown
- **THEN** the group of buttons wraps below the identity block, start-aligned with the icon, with the same gaps, and the identity block keeps at least the minimum width
- **AND** the tab order and the accessible names are those of R3-S1, and the same item at 1280 CSS px with the tree hidden shows R3-S1

#### Scenario: web-content-items/R3-S3 On phones "Delete" is on the title line and "Up" and "Down" below
- **GIVEN** the editor view at 360 CSS px with an item "Theory" selected in a part with a short name
- **WHEN** the head is shown
- **THEN** the first line holds the muted type icon and the heading "Theory" with "Delete" at the right of that line, the position line "Item 2 of 3 in “Vocabulary”" follows under the title, and "Up" and "Down" are on the line below, `--space-adjacent` apart and `--space-adjacent` below the line above
- **AND** the tab order is "Delete", "Up", "Down", the visual order

#### Scenario: web-content-items/R3-S4 A long part name or Russian wraps on phones
- **GIVEN** the editor view at 360 CSS px with a part named with 60 letters and a 200-letter item title, and in a second run the UI language `ru`
- **WHEN** the head is shown
- **THEN** the title and the position line wrap and are never truncated, "Delete" («Удалить») stays at the right of the title's first line, and "Up" and "Down" («Вверх», «Вниз») share the line below or wrap to a second line, never overlapping or touching "Delete"
- **AND** the page has no horizontal scroll, and no minimum title width applies on phones (it would overflow the 312 CSS px of inner width at 360)

#### Scenario: web-content-items/R3-S5 "Up" is disabled on the first item and "Down" on the last
- **GIVEN** a part with three items, and a part with one item
- **WHEN** the first item, the last item and the only item are selected in turn
- **THEN** for the first item "Up" is natively disabled with the muted disabled opacity and "Down" is enabled; for the last item "Down" is disabled and "Up" enabled; for the only item both are disabled, and a disabled button is skipped by Tab

#### Scenario: web-content-items/R3-S6 "Down" moves an item by one position
- **GIVEN** the part "Vocabulary" with the items A, B, C and B selected at 80rem and wider
- **WHEN** the teacher presses "Down"
- **THEN** one `PATCH .../items/{id}/position` with `{"position": 3}` is sent, the position taken from B's index in the shown list plus one, and the list is requested again
- **AND** the rows read A, C, B, B is still selected, the head reads "Item 3 of 3 in “Vocabulary”", the hidden status "Item moved to position 3 of 3." is announced, and the part is the part of the last action
- **AND** focus stays on "Down" until it becomes disabled (R3-S8)

#### Scenario: web-content-items/R3-S7 "Up" moves an item by one position
- **GIVEN** the items A, B, C with B selected
- **WHEN** the teacher presses "Up"
- **THEN** one request with `{"position": 1}` is sent, the rows read B, A, C, the head reads "Item 1 of 3 in “Vocabulary”", and "Up" has become disabled, so focus moves to "Down" (R3-S8)

#### Scenario: web-content-items/R3-S8 After a move to the first position focus goes to "Down"
- **GIVEN** the items A, B, C with B selected and focus on "Up"
- **WHEN** the teacher presses "Up" and the list answers
- **THEN** focus is on "Down", not on `<body>` and not on the disabled "Up"

#### Scenario: web-content-items/R3-S9 After a move to the last position focus goes to "Up"
- **GIVEN** the items A, B, C with B selected and focus on "Down"
- **WHEN** the teacher presses "Down" and the list answers
- **THEN** focus is on "Up", not on `<body>` and not on the disabled "Down"

#### Scenario: web-content-items/R3-S10 Repeated presses while a move runs are ignored
- **GIVEN** the move request held
- **WHEN** the teacher presses "Down" twice and then "Delete" and the "Add item" of any part while the request is held
- **THEN** exactly one request is sent, the buttons are not disabled (focus is not lost), "Delete" opens no dialog and "Add item" opens no picker until the list answers

#### Scenario: web-content-items/R3-S11 A failed move shows an alert under the head and reloads the list
- **GIVEN** the move request answered with 500
- **WHEN** the teacher presses "Down"
- **THEN** a danger alert "Something went wrong. Please try again." is shown directly under the editor head, one `--space-inline` below it, the list is requested again, and the rows keep their order of the answer
- **AND** focus stays on "Down"

#### Scenario: web-content-items/R3-S12 A failed reload after a move keeps the rows and offers "Try again"
- **GIVEN** the move answered 200 and the list request after it fails
- **WHEN** the teacher presses "Down"
- **THEN** the old rows stay in their order, and an alert "The items could not be loaded." with a secondary "Try again" button is shown above the rows of that part, and focus stays on the pressed button; the alert is one `--space-inline` above the first row
- **AND** pressing "Try again" requests the list again and, once it answers, removes the alert, and focus, when it was on "Try again" and was not moved to another control while the request ran, moves to that part's "Add item"

#### Scenario: web-content-items/R3-S13 An item that no longer exists when it is moved
- **GIVEN** the move answered 404 `NOT_FOUND` and the list after it no longer holds the item
- **WHEN** the teacher presses "Down"
- **THEN** an alert "This item no longer exists. The list has been updated." is shown above the rows of that part, one `--space-inline` above the first row, the row is removed, the selection and `?item` are cleared, and the editor pane shows the prompt of web-content-items/R1-S18
- **AND** focus goes to the next row in that part, else the previous row, else that part's "Add item"
- **AND** when the item has unsaved changes (web-content-items/R8), the alert is shown and the row removed as above, but the editor pane shows the state of web-content-items/R8-S19 in place of the prompt, with the typed title and text kept, `?item` still naming the item and focus on "Close item"; "Close item" then clears the selection and `?item` and moves focus by the rule above

#### Scenario: web-content-items/R3-S14 "Delete" opens a plain confirmation dialog with the safe choice first
- **GIVEN** the item "Theory" selected, in a second run the UI language `ru` and in a third run 360 CSS px
- **WHEN** the teacher presses "Delete"
- **THEN** a modal dialog "Delete “Theory”?" (Russian «Удалить «Теория»?») opens with the position line first, as its own paragraph ("Item 1 of 2 in “Greetings”", Russian «Элемент 1 из 2 в части «Greetings»»), then the text "The item is deleted. This cannot be undone.", and the buttons "Keep item" first and the danger "Delete item" second, as in the lesson and part delete dialogs (Russian «Оставить элемент» and «Удалить элемент»), stacked on phones
- **AND** focus is on "Keep item", and no `DELETE` is sent

#### Scenario: web-content-items/R3-S15 "Keep item" closes the dialog without a request
- **GIVEN** the delete dialog open
- **WHEN** the teacher activates "Keep item"
- **THEN** the dialog closes, no `DELETE` is sent, and focus is on the head's "Delete" (on phones too)

#### Scenario: web-content-items/R3-S16 Escape closes the dialog without a request
- **GIVEN** the delete dialog open and idle
- **WHEN** the teacher presses Escape
- **THEN** the dialog closes, no `DELETE` is sent, and focus is on the head's "Delete"

#### Scenario: web-content-items/R3-S17 A deleted item is removed and focus goes to the next row
- **GIVEN** the part "Vocabulary" with the items A, B, C, B selected, and the delete answering 204, at 80rem and wider
- **WHEN** the teacher confirms "Delete item"
- **THEN** one `DELETE` is sent, the dialog closes, the row of B is removed at once, the rows read A, C with "Item 2 of 2" for C, the count reads "2 items", the selection and `?item` are cleared, and the editor pane shows its prompt
- **AND** the hidden status "Item deleted." (Russian «Элемент удалён.») is announced and the list is requested again
- **AND** focus is on the row of C, the next row in the part

#### Scenario: web-content-items/R3-S18 Deleting the last item moves focus to the previous row
- **GIVEN** the items A, B, C with C selected
- **WHEN** the teacher confirms the delete
- **THEN** focus is on the row of B

#### Scenario: web-content-items/R3-S19 Deleting the only item moves focus to "Add item"
- **GIVEN** a part with one item selected
- **WHEN** the teacher confirms the delete
- **THEN** the part shows the empty text of web-content-items/R1-S7 and its count reads "0 items", and focus is on that part's "Add item"

#### Scenario: web-content-items/R3-S20 The delete dialog is locked while the request runs and failures stay in it
- **GIVEN** the delete request held, in a second run answered with 500
- **WHEN** the teacher confirms "Delete item"
- **THEN** while held the confirm button reads "Deleting…" (Russian «Удаление…») with its width kept and `aria-busy="true"`, "Keep item" and the close button are disabled and Escape does not close the dialog
- **AND** on the 500 the dialog stays open with a danger banner holding the translated text of the answer's code, as the lesson and part delete dialogs do (for `INTERNAL_ERROR` "Something went wrong on our side. Please try again later.", Russian «Что-то пошло не так на нашей стороне. Попробуйте позже.»), the buttons are enabled again, focus is on the confirm button "Delete item" (it was disabled and busy, so the page sets the focus), nothing is removed, and "Keep item" and Escape close it as in R3-S15 and R3-S16

#### Scenario: web-content-items/R3-S21 An item that is already gone when it is deleted
- **GIVEN** the delete answered 404 `NOT_FOUND`
- **WHEN** the teacher confirms "Delete item"
- **THEN** the dialog closes, the alert of web-content-items/R3-S13 is shown, the row is removed, the selection is cleared, and focus follows the rule of R3-S17 to R3-S19

#### Scenario: web-content-items/R3-S22 A failed reload after a delete keeps the remaining rows
- **GIVEN** the delete answered 204 and the list request after it fails
- **WHEN** the teacher confirms "Delete item"
- **THEN** the rows without the deleted item stay, an alert "The items could not be loaded." with "Try again" is shown above them, and focus is on the row that the rule of R3-S17 to R3-S19 names; pressing "Try again" moves focus to that part's "Add item" once the alert is gone, unless the teacher moved focus to another control while the request ran

#### Scenario: web-content-items/R3-S23 On phones a delete returns to the outline
- **GIVEN** the editor view at 360 CSS px of the second of three items, the delete answering 204, and in a second run the item gone (404) when it is moved
- **WHEN** the teacher confirms the delete, and in the second run presses "Down"
- **THEN** in both runs the outline is shown with `?item` removed, the row is removed, and focus is on the next row, else the previous row, else that part's "Add item"
- **AND** the editor's history entry is replaced by the outline address (the history length does not grow), so the browser's Back never reopens the deleted item
- **AND** the title bar shows the course parent line again and its back button leads to the course (web-content-structure/R9-S13)
- **AND** when in the second run the item has unsaved changes (web-content-items/R8), the row is removed as above, but the editor view stays open in the state of web-content-items/R8-S19 with the typed title and text kept, `?item` still naming the item and focus on "Close item"; "Close item" then returns to the outline exactly as the second run says above

#### Scenario: web-content-items/R3-S24 Move and delete in Russian
- **GIVEN** the UI language `ru`
- **WHEN** the teacher opens an item and its delete dialog
- **THEN** the head reads «Вверх», «Вниз» and «Удалить», the names «Вверх: », «Вниз: » and «Удалить: » and the item's title, the position line «Элемент 2 из 3 в части «Лексика»» and the statuses «Элемент перемещён на позицию 3 из 3.» and «Элемент удалён.»
- **AND** no text in the head, the dialog or the alerts is English

#### Scenario: web-content-items/R3-S25 The session ends during a move or a delete
- **GIVEN** a logged-in teacher
- **WHEN** a move, a delete or the list request after one is answered with 401, one per run
- **THEN** in every run the session-ended flow of web-auth R6 runs and the login page is shown

#### Scenario: web-content-items/R3-S26 Item requests and part requests exclude each other
- **GIVEN** at 80rem and wider an item selected, and in one run a part move held (or the list request after it), in a second run an item move held (or the list request after a move or a delete)
- **WHEN** in the first run the teacher presses "Up", "Down" and "Delete" in the editor head and "Add item" of any part, and in the second run presses "Rename", "Up", "Down" and "Delete" of a part head and "Add part"
- **THEN** in both runs only the held request is sent, no dialog or picker opens, and the buttons are not disabled
- **AND** once the answer and the list request after it have returned, the presses act again
- **AND** the same holds while a delete of an item or a create runs, and a press on a row still selects (R2-S26)

#### Scenario: web-content-items/R3-S27 At wide panes the head and the text share one column
- **GIVEN** an item of a registered type selected at 1440 CSS px with the tree (the editor's inner width about 711 CSS px, below 50rem), and in a second run at 1280 CSS px with the tree
- **WHEN** the editor pane is shown
- **THEN** the head, the Title field, the editor, the footer and the "How students see it" section sit in that order in one column at most `--reading-width` (40rem) wide, start-aligned in the pane, and the right edge of the "Delete" button is level with the right edge of the column
- **AND** the surface to the right of the column is empty, and EH1 or EH2 is decided by the column's width, not the pane's
- **AND** at 1280 with the tree the column fills the pane (R3-S1)

#### Scenario: web-content-items/R3-S28 A part that is gone when its item is moved or deleted leaves the outline
- **GIVEN** the parts "Vocabulary", "Words" and "Dialogues" at 80rem and wider with an item of "Words" selected, and "Words" deleted in another tab, so the move answers 404 `NOT_FOUND` and the items request of "Words" after it answers 404 too; in a second run the same with the delete answering 404; in a third run the whole lesson deleted in another tab, so the parts request answers 404 as well
- **WHEN** the teacher presses "Up", and in the second run confirms "Delete item"
- **THEN** the row is removed and the items of "Words" are requested again (R3-S13, R3-S21); on their 404 the parts list is requested again and no longer holds "Words", so "Words" leaves the outline with its rows and alerts, the message "This part no longer exists. The list has been updated." is shown above the list as an alert, and focus is on the head of "Dialogues", the next part (else the previous part's head, else "Add part"), as in web-content-structure/R11-S11
- **AND** no alert "The items could not be loaded." with a "Try again" that can never succeed is left
- **AND** in the third run the page shows the lesson not-found state of web-content-structure/R9-S6 with focus on its `h1`
- **AND** when the item has unsaved changes (web-content-items/R8), in the first run "Words" leaves the outline and the message is shown as above, but the editor pane shows the state of web-content-items/R8-S19 with the typed title and text kept, `?item` still naming the item and focus on "Close item", and "Close item" then clears the selection and `?item` and moves focus to the head of "Dialogues" by the rule above; in the third run the not-found state replaces the page and the typed text with it

#### Scenario: web-content-items/R3-S29 A move answered 404 after another item was selected keeps that selection
- **GIVEN** the part "Vocabulary" with the items A and B at 80rem and wider, A selected and already deleted in another tab, and the move request held
- **WHEN** the teacher presses "Down", then clicks the row of B (a row press still selects, R3-S26), and then the move answers 404 `NOT_FOUND`
- **THEN** the row of A is removed, the alert "This item no longer exists. The list has been updated." of R3-S13 is shown above the rows of "Vocabulary" and the list is requested again as in R3-S13, but B stays selected with `?item` naming B, the editor pane shows B, and focus stays on the row of B
- **AND** the selection is cleared and focus moves to the neighbour of the gone row (R3-S13) only when the gone item is still the selected one when the answer arrives

#### Scenario: web-content-items/R3-S30 On phones a move answered 404 after going back to the outline focuses the neighbour row
- **GIVEN** the editor view at 360 CSS px of B, the second of the items A, B, C of "Vocabulary", opened by a tap from the outline (R1-S24), B deleted in another tab, and the move request held
- **WHEN** the teacher presses "Up", then the browser's Back, and in a second run the title bar's back button, so the outline is shown with focus on the row of B (R1-S25), and then the move answers 404 `NOT_FOUND`
- **THEN** in both runs the row of B is removed, the alert of R3-S13 is shown above the rows of "Vocabulary", and focus is on the row of C, the next row (else the previous row, else that part's "Add item", the rule of R3-S23), never on `<body>`

#### Scenario: web-content-items/R3-S31 From an editor width of 50rem the form and the preview sit side by side
- **GIVEN** an item of a registered type with a text taller than the pane, selected at 1920 CSS px with the tree hidden (the editor's inner width 50rem or more), and in a second run an item of a type with no registry entry
- **WHEN** the editor pane is shown and the teacher scrolls the pane to the end of the text
- **THEN** the head spans the editor's inner width, and below it the form column (the Title field, the editor and the footer) sits on the left and the "How students see it" section on the right, each at least `--editor-column-min` wide with `--space-section` between them, with no `--reading-width` cap on the two columns
- **AND** the section stays in view at the top of the pane while the pane scrolls, and the footer stays within the form column and never covers the section
- **AND** EH1 or EH2 is decided by the head's width, and in the second run the pane shows the head alone (R1-S4)
