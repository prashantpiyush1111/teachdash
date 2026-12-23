# web-item-label-pictures Specification

## Purpose

The Picture labels item (type `label-pictures`) in the web client: the teacher's editor of picture rows
with their labels and alt texts, the answer mode, the extra labels, the uploads and the errors at its
fields, and the interactive view in the type, pick and drag modes, where the student gives each picture
its label.

## Requirements

### Requirement: R1 The teacher adds a picture labels item and edits its picture rows

The client SHALL register the type `label-pictures` (15th entry, group "Order and match"; a draft until its first Save). The Editor SHALL hold 2 to 12 picture rows ("Label", optional alt text, one image) with "Up", "Down", "Remove picture" and "Add picture". A row without a file shows the upload control; with one, a thumbnail and "Replace picture". The outline row reads "n pictures: first label".

#### Scenario: web-item-label-pictures/R1-S1 The registry entry of the type
- **GIVEN** the application's registry (a unit test), the UI language `en` and in a second run `ru`
- **WHEN** the entry of `label-pictures` is read, `initialPayload` is called with "en" and "ru" and `draftPayload` is called twice
- **THEN** it is the fifteenth entry (index 14), its names are the keys `items.types.labelPictures.short`, `.full` and `.description` ("Labels", "Picture labels", "The student gives each picture its label."; «Подписи», «Подписи к картинкам», «Ученик подписывает каждую картинку.») and its icon is `tLabelPictures`
- **AND** `initialPayload` returns `null`, each call of `draftPayload` returns a new `{"mode": "type", "pictures": []}`, and the entry has no `answerBody`, no `check` and no `AnswerResult`
- **AND** the picker lists it in the group "Order and match" after "Sorting into columns"

#### Scenario: web-item-label-pictures/R1-S2 A pick opens a draft with two empty rows
- **GIVEN** the lesson page of a course with the content language `en`, a part with no item and the picker open, UI language `en`, and in a second run `ru`
- **WHEN** the teacher activates "Picture labels" («Подписи к картинкам»), and then, having touched nothing, chooses another item
- **THEN** no create request is sent (the only requests are the limits requests of the upload controls), and below "Title (optional)" the pane shows the group "Mode" with "Type the label" checked, then the group "Pictures" («Картинки») with the hint "Add 2 to 12 pictures. Each label must differ.", the rows "Picture 1" and "Picture 2" («Картинка 1», «Картинка 2»), "Add picture" and the counter "Pictures: 2 of 12"
- **AND** each row has "Up", "Down" and "Remove picture" (both "Remove picture", "Up" of the first and "Down" of the last are disabled), an empty frame with the picture icon, the empty fields "Label" and "Alt text (optional)" with the hint "Read by screen readers. Do not name the label.", both with the content `lang`, and then the upload control for images labelled "Picture file" («Файл картинки»), in this order
- **AND** under "How students see it" stands the muted line of a draft (web-content-items R15-S2), and choosing the other item asks no question

#### Scenario: web-item-label-pictures/R1-S3 A successful upload shows the thumbnail and moves the focus to "Replace picture"
- **GIVEN** the draft of R1-S2 with a fake upload, focus on "Choose file" of picture 1 or inside its control, and in a second run focus on `<body>` when the upload ends
- **WHEN** an image is picked in picture 1 and the upload succeeds with the id F1
- **THEN** the upload control of that row is gone, the row's frame holds an image with the `src` `/api/media/<F1>`, and the quiet button "Replace picture" («Заменить картинку») stands in the control's place with the focus on it
- **AND** a polite status reads "Picture 1 uploaded." («Картинка 1 загружена.»), and the draft is unsaved

#### Scenario: web-item-label-pictures/R1-S4 Focus elsewhere stays where it is after an upload
- **GIVEN** an upload running in picture 1, and the teacher typing in the "Label" of picture 2
- **WHEN** the upload succeeds
- **THEN** focus and the caret stay in that input, and "Picture 1 uploaded." is announced

