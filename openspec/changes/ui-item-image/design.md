# Design: image item

## Context

The registry (`items/registry.ts`, 15 entries ending `link`, `embed`, `label-pictures`), the draft flow (web-content-items R15 to R17), `onBusy` and `registerCheck` (R7), `ui/MediaUpload` (web-media), `ui/LessonItemView.tsx` and the catalogue row `image` (group "Material", icon `tImage`, names and description in `en.json` and `ru.json`) exist. The backend stores `{mediaId, caption?, alt?}` and gives a student `{url: "/api/media/<mediaId>", caption?, alt?}` (item-image R1); `GET /api/media/{id}` answers the owner, an entitled student, a share previewer and an admin, with `Content-Disposition: inline` and a `sandbox` CSP. Closest models: `items/labelPictures/` (an uploaded image, `MediaUpload` in an Editor, a focus wrapper, `PictureFrame`) and `items/link/` (a draft type with plain fields). See proposal.md "Why".

## Goals / Non-Goals

Goals: the sixteenth entry with its Editor and View as the specs say; the one optional registry field `draftFocus`; the "Lesson" line of `design-code.md`. Non-goals: proposal.md "Out of scope"; any change of `ui/MediaUpload.tsx` (PR #940 edits it near `:188-211`), of `web-media`, of tokens, of `ItemForm`.

## Decisions to check

The engineer reads these first: **D1** `draftFocus` (a draft of Image focuses "Choose file", a change of the shared draft opening); **D2** a failed image always shows the message, and the alt text when there is one; **D3** no `MediaUpload` entry in `design-code.md` (the text below goes to #816); **D4** the "Lesson" line of `design-code.md` changes (line 375). No token, radius, shadow or dependency is added (D5).

## Decisions

1. **Files**, all new under `frontend/src/items/image/`: `entry.tsx`, `Editor.tsx`, `View.tsx`, `ImageFrame.tsx` (the placeholder, loaded and failed states, shared by the Editor and the View), `messages.ts` (the check and the 400 mapping), `project.ts` (`project`, `outlineText`, `mediaUrl`), `limits.ts` (1000, 300), `*.module.css`. `mediaUrl` and the placeholder logic of `items/labelPictures/PictureFrame.tsx` may move to a shared module under `items/` with no behaviour change for Picture labels, or be copied (D15); the View needs its own own-ratio frame with a retry, so `ImageFrame` is new either way.
2. **The entry.** Code, names and icon from the catalogue (`catalogueRowOf('image')`), `initialPayload: () => null`, `draftPayload: () => ({})` (a new object each call, no `mediaId`), `draftFocus: 'editor'`, no `answerBody`, `check` or `AnswerResult`; appended last in `ITEM_TYPES` after `labelPicturesEntry` (sixteenth, index 15). The picker takes its order from the catalogue: Material shows Theory, Image, Video, Link, Embed; "Picture labels" stays the last picker entry.
3. **`draftFocus` (D1).** An optional field of the entry type: `draftFocus?: 'editor'`. When a pick opens a draft (`openDraft` in `pages/LessonPage.tsx`, web-content-items R15-S1, R15-S3), the page focuses the first tabbable control inside the Editor's region (natively focusable, `tabindex` not `-1`, not disabled, visible; for Image in practice "Choose file", never the `tabindex="-1"` zone or group wrapper before it) after the Editor has mounted, and the Title field when the entry has no field or the Editor has no tabbable control. A type with a starting payload never reads it (R2-S14). The tab order is unchanged (R15-S2). A paste on the page-wide control needs the focus outside an editable field (web-media R1-S8), which is why the Title field cannot keep the focus.
4. **Payload the Editor emits.** `{mediaId, caption?, alt?}`; `caption` and `alt` as typed and never trimmed, left out when `isBlank`; `mediaId` is the state's id, absent in a draft with no file. The fields take the payload's values again only when they differ from what they would send (Discard, "Load saved version"), as the link Editor does (web-item-link R1-S8). The Editor is keyed by the pane's `resets` counter (it already is), so every confirmed Discard remounts it and aborts a running upload.
5. **Upload, replace, busy (D7, D14).** With no `mediaId` the Editor shows `MediaUpload` (`kind="image"`, `endpoint="teacher"`, `pageWidePaste`, label "Image file"); with one it shows the image and the quiet "Replace image", which swaps in the control (also `pageWidePaste`) and "Keep the current image". `onBusyChange` of the control calls `onBusy` (and only it: the Editor never calls `onBusy` from a mount effect, so the StrictMode order of `ItemForm`'s `mounted` mark, #667 F4, does not matter). A success swaps `mediaId`, closes the control, announces "Image uploaded." in a polite hidden status (changed text each time) and moves focus to "Replace image" only when focus was in the control or on `<body>`. "Keep the current image" aborts a running upload (`onBusy(false)`) and moves focus to "Replace image". A canceled or failed replacement leaves the stored id, so Save sends it (reading 1 of the proposal). The old file is never touched.
6. **The check and the messages (D6).** `registerCheck` returns `{"payload.mediaId": ["REQUIRED"]}` when no `mediaId`; nothing else is checked on the client (lengths are the server's). `messages.ts` maps both the check and a 400: `payload.mediaId` `REQUIRED` and `INVALID_FORMAT` have their own texts, `payload.caption` and `payload.alt` `TOO_LONG` name the limit through `Intl.NumberFormat`, every other known code shows `fieldErrors.<code>`, and a path or code the Editor cannot place marks nothing, so the shared count rule adds the footer banner (web-content-items R7-S13, R7-S14). The upload area is a `role="group"`, `tabindex="-1"` wrapper named by a hidden "Image file", with `aria-invalid` and `aria-describedby` for its `FieldErrors` line, around the control or "Replace image"; the shared error focus (`EditorPane`) lands on it as the first marked control. The message at the area leaves when a new file arrives (reading 2); caption and alt text messages stay until the next Save.
7. **`project` and `outlineText`.** `project(payload)` = `{url: mediaUrl(mediaId), caption?, alt?}`: the url only for a canonical lowercase UUID, caption and alt only when they are non-blank strings, `{}` otherwise; total over `null` and unknown shapes, never throwing. `outlineText` = the first non-blank line of the caption, else of the alt text, else `""` (a line is blank by `items/isBlank.ts`, Java whitespace, so a U+00A0 line is not blank and R1-S6 and the View agree; the line is cut of that whitespace set at both ends, never by JS `trim()`) (the row shows the type name alone; a text "Image" would read "Image Image"; this departs from the video entry's text fallback).
8. **The View (D2, D8, D9).** One `<figure>`: `ImageFrame`, then `<figcaption>`; then the native link. `ImageFrame` holds the state of one URL (`loading`, `loaded`, `failed`, reset when the URL changes): `loading` shows the 4:3 frame and the `<img>` (lazy, `decoding="async"`, laid out over the frame and invisible: `opacity: 0`, absolutely positioned inside it, never `display: none` or `hidden`, which stop a lazy load in Chromium and WebKit); `loaded` shows only the image with `max-inline-size: 100%`, `block-size: auto`, `min-inline-size: 0`; `failed` keeps the frame with the alt text inside (content `lang`) and under it `ErrorWithRetry` (`retryVariant="secondary"`, `busy` while the retry loads, message "The image could not be loaded."). A retry remounts the `<img>` (a key per attempt, no cache-busting query); on success focus moves to "Open full size", on failure it stays on "Try again". `alt` is the payload's alt text or `""`. The figure has `min-inline-size: 0` and the caption `overflow-wrap: anywhere`. In the Editor the same `ImageFrame` is capped at `--thumbnail-width` wide (D5) with no link.
9. **UI language and content language.** The View sets the content `lang` on the caption and the alt text and the UI language on the link, its hidden suffix, the failure message and the muted line (the preview box root carries the course's `lang`, as in Picture labels).
10. **The student page** mounts the bare View on server content, as every answerless entry does; nothing is added there. The lesson preview page and "How students see it" go through the same `LessonItemView` and `ItemPreview`.
11. **Tests.** Vitest for `project`, `outlineText`, the entry, the Editor, `messages.ts` and the View (`ImageFrame` states with a fake `load` and `error`); Playwright `frontend/e2e/itemImage.spec.ts` against the real backend for the scenarios that name it, and with `page.route` for held, failed and sized files (the real file in R3-S3 has a known natural size). A scenario about a real clipboard is a live check, not a test.

No new dependency. No Flyway migration.

## Existing tests this change edits

Rule: every full list of types gains "Image" in its place (Material: Theory, Image, Video, Link, Embed) and every count of registered types goes from fifteen to sixteen; "last entry" stays "Picture labels"; picker viewport heights are raised for the sixteenth entry with a margin for Linux fonts (the implementer measures). No assertion is dropped and no THEN weakened.

- Unit: `ui/ItemPicker.test.tsx` (web-content-items R2, R7, R12), `items/registry.test.tsx` (R7), `items/testOnlySetup.test.ts` (R13-S4), `pages/ItemEditor.test.tsx` (R7-S1), `ruPages.test.tsx` (R2-S19), `items/{free-text,true-false,reorder,sort,wordBox,labelPictures}/registered.test.tsx` and `items/{video,link,embed}/entry.test.tsx` (the registry length), the draft-opening tests of `pages/LessonPage` (R15-S1, R15-S3, R15-S5 keep the Title focus for their stubs).
- E2E: `items.spec.ts`, `russianFit.spec.ts` (R2-S19), `itemWordBox.spec.ts` and `itemSort.spec.ts` (R4-S1), `itemLabelPictures.spec.ts` and `itemEmbed.spec.ts` if they name a count.
- The list may be incomplete: the implementer runs the suites and names any other edit under the same rule. `e2e/fixtures/typeCatalogue` and `items/catalogue.test.ts` build from the catalogue and are expected unchanged.

## UI design

### Screens touched

- The teacher's lesson page: the type picker (a new entry "Image"), the outline row, the editor pane (a new Editor) and its "How students see it" box, and the start of every draft (the optional `draftFocus`).
- The lesson preview page and the student's lesson page: the View.
- `design-code.md`: the "Lesson" line.

### Layout (desktop and 360 px)

The editor is the existing pane: one column, or from an editor of 50rem two columns with the sticky preview beside the form. Order inside the type's Editor: the upload area (the control, or the image with "Replace image"), then Caption, then Alt text with its hint, then the shared footer. The Title field of `ItemForm` stays above. The control is the first block so a pasted or picked image does not push the focused button away; caption and alt text are shown also with no image so the layout does not jump when the image arrives. At 360 px everything stacks in one column and the hint wraps under "Choose file".

```
Title (optional)        [                                   ]
Image file
  +- - - - - - - - - - - - - - - - - - - - - - - - - - +
  [Choose file]  or drop an image here, or paste it
  JPEG, PNG, WebP or GIF, up to 10 MB.
  +- - - - - - - - - - - - - - - - - - - - - - - - - - +
  once a file exists the control is replaced by:
  [Replace image]
  +--------+
  | image  |      (at most --thumbnail-width wide)
  +--------+
Caption (optional)     [                                   ]
Alt text (optional)    [                                   ]
  Describes the image for people who cannot see it ...
                                             [Save] [Discard]
```

Student view (text column `--reading-width`):

```
Item title (h3)
+------------------------------------+
|                                    |   loading: 4:3 frame, muted icon
+------------------------------------+
A red bus in London                       caption, muted --text-base
Open full size                            link, accent
```

After load the frame becomes the image at its own ratio, up to the column width (a portrait page is taller than the column).

### States per screen

- Editor: draft with no image (the control, empty fields, "Not saved yet", muted preview line); uploading (progress, "Cancel", "Choose file" disabled, Save disabled with the note "Wait for the upload to finish"); image present (image block, "Replace image"); replacing (the control, "Keep the current image", the image stays); upload error or canceled (the control's own message); the image loading and failed in the Editor; errors at the upload area, caption and alt text; "Saved" and "Unsaved changes".
- View: placeholder (loading); loaded (landscape, portrait, small); failed with alt text; failed with no alt text; no usable image (one muted line).
- "How students see it": the same View in the sunken box (placeholder on sunken: its divider edge and icon read, as the video frame); a draft shows the muted draft line.
- Outline row: caption, alt text, or the type name alone; the draft row "Not saved yet".

### Copy (i18n keys and text)

Keys under `items.image`, every message ending with a full stop. Other codes fall back to `fieldErrors.<code>`.

| Key (`items.image.`) | en | ru |
|---|---|---|
| `file` | Image file | Файл изображения |
| `replace` | Replace image | Заменить изображение |
| `keep` | Keep the current image | Оставить текущее изображение |
| `uploaded` | Image uploaded. | Изображение загружено. |
| `caption` | Caption (optional) | Подпись (необязательно) |
| `alt` | Alt text (optional) | Альтернативный текст (необязательно) |
| `altHint` | Describes the image for people who cannot see it, and shows if it does not load. Leave it empty if the caption says the same. | Описывает изображение для тех, кто его не видит, и␣показывается, если оно не загрузилось. Оставьте пустым, если подпись говорит то же. |
| `errors.mediaId.REQUIRED` | Upload an image. | Загрузите изображение. |
| `errors.mediaId.INVALID_FORMAT` | Upload the image again. | Загрузите изображение ещё раз. |
| `errors.caption.TOO_LONG` | The caption is longer than {{max}} characters. Shorten it. | Подпись длиннее {{max}}␣символов. Сократите её. |
| `errors.alt.TOO_LONG` | The alt text is longer than {{max}} characters. Shorten it. | Альтернативный текст длиннее {{max}}␣символов. Сократите его. |
| `openFull` | Open full size | Открыть в␣полном размере |
| `loadFailed` | The image could not be loaded. | Не удалось загрузить изображение. |
| `editorAlt` | Uploaded image | Загруженное изображение |
| `previewEmpty` | The image appears here once you upload it. | Изображение появится здесь после загрузки. |

`␣` stands for U+00A0 in the `ru` texts. `{{max}}` is the limit (1000 or 300) through `Intl.NumberFormat` of the UI language ("1,000" and "300" in `en`, «1␣000» and «300» in `ru`). Reused with no change: `items.types.image.*` (R12-S3, R12-S4), `media.upload.*` (the upload control), `fieldErrors.*`, `ui.tryAgain` ("Try again", «Повторить попытку»), `content.opensInNewTab` ("(opens in a new tab)", «(откроется в новой вкладке)»), `items.editor.note.busy`, `items.draft.preview`.

### A11y (focus order, keyboard, aria-*)

- Editor DOM and Tab order: Title, "Choose file" (or "Cancel" while an upload runs, or "Replace image"), "Caption (optional)", "Alt text (optional)", "Save", "Discard". The upload area is a `role="group"` named by a hidden "Image file", `tabindex="-1"`, with `aria-invalid` and `aria-describedby` for its message when marked.
- Focus: a draft of the type starts on "Choose file" (D1); "Replace image" opens to "Choose file"; "Keep the current image" and a success return to "Replace image" (a success only when focus would otherwise be lost); an error puts focus on the first marked control in document order, the upload area when it is marked. Never `<body>`.
- Field errors: `aria-invalid` and `aria-describedby`, no `role="alert"` in the Editor; the upload status "Image uploaded." is a polite hidden status.
- View: `<figure>` and `<figcaption>`; the `<img>` has `alt` (the alt text or `""`); the failure message is a `role="alert"` once per image; "Try again" keeps focus while pending (`aria-disabled`, never native `disabled`) and focus then goes to "Open full size"; the link is a native `<a target="_blank" rel="noopener noreferrer">` with the hidden suffix "(opens in a new tab)", the visible name only "Open full size".
- Content text (caption, alt text) carries the course's `lang`; UI text the UI language. Native elements only, no key handlers.

### Components and tokens

Reused: `MediaUpload`, `TextArea`, `FieldErrors`, `ErrorWithRetry`, `Button`, `LiveStatus`, `PlainText`, the `tImage` icon, the type icon and names from the catalogue. New: `ImageFrame` (the placeholder, loaded and failed states, with a retry). **No new token** (D5): the Editor's image uses `--thumbnail-width`; the View uses `--reading-width`'s column, `--space-inline`, `--text-base`, `--color-text-muted`, `--color-surface-sunken`, `--color-divider`, `--border-width`, `--radius`, `--icon-size-placeholder`, `--color-accent`, `--underline-offset`, `--focus-offset`; the upload control keeps `--progress-height`, a token the design code lists for the lesson step bar only.

**`MediaUpload` component entry (D3, text for the design-code sync issue #816; not written to `.agents/design/` by this change).** `MediaUpload` (`src/ui/MediaUpload.tsx`) is the upload control of the teacher's and the student's forms (web-media): a `role="group"` named by its label; a dashed zone (`--border-width` dashed `--color-control-border`, `--radius`, `--color-surface`, padding `--space-group`) with the secondary button "Choose file", a hint line and a formats line (`--text-small`, muted); a drag over the zone shows a `--border-width-strong` solid `--color-accent` edge and `--color-accent-subtle` fill with no change of size; a file row with the name and size, a progress bar (track `--color-divider`, fill `--color-accent`, height `--progress-height`, which therefore also names the upload bar, not only the lesson step bar) with a percent, and a quiet "Cancel"; notices: a neutral status line and a danger error line with the alert icon at `--text-small`; and a muted library line "Library: used of quota". A status region is always in the page so its text is announced.

### Visual plan per screen and state

Hierarchy (all screens): primary is the image itself; secondary the caption; tertiary the alt hint, the formats, the library line and the link. Tokens: all existing; none added or changed (C5). Not planned by name: the lesson preview page (the same View as the student page) and the shared-preview route.

**Editor, new draft, no image (desktop, 360).**
- One column (two columns from an editor of 50rem, preview right as today): Title (shared), the control (label "Image file"), Caption (textarea, 3 rows), Alt text (textarea, 2 rows, hint), the footer ("Not saved yet", Save, Discard). Focus rests on "Choose file" with the focus ring.
- Primary "Choose file" (secondary button in the zone); caption and alt text secondary; hint `--text-small` `--color-text-muted`. Fields `--space-block` apart (`flush` and a flex gap as `items/link/entry.module.css .fields`). The control is capped at `--content-width`, full width at 360, its hint wraps under the button.
- The preview column shows `items.draft.preview`; no image block exists (no placeholder box when nothing is uploaded).

**Editor, uploading (also replacing).**
- The control as #476: file row, bar (`--progress-height`, track `--color-divider`, fill `--color-accent`), percent, quiet "Cancel"; "Choose file" disabled; Save natively disabled with the note "Wait for the upload to finish".
- On replace the old image stays visible until the new id arrives, then it swaps and shows its own loading state; nothing moves, the control only grows downward.

**Editor, image present (saved item or after an upload).**
- The quiet "Replace image" stands in the control's place, and under it the image block: `ImageFrame` at most `--thumbnail-width` wide (D5), its own ratio, `block-size: auto`, never upscaled, not cropped, `--border-width` `--color-divider` edge, `--radius`; no card, no shadow; `alt` the alt text, else "Uploaded image". Loading: the 4:3 sunken frame with `tImage` at `--icon-size-placeholder`; failed: the same frame and the danger `ErrorWithRetry`.
- Then Caption, Alt text, footer; "Saved" when clean.
- Replacing: the control above the quiet "Keep the current image" with `--space-button-gap` or more between them.

**Editor, errors (400 or `registerCheck`).**
- `mediaId` `REQUIRED` or `INVALID_FORMAT`: the danger `FieldError` look (alert icon `--icon-size-small`, `--text-small`, `--color-danger-text`) in the upload area under the control; the group is `aria-invalid`, focus goes there. Caption and alt text `TOO_LONG`: the textarea's own error (strong danger border, icon, message). No footer banner when each key has a mark.

**Student view, loading (placeholder).**
- `<figure>` with the frame: full width, `aspect-ratio: 4 / 3`, `--color-surface-sunken`, `--border-width` `--color-divider`, `--radius`, a centred `tImage` at `--icon-size-placeholder` in `--color-text-muted`, `aria-hidden`. The `<img>` is in the DOM (lazy, `decoding="async"`) laid out over the frame with `opacity: 0` (never `display: none` or `hidden`), so it loads; the Playwright proof runs in Chromium and WebKit with an image below the fold (R3-S2). The caption and the link are already rendered (no shift for them); the item title `h3` is above as `LessonItem` draws it.

**Student view, loaded (landscape, portrait, small).**
- The frame is removed and the image shown: `max-inline-size: 100%`, `block-size: auto`, left-aligned, the hairline edge and `--radius`; a portrait page is taller than the column, a small image stays small.
- Caption: `<figcaption>`, `--text-base`, `--color-text-muted`, `--line-height`, `overflow-wrap: anywhere`, `--space-inline` under the image, content `lang`. Link "Open full size": `--text-base`, `--color-accent`, `--underline-offset`, `align-self: flex-start`, hover `--color-accent-hover`, `--space-inline` under the caption. A flex column with `gap: var(--space-inline)` (as the video View).

**Student view, failed (with alt text, without).**
- The same 4:3 frame (so placeholder to failed does not shift); with alt text: the alt text inside, `--text-base`, `--color-text`, start-aligned, padding `--space-group`, content `lang`; without: the icon only. Under it the danger `ErrorWithRetry` ("The image could not be loaded.", secondary "Try again"). The frame grows with a long alt text (`aspect-ratio` is a preferred ratio and never clips). Caption and link stay as in the loaded state.

**"How students see it" and the lesson preview page.** The same View in the sunken box (padding `--space-group`, 300 ms delay). A saved item with no valid `mediaId`: one muted `--text-base` line (`items.image.previewEmpty`, UI `lang`), as theory's `.empty`.

**Outline row.** The existing row (`tImage`, short name "Image" / «Картинка», text): the text is the caption's first non-blank line, else the alt text's, else empty (blank by `isBlank`, no `trim()`); normal text colour (not the muted draft style); wraps, never clamped.

### Live-check items

For the PR "Live check" block (agents cannot do them):

- **LC1.** `/teacher/courses/<c>/lessons/<l>`, teacher, `en`, Chrome and Safari: add an Image item, take a real screenshot (Cmd+Shift+4 to the clipboard, or Win+Shift+S) and press Ctrl+V or Cmd+V at once, with no click (focus is on "Choose file"), and again after a click on the page body: the upload starts and the image shows. Reason: synthetic `ClipboardEvent` tests prove the handler, not the real clipboard or the focus path (web-media D6, D14).
- **LC2.** Same route, Safari (macOS and iOS if available): a real JPEG with EXIF rotation, a PNG, a WebP and a GIF: the image shows upright in the editor and in "How students see it"; a large WebP (the PNG re-encode may pass 10 MB, decision D11, follow-up #480). Reason: canvas, `createImageBitmap` and WebP encoding differ in WebKit.
- **LC3.** `/student/courses/<c>/lessons/<l>`, a real student, 360 px, `en` and `ru`: a portrait textbook page and a small screenshot: no horizontal scroll, never wider than the column, the caption wraps, "Open full size" opens `/api/media/<id>` in a new tab and the file can be zoomed (the response carries the `sandbox` CSP and `nosniff`; its rendering is not verified). Reason: the shot list is desktop only.
- **LC4.** Same page, DevTools "offline" or blocking of `/api/media/*`: the failed state (with alt text, without), "Try again" reloads and focus lands on "Open full size"; on Slow 4G the placeholder, then the image with the shift. Reason: states a stub cannot make real.
- **LC5.** `/teacher/courses/<c>/lessons/<l>?item=<id>`, teacher, 1280 and 360, `ru`: a portrait image with the sticky preview from a 50rem editor (a tall column scrolls fully, "Open full size" reachable), the width cap of the editor's image, long `ru` hint and error messages wrap. Reason: layout under real content; not in the shot list.
- **LC6.** Keyboard and screen reader (VoiceOver Safari, NVDA): Tab order Title, Choose file (or Cancel while uploading), Caption, Alt text, Save, Discard, then the preview's link; Save pressed with no image focuses the upload area and the description "Upload an image." is read once; the alt text is read from the `<img>`. Reason: `aria-invalid` on a group and description reading differ by reader.
- **LC7.** 200% zoom and reduced motion on the editor and the student view: states still visible, no horizontal scroll.
- **LC8.** An animated GIF in the student view (decision D12): it loops and does not hurt the page.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- `project-rules.md` base rules: "All colours, fonts, sizes, spacing, radii and shadows are tokens ... CSS has no raw colours and no raw px or rem lengths ... `.ts` and `.tsx` files have no inline styles; pages in `frontend/src/pages/` import no CSS and set no `className`." "Buttons never touch fields, cards or each other."
- `project-rules.md#Resolved conflicts`: C3 "Reuse an existing token first; add a new token only when none fits, as a role-named token"; C5 "Changing, renaming or deleting [`--radius`, `--shadow-overlay`] or any other existing token, is an engineer decision"; C6 reduced motion keeps state feedback; C7 native elements first; C9 and C18 touch floor 24 CSS px, controls `--control-height`; C10 "a message says what happened and how to fix it"; C14 "Empty states are text plus a `src/ui/` action. No image assets" (the placeholder icon is an inline SVG component, not an asset).
- `design-code.md#Direction`: "One accent ... for actions and place, never for status"; "Status is never colour alone: success, neutral and danger always carry an icon and a word."
- `design-code.md#Space and shape`: "A box is a surface fill plus a divider; a card is not wrapped around everything"; "Shadow only on overlays"; "Parents lay children out with `gap`; components do not carry outer margins."; "Disabled = `--opacity-disabled`, `cursor: not-allowed` and the native `disabled` attribute".
- `design-code.md#States`: Focus ring "`--border-width-strong` outline in `--color-focus-ring` at `--focus-offset`"; Loading "Page loading is the text 'Loading…' ... no spinner or skeleton"; Error "an alert icon at `--icon-size-small` and the message below it in danger text at `--text-small`; `aria-invalid="true"` and `aria-describedby`"; Empty "text that says what is missing".
- `design-code.md#Components/Fields`: "A field is a label (600), the control, an optional hint (`--text-small`, muted) and an error, with `--space-adjacent` between them; fields in a form are `--space-block` apart"; "Optional fields get '(optional)' in the label".
- `design-code.md#Components/Lesson and homework (student)` (after the line edit of decision D4): "The text column is `--reading-width` ... an image keeps its own aspect ratio up to the text column width and is never upscaled, with the 4:3 frame (a muted placeholder with a `--icon-size-placeholder` icon) only until it has loaded; a caption in muted `--text-base`".
- `design-code.md#Components/Builder` (Editor): "The student preview is 'How students see it', a `--color-surface-sunken` box in `--text-reading`"; the editor footer: Save, Discard and the status note; two columns from an editor of 50rem.
- `design-code.md#Components/Banner`: "Error banners are `role="alert"`; success and neutral banners are `role="status"`."
- `design-code.md#Accessibility`: "When the pressed control disappears, focus moves to a named target, never to `<body>`"; "a field error keeps the focus on that field (web-client R17)"; "Content blocks in a lesson carry the course's `lang`; the UI carries the UI language".
- `design-code.md#Copy and languages`: "UI copy is neutral, sentence case, second person, no apologies"; ru: formal «вы», buttons infinitives, messages imperatives, "a non-breaking space (U+00A0) between a number and its unit", "text wraps and is never truncated", always ё; "Item type names are nouns" (Image / Изображение, short Картинка).
- `design-code.md#Layout and screens`: "At 360 every page fits without horizontal scroll (`specs/web-client` R7)"; "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping".
- `checklist.md#Images`: "An image element needs explicit `width` and `height` attributes" and "Below-fold images: `loading="lazy"`" (the first cannot be met: no stored dimensions); `#Forms`: "Never block paste"; `#Content Handling`: "Flex children need `min-width: 0`".
- `accessibility.md#Text alternatives (1.1)`: "Every image element has an `alt` attribute: a description when it carries meaning ..., or `alt=""` when it is decorative"; `accessibility-wcag22.md` Common ARIA patterns, Links: a link that opens a new tab says so (`content.opensInNewTab`); `accessibility.md#Error handling`: "Show each error under its field, set `aria-invalid="true"` ... and link the message with `aria-describedby`".
- `refactoring-ui-patterns.md#Interaction states`: "Loading: ... keep the layout size"; `#Form layout`: "One column for simple forms ... Labels above inputs".
- `visual-criteria.md` 4 and 6: "Is accent colour kept for actions and place, never for status ...?"; "Do empty, loading and error states keep the layout steady, with no jumps?"
- `critique-rubric.md` Nielsen 1, 5, 9 and the personas Sam (alt text, announcements, keyboard) and Casey (phone, slow connection); the persona to add from the specs: the student reading a textbook page on a phone.

### Shot list

All 1280x800, `en`, teacher unless stated, into `frontend/screenshots/ui-item-image/`; no "before" shots (new screens; the "Lesson" line change is text). Phone and `ru` are not shot (phone Playwright assertions and the live check).

Full screens (4):
1. `editor-saved-portrait.png`: the builder with a saved item, a portrait image, caption and alt text, the sticky preview beside it: the main working screen, hierarchy and the width cap of the editor's image.
2. `editor-draft-empty.png`: a new draft, no image: the control first with focus on "Choose file", empty caption and alt text, the preview line: the first state of the flow and its density.
3. `student-lesson.png`: the `/student/...` lesson page with a landscape image with caption and link above a theory item: the student reading column.
4. `student-portrait.png`: the same page with a portrait page image at column width: not shrunk into a box.

Element crops (each with one reason):
5. `view-placeholder.png`: the 4:3 frame with the icon, held loading (the placeholder look and its edge).
6. `view-small.png`: a small image next to the column width: never upscaled.
7. `view-failed-alt.png`: a failed load with alt text inside the frame, the alert and "Try again".
8. `view-failed-no-alt.png`: a failed load without alt text: the frame with the icon and the same alert.
9. `view-link-focus.png`: the focus ring on "Open full size".
10. `editor-uploading.png`: the bar at a held percentage with Save disabled and the footer note "Wait for the upload to finish".
11. `editor-replace.png`: the replacement open with the control and "Keep the current image", the image still shown.
12. `editor-errors.png`: `mediaId` `REQUIRED` with the messages of caption and alt text `TOO_LONG` at once (focus on the upload area).
13. `editor-invalid-format.png`: the "Upload the image again." state.
14. `outline-rows.png`: three rows: caption, alt text only, neither (the type name alone).
15. `preview-box.png`: "How students see it" with a landscape image (sunken on sunken).
16. `editor-image-failed.png`: the editor's image failed: the 4:3 frame at the `--thumbnail-width` cap with the alert, "The image could not be loaded." and "Try again".
17. `view-no-image.png`: the preview box over a payload with no usable image: the one muted line.
18. `picker-open.png` (added after visual review round 1, F5): the open type picker with the sixteen entries, "Image" second in Material.
19. `editor-replace-error.png` (added after visual review round 1, F6): a failed or canceled upload during a replacement: the control's own message, "Keep the current image", the stored image still shown.
20. `view-failed-no-caption.png` (added after visual review round 3, F8): a failed load with no caption: the frame, the alert, "Try again" and the gap above "Open full size".

Not shot, with the reason: the editor's loading state (the same frame as shot 5, capped at `--thumbnail-width`); landscape and portrait in the preview box and the lesson preview page (the same View as shots 3 and 4); `ru` and 360 px (live checks LC3 and LC5, phone Playwright assertions).

## Risks / Trade-offs

- **Paste right after adding** works only with the real clipboard in a real browser: a synthetic event proves the handler (LC1). `draftFocus` changes the shared draft opening; a bug there would move the focus of every draft, so R15-S1 keeps the Title focus for entries without the field.
- **Layout shift on load**: the 4:3 placeholder becomes a portrait page about 1.4 times the column width tall; a student's scroll position can jump if the image is above the viewport. Accepted by the issue; the payload holds no dimensions, so `checklist.md#Images` cannot be met.
- **Editor thumbnail size**: `--thumbnail-width` (10rem) keeps a portrait page from pushing the caption off the screen but is small for reading a screenshot; the teacher reads it in "How students see it" or the student view.
- **Safari WebP** may be re-encoded as PNG over 10 MB and refused (decision D11, #480).
- **An animated GIF** loops with no pause control (WCAG 2.2.2): accepted (decision D12).
- **The full-size tab** loads the file under `sandbox; default-src 'none'`: not seen rendering (LC3).
- **PR #940** edits `MediaUpload.tsx`; this change does not, so a later merge of `main` conflicts at most in lists and bundles.
