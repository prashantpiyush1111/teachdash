## MODIFIED Requirements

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

#### Scenario: web-item-dropdown/R4-S6 A student sees the answer form with the selects and Send
- **GIVEN** the application's registry and a student's lesson page holding a dropdown item (its `content` the student's shape `{"segments": [... {"type": "gap", "options": [...]}]}`, with no `correct`), a theory item and an item of an unregistered type, in a component test over a stubbed lesson, in `en` and in `ru`
- **WHEN** the page is shown and the student picks an option in a select
- **THEN** the dropdown item is one form holding its text, the selects "Gap n" and one "Send" button (web-student-content R4-S1), since its entry has an `AnswerResult`, the pick stays in the select, and no request is sent for the pick alone
- **AND** the preview boxes and the lesson preview page keep their local `View` with no Send (R4-S5); the unregistered item keeps its muted line and the theory item is shown as usual