#### Scenario: web-item-label-pictures/R1-S5 The first Save creates the item, against the real backend
- **GIVEN** the draft of R1-S2 over the real backend
- **WHEN** the teacher uploads an image in each row, types the labels "a red bus" and "a black cab" and the alt text "A red double-decker bus" for the first, and presses "Save"
- **THEN** one `POST` is sent with exactly `{"type": "label-pictures", "payload": {"mode": "type", "pictures": [{"mediaId": "<F1>", "label": "a red bus", "alt": "A red double-decker bus"}, {"mediaId": "<F2>", "label": "a black cab"}]}}` and no `title` key, the answer is 201, the footer reads "Saved", `?item=` holds the new id and the row reads "Labels" with "2 pictures: a red bus"
- **AND** in a Russian course the labels «Ёлка» and «Ёж» are sent and shown character by character

#### Scenario: web-item-label-pictures/R1-S6 A stored item opens with its pictures and no upload control
- **GIVEN** a stored item of the type `label-pictures` with three pictures
- **WHEN** the teacher opens it
- **THEN** each row shows its thumbnail, "Replace picture", its label and its alt text, no upload control is rendered and no limits request is sent
- **AND** the footer reads "Saved": opening changes nothing
- **AND** in further runs stored items with `extraLabels: []`, one in "drag" and one in "type", open the same way: the rows are rendered once, "Saved" is read, and typing in a label keeps the input mounted and the caret in it

#### Scenario: web-item-label-pictures/R1-S7 "Replace picture" opens the control and "Keep the current picture" closes it
- **GIVEN** the stored item of R1-S6, UI language `en`, and in a second run `ru`
- **WHEN** the teacher presses "Replace picture" of picture 2, and then "Keep the current picture" («Оставить текущую картинку»)
- **THEN** after the first press the row shows its upload control and the quiet button "Keep the current picture", "Replace picture" is gone, the thumbnail stays and focus is on "Choose file"
- **AND** after the second the control is gone, "Replace picture" is back with the focus on it, and the footer still reads "Saved"

#### Scenario: web-item-label-pictures/R1-S8 A successful replacement changes only the picture
- **GIVEN** the stored item of R1-S6 with the control of picture 2 open
- **WHEN** another image is uploaded with the id F9, and "Save" is pressed
- **THEN** the control closes, the thumbnail shows `/api/media/<F9>`, "Picture 2 uploaded." is announced, the label and the alt text of the row are unchanged
- **AND** the `PATCH` payload has `mediaId` F9 for the second picture and the other pictures as stored
- **AND** a second replacement of the same picture announces "Picture 2 uploaded." again: the status text changes although the words are the same

#### Scenario: web-item-label-pictures/R1-S9 "Add picture" adds a row up to 12
- **GIVEN** an editor with 11 rows
- **WHEN** the teacher presses "Add picture"
- **THEN** the row "Picture 12" is added with empty fields and its upload control, focus is on its "Choose file", the counter reads "Pictures: 12 of 12" and "Add picture" is disabled

#### Scenario: web-item-label-pictures/R1-S10 "Up" and "Down" move a whole row
- **GIVEN** a stored item with the pictures A, B and C, with their labels and alt texts
- **WHEN** the teacher presses "Down: Picture 1", and then "Save"
- **THEN** the rows stand B, A, C, each with its thumbnail, label and alt text, named "Picture 1" to "Picture 3" by position, focus is on "Down" of the moved row, and the payload holds the pictures in that order
- **AND** a row moved to the first position has the focus on its "Down", and one moved to the last on its "Up"

#### Scenario: web-item-label-pictures/R1-S11 "Remove picture" asks first
- **GIVEN** a stored item with three pictures, UI language `en`, and in a second run `ru`
- **WHEN** the teacher presses "Remove picture 2", presses "Keep picture" («Оставить картинку»), presses "Remove picture 2" again and confirms "Remove picture" («Удалить картинку»)
- **THEN** each press opens a dialog "Remove picture 2?" with "Picture 2, its label and alt text are removed from the editor. The item changes when you save."; "Keep picture" changes nothing and returns focus to the button
- **AND** after the confirmation the row is gone, focus is on the "Label" of the row in its place (of the row before when the last one is removed), the other rows are renumbered, the counter reads "Pictures: 2 of 12" and both "Remove picture" buttons are disabled

