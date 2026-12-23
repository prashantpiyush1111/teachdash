# Design: picture labels item

## Context

The registry (`items/registry.ts`), the draft flow (web-content-items R15 to R17), `onBusy` and `registerCheck` (R7), `ui/MediaUpload`, `items/rowList` and the handling of answerless types in `ui/LessonItemView.tsx` exist. See proposal.md "Why".

## Goals / Non-Goals

Goals: the fifteenth entry (index 14, after Embed) with its Editor and View, as the specs say. Non-goals: proposal.md "Out of scope".

## Decisions

1. **Files:** `frontend/src/items/labelPictures/{entry.tsx, Editor.tsx, View.tsx, PictureFrame.tsx, messages.ts, project.ts, limits.ts, *.module.css}`. `PictureFrame` serves the thumbnail and the view (the first `<img>` in the app) and resets its loaded or failed state when the URL changes.
2. **Row ids, reset and resync:** each row has a local id; uploads, messages and flags are kept by id, never by index. A row without a file has no `mediaId` in the emitted payload. For an empty `pictures` list the Editor shows 2 empty rows and emits nothing on mount.
    - **Reset:** a confirmed Discard and "Load saved version" are not read from the payload, which may be unchanged (only the Title differs). `ItemForm` (`ui/EditorPane.tsx`) keys the `Editor` by the pane's `resets` (`view.resets ?? 0`, as the preview is keyed), so the Editor mounts anew from the saved payload: new row ids, no open replacement, no kept extra label, and each control unmounts and aborts.
    - **Resync:** the payload also changes without a reset (a Save's answer, or a listed item followed by a draft with no unsaved change). During render the Editor compares both sides after one normalisation, as matching does: `fieldsFrom(payload)` with `fieldsFrom(the payload its state would emit)`. `fieldsFrom` gives the mode, the pictures (`mediaId`, label and alt, a missing text as ""; an empty list as 2 blank rows) and the extra labels (missing or empty as none). So a draft's `pictures: []` and a stored `extraLabels: []` equal what the rows emit and cause no resync. On a resync **every row gets a new id** (not kept by position as matching's `withIds`), and the busy, replacing and failed marks and the kept extra labels are dropped.
3. **Busy:** a set of row ids; `onBusy(set.size > 0)`. `MediaUpload` calls neither callback on unmount (web-media R2-S13), so the Editor itself removes the id on row removal, "Keep the current picture" and resync. On a reset the set goes with the Editor, but the flag lives in `ItemForm`: it sets it back to false when `resets` changes, before the new Editor's effects run. The page already clears the Save errors and the conflict on both reset paths, so no message survives. `pages/LessonPage.tsx` is unchanged (it already passes `resets`). No other Editor calls `onBusy`, and each already shows the saved payload after a reset, so for the teacher they behave as before; their Discard and "Load saved version" tests are run again, not changed.
4. **Unfinished replacement:** the control reports only busy and success. On success it calls `onBusyChange(false)` and then `onUploaded` in the same tick; on failure, cancel or refusal only `onBusyChange(false)`. The Editor marks an open replacement failed on the former and clears the mark and closes the control in `onUploaded`.
5. **Focus after a success:** `document.activeElement` is read in `onUploaded`, before the control unmounts; focus moves to "Replace picture" when it was in the control, on "Keep the current picture" or on `<body>`. The status "Picture n uploaded." lives outside the control and uses the row's position at that moment; it is set through `nextStatus` (`items/reorder/status.ts`), so the same words are announced again.
6. **Check (`messages.ts`):** as `items/matching/messages.ts`, under the backend's paths: fewer than 2 pictures; no file (`REQUIRED` at `payload.pictures[i].mediaId`); a failed open replacement (an internal code at the same path); a blank label or extra (`items/isBlank.ts`); an exact repeat of a label, and an extra equal to a label or an earlier extra, at the later one. A text over 100 UTF-16 units is not compared. Lengths are left to the server.
7. **Messages:** built once per set of errors from the snapshot of the Save press, kept by row id. Text field and list messages stay until the next Save (web-item-matching R2-S8). A picture's file message (`REQUIRED`, `INVALID_FORMAT`, not replaced) and the mark of its upload area are dropped when that picture gets a new file or "Keep the current picture" is pressed; the row id is remembered for that set of errors, so a language switch does not bring the message back, and a replacement that fails later shows only the control's own error until the next Save. A path the Editor cannot place shows nothing, so the existing count rule adds the banner (web-content-items R7).
8. **Row focus:** `useRowFocus` is used unchanged with `fallback: 'input'`: the label input is the first `input` of a row in DOM order. "Add picture" focuses the new row's "Choose file".
9. **Error focus:** the upload area of a row is `role="group"`, `tabindex="-1"`, with `aria-invalid` and `aria-describedby`, around the control or "Replace picture", since `MediaUpload` has no `aria-invalid`. `aria-labelledby` names it by the row heading (RowList's `headingId`) and a visually hidden "Picture file": "Picture 1 Picture file".
10. **Payload:** labels and alt as typed; a blank `alt` is left out (blank alt is `REQUIRED` on the server); `extraLabels` is left out when empty and in the type mode. The switch to type keeps the extra rows in the Editor's state.
11. **`project` and `outlineText`** are total over `null` and unknown data. Labels are shuffled with `shuffledRights([], texts)` and rotated by one when equal to the stored order (sort precedent); not the backend's generator. `outlineText` uses `i18n.t` for the plural (video precedent) and the first picture's label.
12. **View state** resets when the mode, the list of URLs or the list of labels changes (sort precedent). Placed labels are known by their index in the received list, so equal texts stay apart. Select option values are indexes (a label such as "constructor" must not reach an object lookup).
13. **Student page:** an entry without `AnswerResult` already mounts the bare View on server content; nothing is added.
14. **Token:** `--thumbnail-width: 10rem` in `tokens.css`, its row in the "Tokens > Layout" table of `.agents/design/design-code.md`, and the hand copy in `styles/tokens.test.ts` (96 names, web-client R24-S1).

No new dependency. No Flyway migration.

## Existing tests this change edits

The `ui/EditorPane.tsx` change (decisions 2 and 3) edits no existing test: the Discard and "Load saved version" tests of `ui/EditorPane.test.tsx`, the page and the Editors run again as they are.

Rule: both Embed and Picture labels appear in every full list of types; the registry order ends `... video, link, embed, label-pictures`. Only the expected lists and counts gain "Picture labels" (fourteen entries become fifteen, the group "Order and match" has four, "Material" keeps its four with Embed), "last entry" moves from "Sorting into columns" to "Picture labels", and picker viewport heights are raised for the fifteenth entry with a margin for Linux fonts (the implementer measures). No assertion is dropped and no THEN weakened.

- Unit: `ui/ItemPicker.test.tsx` (web-content-items R2, R7, R12), `items/registry.test.tsx` (R7), `items/testOnlySetup.test.ts` (R13-S4), `pages/ItemEditor.test.tsx` (R7-S1), `ruPages.test.tsx` (R2-S19), `items/{free-text,true-false,reorder,sort,wordBox}/registered.test.tsx`, `items/video/entry.test.tsx`, `items/link/entry.test.tsx` and `items/embed/entry.test.tsx` (the registry length), `styles/tokens.test.ts` (the new token).
- E2E: `items.spec.ts`, `russianFit.spec.ts` (R2-S19), `itemWordBox.spec.ts` (R4-S1), `itemSort.spec.ts` (R4-S1).
- `e2e/itemEmbed.spec.ts` names no count and no last entry and is expected unchanged.
- The list may be incomplete: the implementer runs the suites and names any other edit under the same rule. `e2e/fixtures/typeCatalogue` and `items/catalogue.test.ts` build from the catalogue and are expected unchanged.

## UI design

### Screens touched

- The teacher's lesson page: the type picker (a new entry "Picture labels"), the outline row, the editor pane and its "How students see it" box.
- The lesson preview page and the student's lesson page: the View.

### Layout (desktop and 360 px)

The editor is the existing pane (one column, or with the sticky preview). Order: Title, Mode, "Pictures", "Extra labels" (pick, drag), footer. In a row the thumbnail stands beside Label and Alt text with the upload area below; at 360 px they stack. The view is one column under 28rem of its own width and two from it.

```
Title (optional)        [                                   ]
Mode   (o) Type the label  ( ) Pick from a list  ( ) Put labels on pictures
       Students type a label under each picture.
Pictures
  Add 2 to 12 pictures. Each label must differ.
  Picture 1                              Up  Down  Remove picture
  +-----------+  Label        [                        ]
  |  picture  |  Alt text (optional) [                 ]
  +-----------+  Read by screen readers. Do not name the label.
  [Replace picture]        or the upload control [Keep the current picture]
  ----------------------------------------------------------
  + Add picture   Pictures: 2 of 12
Extra labels
  [ a ferry                                 ] (x)
  + Add extra label   Extra labels: 1 of 5
                                             [Save] [Discard]
```

### States per screen

- Editor: draft (2 empty rows, muted preview line); row without a file (control); with a file (thumbnail, "Replace picture"); replacing (control and "Keep the current picture"); uploading (progress, Save disabled, footer note); upload error or canceled (the control's own); errors at fields and upload areas; extra labels warning; extra labels removed note; 12 pictures or 5 extras (Add disabled); 2 pictures (Remove disabled).
- Thumbnail and view picture: placeholder until loaded; loaded; failed.
- View: empty (muted line); type; pick; drag (nothing selected, selected, placed, all placed, list empty).
- Outline row: "n pictures: first label"; "n pictures"; the draft row "Not saved yet".

### Copy (i18n keys and text)

Keys under `items.labelPictures`. In `ru.json` U+00A0 follows every one-letter word. Other codes fall back to `fieldErrors.<code>`.

| key | en | ru |
|---|---|---|
| `mode.legend` | Mode | Режим |
| `mode.type` / `pick` / `drag` | Type the label / Pick from a list / Put labels on pictures | Вписать подпись / Выбрать из списка / Разложить подписи по картинкам |
| `mode.hint.type` | Students type a label under each picture. | Ученики вписывают подпись под каждой картинкой. |
| `mode.hint.pick` | Students pick a label from a list under each picture. | Ученики выбирают подпись из списка под каждой картинкой. |
| `mode.hint.drag` | Students select a label, then a picture. | Ученики выбирают подпись, затем картинку. |
| `label` | Pictures | Картинки |
| `hint` | Add 2 to 12 pictures. Each label must differ. | Добавьте от 2 до 12 картинок. Подписи не должны повторяться. |
| `rowName` | Picture {{number}} | Картинка {{number}} |
| `file` | Picture file | Файл картинки |
| `replace` | Replace picture | Заменить картинку |
| `keep` | Keep the current picture | Оставить текущую картинку |
| `uploaded` | Picture {{number}} uploaded. | Картинка {{number}} загружена. |
| `pictureLabel` | Label | Подпись |
| `alt` / `altHint` | Alt text (optional) / Read by screen readers. Do not name the label. | Описание для экранного диктора (необязательно) / Его читает экранный диктор. Не называйте в нём подпись. |
| `add` / `remove` / `removeFor` / `counter` | Add picture / Remove picture / Remove picture {{number}} / Pictures: {{count}} of {{max}} | Добавить картинку / Удалить картинку / Удалить картинку {{number}} / Картинок: {{count}} из {{max}} |
| `removeDialog` (heading, body, keep, confirm) | Remove picture {{number}}? / Picture {{number}}, its label and alt text are removed from the editor. The item changes when you save. / Keep picture / Remove picture | Удалить картинку {{number}}? / Картинка {{number}}, её подпись и описание удаляются из редактора. Задание изменится, когда вы сохраните. / Оставить картинку / Удалить картинку |
| `extra.label` / `item` / `add` / `counter` | Extra labels / Extra label {{number}} / Add extra label / Extra labels: {{count}} of {{max}} | Лишние подписи / Лишняя подпись {{number}} / Добавить лишнюю подпись / Лишних подписей: {{count}} из {{max}} |
| `extra.remove` / `removeFor` | Remove label / Remove label: {{text}} | Удалить подпись / Удалить подпись: {{text}} |
| `extra.willRemove` | The typing mode removes the extra labels. | В режиме ввода лишние подписи удаляются. |
| `extra.cleared` | Extra labels were removed: typing mode has none. Switch back to restore them. | Лишние подписи убраны: при вводе их нет. Вернитесь к прежнему режиму, чтобы восстановить их. |
| `errors.mode.REQUIRED` / `INVALID_FORMAT` | Choose a mode. / Choose one of the available modes. | Выберите режим. / Выберите один из доступных режимов. |
| `errors.pictures.tooFew` (REQUIRED, TOO_SHORT) / `tooMany` | Add at least {{min}} pictures. / Use at most {{max}} pictures. | Добавьте не меньше {{min}} картинок. / Допускается не больше {{max}} картинок. |
| `errors.media.REQUIRED` / `INVALID_FORMAT` (and INVALID_TYPE) | Upload a picture. / Upload this picture again. | Загрузите картинку. / Загрузите эту картинку ещё раз. |
| `errors.media.notReplaced` | The new picture was not uploaded. Upload it or keep the current one. | Новая картинка не загружена. Загрузите её или оставьте текущую. |
| `errors.label.REQUIRED` / `TOO_LONG` / `INVALID_FORMAT` | Enter the label. / The label is longer than {{max}} characters. Shorten it. / This label repeats an earlier one. Each label must differ. | Введите подпись. / Подпись длиннее {{max}} символов. Сократите её. / Такая подпись уже есть выше. Подписи не должны повторяться. |
| `errors.alt.TOO_LONG` | The alt text is longer than {{max}} characters. Shorten it. | Описание длиннее {{max}} символов. Сократите его. |
| `errors.extra.REQUIRED` / `TOO_LONG` / `INVALID_FORMAT` | Enter the label or remove it. / The label is longer than {{max}} characters. Shorten it. / This label is already used. Extra labels must differ from all labels. | Введите подпись или удалите строку. / Подпись длиннее {{max}} символов. Сократите её. / Такая подпись уже есть. Лишние подписи не должны повторять другие. |
| `errors.extra.tooMany` | Use at most {{max}} extra labels. | Допускается не больше {{max}} лишних подписей. |
| `outline` (plural) | {{count}} picture / {{count}} pictures | {{count}} картинка / {{count}} картинки (few) / {{count}} картинок (many) / {{count}} картинки (other) |
| `view.pictureName` | Picture {{number}} | Картинка {{number}} |
| `view.answer` | Label for picture {{number}} | Подпись к картинке {{number}} |
| `view.choose` | Choose | Выберите |
| `view.hint` (drag) | Select a label, then a picture. Select a placed label to take it back. | Выберите подпись, затем картинку. Чтобы вернуть подпись, выберите её у картинки. |
| `view.bankName` / `bankEmpty` | Labels / All labels are placed. | Подписи / Все подписи расставлены. |
| `view.target` / `targetFor` / `placedFor` | Put here / Put here: picture {{number}} / {{label}}, picture {{number}} | Положить сюда / Положить сюда: картинка {{number}} / {{label}}, картинка {{number}} |
| `view.live.selected` / `unselected` | “{{label}}” selected. Select a picture. / “{{label}}” is no longer selected. | Выбрана подпись «{{label}}». Выберите картинку. / Подпись «{{label}}» больше не выбрана. |
| `view.live.placed` / `taken` | “{{label}}” put on picture {{number}}. / “{{label}}” taken back from picture {{number}}. | Подпись «{{label}}» у картинки {{number}}. / Подпись «{{label}}» убрана от картинки {{number}}. |
| `view.live.allPlaced` / `reset` | Every picture has a label. / Started again. No labels placed. | У каждой картинки есть подпись. / Начато заново. Подписи не расставлены. |
| `view.startAgain` / `empty` / `loadFailed` | Start again / The pictures appear here as students will see them. / The picture could not be loaded. | Начать заново / Здесь появятся картинки, как их увидят ученики. / Картинку не удалось загрузить. |

Reused: `items.types.labelPictures.*`, `items.move.*`, `items.editor.*`, `media.upload.*`, `fieldErrors.*`.

### A11y (focus order, keyboard, aria-*)

- Editor DOM and Tab order: Title, mode radios; per row Up, Down, Remove picture, Label, Alt text, then the upload area ("Replace picture", or the control and "Keep the current picture"); "Add picture"; extra inputs with their remove buttons; "Add extra label"; Save, Discard.
- The upload area group is named by the row heading and "Picture file" (decision 9).
- Focus targets: "Replace picture" opens to "Choose file"; "Keep the current picture" and a success go to "Replace picture" (a success only if focus would be lost); Add, Up, Down and remove as web-item-label-pictures R1 and R2. Never `<body>`.
- Field errors: `aria-invalid` and `aria-describedby`, no `role="alert"`; focus on the first invalid control in document order.
- Mode: native radios in a fieldset; the warning describes the group. Polite hidden statuses: upload done, extra labels removed, drag actions.
- Images have `alt` (the alt text, else "Picture n"); picked label `aria-pressed`; move and remove names carry the row. Native buttons only, no key handlers.
- Content text (labels, alt texts) carries the course's `lang`; UI text the UI language. The preview box root has the course's `lang`, so in the View every UI string, the image name "Picture n", the muted lines and the status set the UI `lang` themselves.

### Components and tokens

Reused: `RowList`, `MediaUpload` (kind image, teacher endpoint, no page-wide paste, label "Picture file"), `TextInput`, `Select`, `Choice`, `IconButton`, `Button`, `PlainText`, `LiveStatus`, `FieldErrors`, `InfoIcon`, the `tImage` icon. New: `PictureFrame`. **New token:** `--thumbnail-width` (10rem), for the editor thumbnail; no existing token names a thumbnail width.

### Visual plan per screen and state

Builder, editor pane (1280: form above preview; 360: phone editor view)
- Primary: the picture rows. Secondary: the Mode group at the top. Tertiary: hints, counters, muted row actions.
- Order: Title, Mode (radios in a row, wrap at 360; hint under, then the warning or the removed note), "Pictures" (RowList), "Extra labels" (pick, drag only), footer.
- Row: head "Picture n" + Up, Down, Remove picture; body = thumbnail beside Label and Alt text (hint), upload area below; errors under the control or field. Divider between rows, no card.
- Thumbnail: 4:3, `contain`, `--color-surface-sunken` fill, `--color-divider` edge, `--radius`, `--thumbnail-width` (the row's width at 360); no picture: `tImage` at `--icon-size-placeholder`, muted.
- "Replace picture" and "Keep the current picture": quiet buttons; in the replacing state the control stands above "Keep the current picture" with `--space-button-gap` or more between.
- Spacing: `--space-adjacent` label and field, `--space-group` inside a row, `--space-block` between blocks.
- Extra labels: input + compact close icon per row; "Add extra label" quiet plus + counter.

"How students see it", student page, lesson preview (one View)
- Primary: pictures. Secondary: the answer control under each. Tertiary: the hint line (muted small).
- Root is a size container: one column under 28rem, two from it; `--space-block` gap; DOM order = stored order = Tab order.
- Picture: full cell width, 4:3, `contain`, same placeholder; `loading="lazy"`; load failure: placeholder + muted small text.
- Type: `TextInput`, visible label. Pick: `Select`, visible label.
- Drag: hint; list (caption "Labels", wrapping content-sized buttons as sort's word); picture grid with one full-width button under each; quiet "Start again"; hidden status.
- States: idle button (surface, control border); picked label (accent-subtle, strong accent edge, `aria-pressed`); "Put here" disabled until a label is picked; an empty list keeps one control height.
- Pointer presses move focus with `preventScroll`.
- Empty content: muted line.

Outline row: type icon, "Labels", then "n pictures: first label", wrapping, never clamped.

Departure: a closed native select clips a long label (design-code "Layout and screens" says not by truncating), as the list choice already does.

### Live-check items

- `/teacher/courses/:c/lessons/:l?item=:id`, teacher, `en` and `ru`, 360 px: a stored pick item with 3 pictures and one extra label; mode radios wrap, row head actions fit (phone width).
- Same route, teacher, `ru`, 1280: the same item; Russian mode names, row actions and counters wrap without overlap.
- Same route, teacher, `en`, a phone: upload a camera photo into a new fourth row, then remove the row mid-upload; "Save" returns to enabled (real upload).
- Same route, teacher, `en`, throttled network: replace a stored picture and cancel; "Save" shows the message; "Keep the current picture" lets it save.
- Same route, teacher, `en`, desktop: a draft with its two empty rows; paste and drop into one of the open controls, and drop just outside (the existing control lets the browser open the file).
- Same route, "How students see it", teacher, `ru`, 360 px: a saved drag item with a 100-character label and an unbroken word; no horizontal scroll.
- `/teacher/courses/:c/lessons/:l/preview`, teacher, `en`, Safari on macOS and on iOS: a saved pick item with a 100-character label; the closed and open select.
- `/teacher/courses/:c/lessons/:l/preview` (teacher) and `/student/courses/:c/lessons/:l` (student), `en`, 360 px, VoiceOver: a saved drag item in an open lesson; select, place, take back and "Start again" by tap, with announcements and focus.
- `/student/courses/:c/lessons/:l`, student, `en`, throttled and then blocked media requests: the placeholder, then the failure text.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- "One accent ... used rarely, for actions and place, never for status" (`design-code.md#Direction`).
- "The 3px bar is reserved for these two meanings and is never used as decoration." (`design-code.md#Direction`)
- "Status is never colour alone: success, neutral and danger always carry an icon and a word." (`design-code.md#Direction`)
- "A field is a label (600), the control, an optional hint ... and an error, with `--space-adjacent` between them; fields in a form are `--space-block` apart." (`design-code.md#Components/Fields`)
- "Native `<select>` with `appearance: none` and an inset chevron icon" (`design-code.md#Components/Fields`).
- "Optional fields get \"(optional)\" in the label" (`design-code.md#Components/Fields`).
- "Buttons never touch fields, cards or each other (`--space-button-gap` between buttons ...)" (`design-code.md#Space and shape`).
- "Error: an input gets a `--border-width-strong` `--color-danger-text` border ..., an alert icon ... and the message below it ...; `aria-invalid=\"true\"` and `aria-describedby`." (`design-code.md#States`)
- "Empty: text that says what is missing and, where there is one, a `src/ui/` action; no image assets" (`design-code.md#States`).
- "Focus: `:focus-visible` shows a `--border-width-strong` outline ... `outline: none` is never used." (`design-code.md#States`)
- "Disabled = `--opacity-disabled`, `cursor: not-allowed` and the native `disabled` attribute" (`design-code.md#Space and shape`).
- "Move actions are words (\"Up\", \"Down\") at every width, 360 included." (`design-code.md#Buttons, icons and tooltips/Button roles`)
- "The `aria-label` is the tooltip's i18n text plus the object ... (\"Remove option: <the option's text>\")" (`design-code.md#Buttons, icons and tooltips/Tooltips and icon-only buttons`).
- "Answer options: a ... grid (..., the text input, a Remove icon button ×), a column heading row, then a quiet \"Add option\" button" (`design-code.md#Components/Builder`).
- "images in a 4:3 frame (a muted placeholder with a `--icon-size-placeholder` icon until loaded), a caption in muted `--text-base`" (`design-code.md#Components/Lesson and homework (student)`).
- "`--text-reading` with `--line-height-reading`" for student reading text and the builder preview (`design-code.md#Type`).
- "At 360 every page fits without horizontal scroll" (`design-code.md#Layout and screens`).
- "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping ... not by truncating." (`design-code.md#Layout and screens`)
- "UI copy is neutral, sentence case, second person, no apologies" (`design-code.md#Copy and languages`).
- "action buttons are verbs in the infinitive ...; messages are in the imperative"; "«» quotes"; "Always write ё"; "In Russian copy a one-letter word is followed by a non-breaking space" (`design-code.md#Copy and languages`).
- "When the pressed control disappears, focus moves to a named target, never to `<body>`" (`design-code.md#Accessibility`).
- "Content blocks in a lesson carry the course's `lang`; the UI carries the UI language" (`design-code.md#Accessibility`).
- "Native elements first ... Never add key handlers to a `<button>`" (`project-rules.md#Resolved conflicts`, C7).
- "Reuse an existing token first; add a new token only when none fits" (`project-rules.md#Resolved conflicts`, C3).
- "Any action triggered by dragging must offer a single-pointer alternative" (`accessibility-patterns.md#Dragging movements`).
- "Every `img` has an `alt` attribute: a description when it carries meaning" (`accessibility.md#Perceivable`).
- "Use live regions to announce dynamic content changes without moving focus." (`accessibility.md#Robust`)
- "An image element needs explicit `width` and `height` attributes (prevents layout shift)"; "Below-fold images: `loading=\"lazy\"`" (`checklist.md#Rules`). Here the CSS `aspect-ratio` frame reserves the space, since the upload result and the student content give no dimensions.
- "Destructive actions need a confirmation in a native `<dialog>` ... or an undo window" (`checklist.md#Rules`).

### Shot list

All 1280x800, `en`; no "before" shots (new screens).
1. Full: builder editor, pick mode, 3 pictures with files, one extra label (main editor).
2. Full: the same item scrolled to "How students see it", pick mode (view layout).
3. Full: preview in drag mode with one label placed and one selected.
4. Crop: a picture row after a failed Save (no file, repeated label): error marks.
5. Crop: a row while uploading, footer note "Wait for the upload to finish".
6. Crop: picture frame placeholder and load failure.
7. Crop: type mode view with inputs (the third mode of the View).
8. Crop: outline row "Labels" (new row text).
9. Crop: a row in the replacing state after a canceled upload and a failed Save.
10. Crop: the Mode group with the warning, and with the removed note.
11. Crop: an untouched draft with its two empty rows ("Remove picture" disabled).
12. Crop: the editor with 12 pictures and 5 extra labels ("Add picture" and "Add extra label" disabled).
13. Crop: the drag view with every label placed, "All labels are placed." (an item without extra labels).
14. Crop: the view's empty line (a saved item whose two stored rows are removed and two new rows added).
15. Crop: the drag view as the student first sees it: every label in the list, nothing selected.

## Risks / Trade-offs

- A row removed mid-upload without clearing the busy set leaves Save disabled for good (R2-S12).
- An Editor kept mounted through a Discard would let a running upload write into the reverted draft (decisions 2 and 3, R2-S13).
- A stored `extraLabels: []` (only an API client writes it) reads "Saved" on opening, but the Editor omits an empty list, so after an edit and its undo the footer still reads "Unsaved changes" until a Save.
- A file dropped just outside a zone navigates the tab away (existing control behaviour; several zones make it likelier).
- Drag mode at 360 px: the label list is above up to 12 stacked pictures, so placing on a low picture means scrolling back.
- Other changes add types to the same registry and picker tests; a later merge needs new lists, counts and heights.