#### Scenario: web-item-label-pictures/R1-S12 The outline row counts the pictures and shows the first label
- **GIVEN** `outlineText` (a unit test) with 2, 5 and 21 pictures whose first label is "cat", a first picture without a label, and `null` and unknown payloads, UI language `en`, then `ru`
- **WHEN** it is called
- **THEN** it returns "2 pictures: cat", "5 pictures: cat" and "21 pictures: cat" («2 картинки: cat», «5 картинок: cat», «21 картинка: cat»), "2 pictures" for the unlabelled first picture, and "" for the others, so the row shows the type name alone
- **AND** the row shows the icon `tLabelPictures`, "Labels" («Подписи») and the whole text, wrapping and never clamped

#### Scenario: web-item-label-pictures/R1-S13 A thumbnail that cannot be loaded keeps its frame
- **GIVEN** a stored item whose second picture's file request fails, UI language `en`, and in a second run `ru`
- **WHEN** the teacher opens it
- **THEN** that frame keeps its 4:3 size and shows the picture icon and "The picture could not be loaded." («Картинку не удалось загрузить.»), with no retry button, and "Replace picture" works as usual
- **AND** a loaded thumbnail is named by the row's alt text, or "Picture n" without one, and never by the label

#### Scenario: web-item-label-pictures/R1-S14 The editor fits 360 px
- **GIVEN** an item with 100-character labels, an unbroken word in one of them, a row without a file and a row with its replacement control open, at 360 CSS px, UI language `en`, and in a second run `ru` (`phone-chrome` and `phone-safari`)
- **WHEN** the editor is shown
- **THEN** in each row the thumbnail stands above the fields, the row's buttons and counters wrap, and the page has no horizontal scroll

#### Scenario: web-item-label-pictures/R1-S15 Discard and "Load saved version" set the rows back
- **GIVEN** a stored item with changed labels, a removed row and a replaced picture; in a second run the Save is answered 409 `VERSION_CONFLICT` and the server holds other pictures (a component test)
- **WHEN** the teacher confirms "Discard changes", and in the second run presses "Load saved version"
- **THEN** the rows show the stored, or in the second run the server's, pictures, labels and alt texts, no replacement control is open, no field is marked and the footer reads "Saved"

### Requirement: R2 The mode, the extra labels, uploads and Save

The Editor SHALL offer the modes type, pick and drag, with up to 5 extra labels in the last two; the type mode drops them and says so. A running upload disables Save. On Save the client SHALL check files, unfinished replacements and blank or repeated labels, sending nothing on a failure. A blank alt and empty `extraLabels` are omitted. Server errors show at their control, else in the banner. A file message goes on a new file or "Keep the current picture"; others on the next Save.

#### Scenario: web-item-label-pictures/R2-S1 The mode group and its hint
- **GIVEN** a picture labels editor, UI language `en`, and in a second run `ru`
- **WHEN** the teacher chooses each mode in turn
- **THEN** the group "Mode" («Режим») holds the radios "Type the label", "Pick from a list" and "Put labels on pictures" («Вписать подпись», «Выбрать из списка», «Разложить подписи по картинкам») and under them the hint of the checked one: "Students type a label under each picture.", "Students pick a label from a list under each picture." or "Students select a label, then a picture." (Russian as design.md "Copy")
- **AND** the group "Extra labels" («Лишние подписи») with "Add extra label" and "Extra labels: 0 of 5" is shown after the pictures in "pick" and "drag" and not rendered in "type"

#### Scenario: web-item-label-pictures/R2-S2 Extra labels are added and removed
- **GIVEN** an editor in the mode "pick" with no extra label
- **WHEN** the teacher presses "Add extra label" until five stand, types "a ferry" in the first, and then removes rows one by one with their remove icon buttons
- **THEN** each added input is named "Extra label n", takes the focus and has the content `lang`; at five "Add extra label" is disabled and the counter reads "Extra labels: 5 of 5"
- **AND** a remove button is named "Remove label: a ferry", or "Remove label: Extra label n" for a blank one, removes at once, and puts focus on the input that took its place, else the one before, else "Add extra label"

#### Scenario: web-item-label-pictures/R2-S3 The mode group warns before extra labels are removed
- **GIVEN** an editor in "pick" or "drag", UI language `en`, and in a second run `ru`
- **WHEN** it has no extra label row, then one, then none again
- **THEN** only while a row exists the Mode group shows "The typing mode removes the extra labels." («В режиме ввода лишние подписи удаляются.»), and the group is described by it

#### Scenario: web-item-label-pictures/R2-S4 Switching to the type mode removes the extra labels and switching back restores them
- **GIVEN** a stored "pick" item with the extra labels "a ferry" and "a tram", UI language `en`, and in a second run `ru`
- **WHEN** the teacher moves to "Type the label" with an arrow key, and then back to "Pick from a list"
- **THEN** at once the "Extra labels" group is gone, no dialog opens, and a note with the info icon reads "Extra labels were removed: typing mode has none. Switch back to restore them." (Russian as design.md "Copy"), which is also announced politely
- **AND** after switching back the note is gone, both extra labels stand in their order, and the footer reads "Saved"
- **AND** switching between "pick" and "drag" keeps the extra labels and shows no note

#### Scenario: web-item-label-pictures/R2-S5 A Save in the type mode sends no extra labels, and what is kept after it
- **GIVEN** the item of R2-S4 switched to "Type the label"
- **WHEN** the teacher presses "Save", and after it succeeded switches to "Pick from a list"; in a second run the teacher instead saves, changes a label, confirms "Discard changes" and switches to "Pick from a list"; in a third the "Discard" is confirmed right after the switch to "type"
- **THEN** the `PATCH` payload has `mode` "type" and no `extraLabels` key
- **AND** in the first run both kept labels return and the item is unsaved
- **AND** in the second run no extra label returns: every confirmed "Discard changes" or "Load saved version" starts the Editor again and drops the kept labels
- **AND** in the third run the stored "pick" mode and its two extra labels are shown

#### Scenario: web-item-label-pictures/R2-S6 The payload omits a blank alt and empty extra labels
- **GIVEN** an editor in "pick" whose rows have files and the alt texts "", "   " and a single U+00A0, with no extra label row (a component test over a stubbed save)
- **WHEN** the teacher types the labels "  Spaced  ", "<b>Ёж</b>" and "Еж" and presses "Save"
- **THEN** the payload has exactly `mode` and `pictures`; the first two pictures have exactly `mediaId` and `label`, the third also `"alt": "\u00a0"`, and the labels are sent as typed
- **AND** the fields keep the typed text

#### Scenario: web-item-label-pictures/R2-S7 Save of the empty draft shows the messages and sends nothing
- **GIVEN** an untouched draft, UI language `en`, and in a second run `ru`
- **WHEN** the teacher presses "Save"
- **THEN** nothing is sent; each row shows "Enter the label." («Введите подпись.») under "Label" and "Upload a picture." («Загрузите картинку.») under its upload control, both marked invalid
- **AND** focus is on the "Label" of picture 1; with the label of picture 1 filled in, the next Save puts focus on the upload area of picture 1, which is a group named "Picture 1 Picture file" («Картинка 1 Файл картинки»), with `aria-invalid="true"` and described by the message
- **AND** a successful upload in picture 2 removes its "Upload a picture." and the mark of its upload area at once, while its "Enter the label." stays

#### Scenario: web-item-label-pictures/R2-S8 Blank and repeated labels are found at the later one, by exact match
- **GIVEN** the client check (a unit test) and an editor in "pick" with files in every row
- **WHEN** "Save" is pressed with the labels "cat", "cat", "cat" and extra labels "fish", "cat", "fish", " "; in a second run with the labels "Cat", "cat", " cat" and the extras "CAT", "Ёлка", "елка"
- **THEN** the first run sends nothing and shows "This label repeats an earlier one. Each label must differ." under pictures 2 and 3, "This label is already used. Extra labels must differ from all labels." under extra labels 2 and 3, and "Enter the label or remove it." under extra label 4
- **AND** the second run sends the request; a label over 100 characters is not compared for repeats, and the check gives no length message; fewer than 2 pictures give the list message "Add at least 2 pictures."

#### Scenario: web-item-label-pictures/R2-S9 Messages stay with their rows, and a file message goes with a new file
- **GIVEN** the messages of R2-S7 on a draft with three rows
- **WHEN** the teacher types in a marked field, moves a row, removes another, uploads an image in a remaining row and presses "Save" again
- **THEN** until that press each text field's message and mark stays, moves with its row and leaves with a removed row
- **AND** each file message and mark does the same, except that the row that got a file loses its own at once
- **AND** at that press the messages are built anew; "Discard changes" and "Load saved version" remove them

#### Scenario: web-item-label-pictures/R2-S10 A running upload holds Save
- **GIVEN** a stored item with an unsaved label change and an upload held in one row
- **WHEN** the teacher presses "Save" and Enter in a label field
- **THEN** "Save" is disabled, the footer note reads "Wait for the upload to finish", nothing is sent, and the fields and the row buttons stay usable
- **AND** the control's progress is the only message at that picture

#### Scenario: web-item-label-pictures/R2-S11 Two uploads at once
- **GIVEN** uploads held in pictures 1 and 2
- **WHEN** the one of picture 1 ends, and then the one of picture 2
- **THEN** after the first "Save" is still disabled, and after the second it is enabled

#### Scenario: web-item-label-pictures/R2-S12 A row removed during its upload
- **GIVEN** an upload held in picture 3 of three
- **WHEN** the teacher removes picture 3 and confirms, and the held request then ends
- **THEN** the request is aborted, "Save" is enabled at once, and the late result changes no row, the payload or the status text

#### Scenario: web-item-label-pictures/R2-S13 Rows replaced by Discard or "Load saved version" during an upload
- **GIVEN** a stored item with a changed label and an upload held in the open replacement of picture 1; in a second run a Save was answered 409 and the upload was started after it; in a third run only the Title is changed, no label
- **WHEN** the teacher confirms "Discard changes", or presses "Load saved version", and the held request then ends with 201
- **THEN** the request is aborted, the control is closed, "Save" is not held by the upload, and the rows and the payload hold the saved pictures, not the new id
- **AND** in the third run the Title field reads the saved title and the footer reads "Saved"

#### Scenario: web-item-label-pictures/R2-S14 An upload follows its row through "Up" and "Down"
- **GIVEN** an upload held in picture 1 of three, labelled "cat"
- **WHEN** the teacher presses "Down: Picture 1" twice, and the upload then succeeds
- **THEN** the progress stayed with the row labelled "cat", now "Picture 3", that row gets the new file, no other row changes, and "Picture 3 uploaded." is announced

#### Scenario: web-item-label-pictures/R2-S15 A first upload that fails or is canceled
- **GIVEN** a row with no file, in one run an upload that fails and in another one canceled with "Cancel"
- **WHEN** the upload ends, and the teacher presses "Save"
- **THEN** the control shows its own error or "Upload canceled.", the row keeps no file, and "Save" is enabled
- **AND** the press sends nothing and shows "Upload a picture." at that row
- **AND** a successful upload in that row then removes the message and the `aria-invalid` of its upload area, before any further press

#### Scenario: web-item-label-pictures/R2-S16 A replacement that fails or is canceled blocks Save while it is open
- **GIVEN** a stored item with the replacement control of picture 2 open, in one run an upload that fails and in another one canceled with "Cancel", UI language `en`, and in a second run `ru`
- **WHEN** the teacher presses "Save"; then, in one run presses "Keep the current picture" and "Save", and in another uploads successfully and presses "Save"
- **THEN** the old thumbnail and file stay, and the first press sends nothing and shows "The new picture was not uploaded. Upload it or keep the current one." («Новая картинка не загружена. Загрузите её или оставьте текущую.») at the upload area of picture 2, which takes the focus
- **AND** "Keep the current picture", and in the other run the new file, removes that message and `aria-invalid` at once; the next press is sent, with the old file in the first run and the new one in the second
- **AND** a replacement control opened with no upload tried does not block Save

#### Scenario: web-item-label-pictures/R2-S17 "Keep the current picture" during an upload
- **GIVEN** an upload held in the replacement of picture 2
- **WHEN** the teacher presses "Keep the current picture", and the held request then ends
- **THEN** the request is aborted, the control closes with focus on "Replace picture", "Save" is not held by the upload and not blocked by a replacement, and the late result changes nothing

#### Scenario: web-item-label-pictures/R2-S18 A refused file is named at its picture
- **GIVEN** a stored item, the `PATCH` answered 400 `VALIDATION_FAILED` with `errors` `[{"field": "payload.pictures[1].mediaId", "code": "INVALID_FORMAT"}]` (a mocked answer), UI language `en`, and in a second run `ru`
- **WHEN** the teacher presses "Save", then replaces the picture successfully; in another run instead presses "Replace picture" and then "Keep the current picture"; in a third replaces it successfully and then tries a further replacement that fails
- **THEN** "Upload this picture again." («Загрузите эту картинку ещё раз.») stands at the upload area of picture 2, which is marked invalid and takes the focus, with no banner
- **AND** the message and the `aria-invalid` go as soon as the new file is in, or "Keep the current picture" is pressed, and a UI language switch does not bring them back (they also go on "Discard changes", "Load saved version" or removal of the row)
- **AND** in the third run the failed replacement shows only the control's own error, with no message of the Editor until the next Save press

#### Scenario: web-item-label-pictures/R2-S19 Other server errors show at their controls or in the banner
- **GIVEN** an editor whose Save is answered 400 (mocked), in separate runs with a code at `payload.pictures[0].label` (`REQUIRED`, `TOO_LONG`, `INVALID_FORMAT`), `payload.pictures[0].alt` (`TOO_LONG`), `payload.pictures[1].mediaId` (`REQUIRED`), `payload.extraLabels[0]` (`REQUIRED`, `TOO_LONG`, `INVALID_FORMAT`), `payload.extraLabels` (`TOO_LONG`), `payload.pictures` (`TOO_SHORT`, `TOO_LONG`), `payload.mode` (`REQUIRED`, `INVALID_FORMAT`) and at an unknown path
- **WHEN** the teacher presses "Save"
- **THEN** each message of design.md "Copy" (else `fieldErrors.<code>`) stands at its field, list or mode group, and the first marked control takes the focus
- **AND** a field or mode error shows no banner; the unknown path, and a list-level error that marks no control, show the footer banner too (web-content-items R7-S14)

#### Scenario: web-item-label-pictures/R2-S20 Leaving the item during an upload
- **GIVEN** a stored item with no unsaved change and an upload held in an open replacement
- **WHEN** the teacher chooses another item
- **THEN** no question is asked, the request is aborted and the other item's "Save" is not held

#### Scenario: web-item-label-pictures/R2-S21 A pick item with extra labels is saved and reopened, against the real backend
- **GIVEN** a stored item of the type `label-pictures` in the mode "type", against the real backend
- **WHEN** the teacher chooses "Pick from a list", adds the extra label "a ferry", presses "Save" and reloads the page
- **THEN** one `PATCH` is sent with the `version`, `mode` "pick", the stored pictures and `extraLabels` ["a ferry"], and after the reload the editor shows the same values with "Saved"

### Requirement: R3 The interactive view of the type and pick modes

"How students see it", the lesson preview and the student page SHALL show the pictures in order in 4:3 frames, one column below 28rem, else two, each named by its alt text or "Picture n", never its label. Type mode has a text input per picture, pick mode a select of the shuffled labels. State is local and nothing is sent. It resets when the mode, pictures or labels change.

#### Scenario: web-item-label-pictures/R3-S1 The projection gives no label next to a picture
- **GIVEN** `project` (a unit test) with payloads in the three modes, one with a picture without a `mediaId`, a blank alt, a blank label and a blank extra label, and with `null` and unknown values
- **WHEN** it is called
- **THEN** it returns `mode`, `pictures` of exactly `url` `/api/media/<mediaId>` and a non-blank `alt`, for the pictures with a file in stored order, and in "pick" and "drag" `labels`: all non-blank labels and extra labels in an order that depends only on the texts and is not the stored one (rotated when the shuffle equals it)
- **AND** the "type" result has no `labels`, and no call throws

#### Scenario: web-item-label-pictures/R3-S2 The type mode view
- **GIVEN** a saved "type" item with three pictures, in an English and in a Russian course
- **WHEN** the teacher reads "How students see it" and types in an input
- **THEN** the pictures stand in stored order, each with a text input labelled "Label for picture n" (UI language) with `autocomplete="off"` and the content `lang`
- **AND** the typed text stays in the box, no request is sent and no "Send" button exists

#### Scenario: web-item-label-pictures/R3-S3 The pick mode view
- **GIVEN** a saved "pick" item with three pictures and one extra label, UI language `en` in a Russian course
- **WHEN** the labels are picked: the same one for two pictures, then "Choose" again for one of them
- **THEN** each picture has a select labelled "Label for picture n", with the first option "Choose" («Выберите») and then the four shuffled labels with the content `lang`
- **AND** any label can be picked for any number of pictures, "Choose" can be picked again, and nothing is sent
- **AND** although the box has the course's `lang`, "Choose", "Label for picture n" and the image name "Picture n" are under `lang="en"`, and the labels and an alt text under the course's

#### Scenario: web-item-label-pictures/R3-S4 No accessible name gives a label away
- **GIVEN** the view in each of the three modes, one picture with an alt text and one without
- **WHEN** the accessible names are read before any answer
- **THEN** the images are named by the alt text and by "Picture n" («Картинка n»), and no image, input, select or empty drop button has a label text in its name

#### Scenario: web-item-label-pictures/R3-S5 The preview with incomplete rows
- **GIVEN** a saved item being edited, with a new row that has a label but no file, a row with a file and a blank label, and in a second run no row with a file
- **WHEN** the preview updates
- **THEN** the row without a file gives no picture, its label is still in the label list, a blank label is in no list, and the pictures are numbered as shown
- **AND** with no picture the box shows the muted line "The pictures appear here as students will see them." («Здесь появятся картинки, как их увидят ученики.»)
- **AND** in a Russian course with the UI language `en` that line is under `lang="en"`

#### Scenario: web-item-label-pictures/R3-S6 The picture frame while loading and on a failure
- **GIVEN** the view with one picture's request held and another's failing
- **WHEN** it is shown, and the held request then succeeds
- **THEN** each picture stands in a 4:3 frame, uncropped; until loaded the frame shows the muted picture icon, then the image, with no change of the frame's size
- **AND** the failed frame shows the icon and "The picture could not be loaded.", with no retry, and its input or select still works; the images have `loading="lazy"`
- **AND** in a Russian course with the UI language `en` that text is under `lang="en"`

#### Scenario: web-item-label-pictures/R3-S7 The local state resets when the content changes
- **GIVEN** the preview with answers typed or picked
- **WHEN** the teacher in separate runs edits an alt text, edits a label, changes the mode, replaces a picture and presses "Discard"
- **THEN** an alt edit keeps the answers; a label edit keeps the typed texts in "type" and resets the picks and placements in "pick" and "drag"; a changed mode, a changed list of pictures and "Discard" reset the view

#### Scenario: web-item-label-pictures/R3-S8 The preview appears after the first Save
- **GIVEN** a draft with two complete rows, against the real backend
- **WHEN** the teacher presses "Save"
- **THEN** before it the muted draft line stood under "How students see it", and after it the view shows the two pictures

#### Scenario: web-item-label-pictures/R3-S9 The student page and the lesson preview show the view, against the real backend
- **GIVEN** an open lesson holding a saved "pick" item, a student of the course and its teacher
- **WHEN** the student opens the lesson, and the teacher opens the lesson preview
- **THEN** both show the pictures with their selects; each picture file loads; choosing a label sends nothing, and there is no "Send" button and no result
- **AND** the student's lesson answer holds no label next to a picture (item-label-pictures R1)

#### Scenario: web-item-label-pictures/R3-S10 The view fits 360 px and its column
- **GIVEN** the view in "type" and "pick" with 100-character labels, one an unbroken word, at 360 CSS px and in a column of 28rem or more, UI language `en`, and in a second run `ru`
- **WHEN** it is shown
- **THEN** the pictures stand in one column at 360 px and in two from 28rem, DOM and Tab order being the stored order, and the page has no horizontal scroll (a closed native select may clip a long label)

### Requirement: R4 The drag mode view: select a label, then a picture

In drag mode the view SHALL show the labels as buttons in a list "Labels" and one button under each picture. A press selects a label, a press on a picture's button puts it there; a label is used once. Pressing a filled button returns its label and keeps a selected one. "Start again" returns all. Every action works by click, tap, Enter and Space, is announced, and leaves focus on a named control.

#### Scenario: web-item-label-pictures/R4-S1 The starting view
- **GIVEN** a saved "drag" item with three pictures and one extra label in a Russian course, UI language `en`, and in a second run `ru`
- **WHEN** the view is shown
- **THEN** it shows the hint "Select a label, then a picture. Select a placed label to take it back.", the list "Labels" («Подписи») of four native buttons with the content `lang`, under each picture a disabled button "Put here" named "Put here: picture n" («Положить сюда: картинка n»), and a disabled quiet button "Start again" («Начать заново»)
- **AND** in the `en` run the hint, "Labels", "Put here", "Start again", the image name "Picture n" and the status region are under `lang="en"`, and the label texts under `lang="ru"`

#### Scenario: web-item-label-pictures/R4-S2 Selecting, moving and dropping a selection
- **GIVEN** the view of R4-S1
- **WHEN** the student presses a label, another label, and that one again
- **THEN** the pressed label has `aria-pressed="true"` and only it; every "Put here" is enabled while one is selected and disabled after the last press
- **AND** the status says "“<label>” selected. Select a picture." and then "“<label>” is no longer selected." (Russian as design.md "Copy")

#### Scenario: web-item-label-pictures/R4-S3 Putting a label on a picture
- **GIVEN** the view of R4-S1 with a label selected
- **WHEN** the student presses "Put here: picture 2", and then places a label on every other picture
- **THEN** the label leaves the list, the button of picture 2 reads the label and is named "<label>, picture 2", nothing is selected, and the status says "“<label>” put on picture 2."
- **AND** focus is on the label that took its place in the list, else the one before, else on the filled button
- **AND** the status of the placement that fills the last empty picture also says "Every picture has a label."

#### Scenario: web-item-label-pictures/R4-S4 Taking a label back
- **GIVEN** a label placed on picture 1
- **WHEN** the student presses its button with nothing selected; in a second run with another label selected, and then presses the button again
- **THEN** the label returns to the list, the status says "“<label>” taken back from picture 1.", and focus is on the returned label
- **AND** in the second run the other label stays selected, focus stays on the button of picture 1, now "Put here", and the second press puts the selected label there

#### Scenario: web-item-label-pictures/R4-S5 All labels placed, and "Start again"
- **GIVEN** a "drag" item without extra labels
- **WHEN** every label is placed, and then "Start again" is pressed
- **THEN** with the list empty it reads "All labels are placed." («Все подписи расставлены.»)
- **AND** "Start again" returns every label, clears the selection, focuses the first label of the list, says "Started again. No labels placed." and is disabled again

#### Scenario: web-item-label-pictures/R4-S6 Equal labels in the preview stay apart
- **GIVEN** a preview of unsaved changes in which two labels are "cat"
- **WHEN** one of them is selected and placed
- **THEN** only that one is pressed and leaves the list, and the other can be placed on another picture

#### Scenario: web-item-label-pictures/R4-S7 Keyboard, focus and announcements
- **GIVEN** the view of R4-S1
- **WHEN** a label is selected, placed, taken back and "Start again" is used with Tab, Enter and Space only, and the same by pointer
- **THEN** each action works, the Tab order is the list, the picture buttons in stored order and "Start again", and focus is never on `<body>`
- **AND** one polite status, present before its first text, says each action, also when the same text repeats
- **AND** after a pointer press the focus move does not scroll the page

#### Scenario: web-item-label-pictures/R4-S8 The drag view fits 360 px, against the real backend
- **GIVEN** a "drag" item with 100-character labels and an unbroken word, at 360 CSS px, UI language `en`, and in a second run `ru` (`phone-chrome` and `phone-safari`)
- **WHEN** a long label is selected by tap and placed
- **THEN** the labels and the picture buttons wrap, nothing is truncated, and the page has no horizontal scroll
