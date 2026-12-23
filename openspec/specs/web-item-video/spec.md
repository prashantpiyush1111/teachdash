# web-item-video Specification

## Purpose

The Video item (type `video`) in the web client: the teacher's editor of a YouTube address and an
optional title that says which video was recognised, the errors at its fields, and the student view
with the embedded player and a link to YouTube, in the preview box, the lesson preview, the student
lesson page and the outline row.

## Requirements

### Requirement: R1 The Video type, its draft and the editor fields

The client SHALL register the item type `video` as a type with no starting payload (a pick opens a local draft from `{url: ""}`). Its `Editor` has the text inputs "YouTube address" and "Video title (optional)" and emits `{url, title?}` on change, never on mount: `url` trimmed, a blank title omitted. While the address is one YouTube video (item-video R2), the line "Recognised: video <id>[, starts at <time>]" replaces its hint and is announced.

#### Scenario: web-item-video/R1-S1 The video entry
- **GIVEN** the application's registry (a unit test of the entry)
- **WHEN** the entry of the code `video` is read, `initialPayload` is called and `draftPayload` is called twice
- **THEN** it is the last entry of the registry (the twelfth, index 11, after Gap fill with a word box), its names are the keys `items.types.video.short`, `.full` and `.description` ("Video", "Video", "A YouTube video."; «Видео», «Видео», «Видео с YouTube.») and its icon is `tVideo`
- **AND** `initialPayload` returns `null`, and each call of `draftPayload` returns a new object `{"url": ""}`, whatever the content language is
- **AND** the entry has no `AnswerResult`, no `check` and no `answerBody`, and the picker lists it in the group "Material" after "Theory"

#### Scenario: web-item-video/R1-S2 The editor is two labelled text inputs, the first with a hint
- **GIVEN** a draft of the type `video`, UI language `en`, and in a second run a Russian course and UI language `ru`; a third run with a saved item whose payload is `{"url": "https://youtu.be/dQw4w9WgXcQ", "title": "Past simple"}` (a component test)
- **WHEN** the editor is shown
- **THEN** below the item's Title field stand a text input "YouTube address" («Адрес видео на YouTube») and a text input "Video title (optional)" («Название видео (необязательно)»), empty in the draft and holding the stored values in the third run; the video title carries the content language as `lang`
- **AND** in the draft the muted hint "The address of one video, for example https://youtu.be/dQw4w9WgXcQ" («Адрес одного видео, например https://youtu.be/dQw4w9WgXcQ») stands under the address and is its `aria-describedby`; the video title has no hint
- **AND** the address input has `type="text"`, `inputmode="url"`, `autocomplete="off"`, `autocorrect="off"`, `autocapitalize="off"` and `spellcheck="false"`; neither input has `maxlength` or a placeholder, and a paste is not prevented

#### Scenario: web-item-video/R1-S3 Each accepted address form is recognised before Save
- **GIVEN** the editor of R1-S2 over a draft, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher puts in turn each url of item-video/R1-S8 into the address
- **THEN** for each the line "Recognised: video <id>" («Распознано: видео <id>») with that url's id stands in place of the hint and is the input's `aria-describedby`, muted as the hint is, with no icon, and no request is sent
- **AND** after the address is changed to `https://vimeo.com/76979871`, to `https://youtu.be/dQw4w9WgXc` (10 characters) or cleared, the static hint is back and no "Recognised" line stands; no error message or mark appears while the teacher types

#### Scenario: web-item-video/R1-S4 The recognised line says where the video starts
- **GIVEN** the editor over a draft, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher puts in `https://www.youtube.com/watch?v=dQw4w9WgXcQ` with in turn `&start=90`, `&t=1h2m3s`, `&t=5`, `&t=3599`, `&t=3600`, `&t=359999`, `&t=0` and `&t=abc`
- **THEN** the line reads "Recognised: video dQw4w9WgXcQ, starts at <time>" (Russian «Распознано: видео dQw4w9WgXcQ, начало с <time>», the word «с» and the time joined by U+00A0) with the times `1:30`, `1:02:03`, `0:05`, `59:59`, `1:00:00` and `99:59:59`
- **AND** for `&t=0` and `&t=abc` the line has no start clause

#### Scenario: web-item-video/R1-S5 Each change emits the trimmed address and a title only when it is not blank
- **GIVEN** the editor over a saved item with the payload `{"url": "https://youtu.be/dQw4w9WgXcQ"}` and no unsaved changes (a component test)
- **WHEN** it mounts, then the teacher types two spaces before the address and a space after it, then types three spaces into the video title, then types "  Past  simple " into the video title, then clears it
- **THEN** the mount calls no `onChange`; each change calls `onChange` once with `{url}` or `{url, title}`, `url` without the outer whitespace (`String.prototype.trim`), a blank title leaving no `title` key and any other title exactly as typed
- **AND** after the spaces around the address and the blank title the note reads "Saved" and "Discard" is disabled, the fields still showing what was typed, and the recognised line stays, since the trimmed address is what is read
- **AND** after "  Past  simple " the note reads "Unsaved changes", and after it is cleared "Saved" again

#### Scenario: web-item-video/R1-S6 The fields are rewritten only when the payload no longer matches them
- **GIVEN** the editor of R1-S5 in its editor pane, with the address typed with outer spaces and another video title typed (a component test)
- **WHEN** in a first run a Save succeeds with the payload equal to what was sent, then the teacher changes the title again and confirms "Discard changes"; in a second run the Save is answered 409 `VERSION_CONFLICT` (web-content-items R8-S15) and the teacher confirms "Load saved version" (R8-S17); in a third run "Save" is refused for a video title of 201 characters and the teacher confirms "Discard changes"
- **THEN** in the first run the typed spaces, the caret and the focus stay after the Save
- **AND** after "Discard changes" or "Load saved version" the fields show the saved address and title (an empty field for no title)
- **AND** in the third run the message and the mark of the video title are gone after "Discard changes"

#### Scenario: web-item-video/R1-S7 The recognised line is announced once, after a pause, and never on mount
- **GIVEN** the editor over a saved item with a recognised address (a component test with fake timers)
- **WHEN** it mounts, then the teacher changes the video id, types on within one second and then stops, then types into the video title and adds `&si=x` to the address, then adds `&t=30`, then clears the address, then puts the same address back; in further runs the address is changed to one that is not recognised within one second of an edit, and the payload is reset to the saved one, as "Discard changes" and "Load saved version" do (R1-S6), once after the line was written and once within one second of an edit of the id, and then the discarded address is typed again
- **THEN** a visually hidden `role="status"` region is in the DOM from the mount and holds no text at the mount
- **AND** one second after the last edit of the address it holds the recognised line of the new id, once; nothing is written before that
- **AND** the video title and `&si=x` write nothing, since the id and the start are the same; `&t=30` writes the line with "starts at 0:30" after one second
- **AND** clearing the address, or changing it to one that is not recognised, empties the region at once and cancels a pending timer, so nothing is written later
- **AND** the same address put back after the region was emptied is written again after one second
- **AND** a reset of the payload empties the region and cancels a pending timer, so nothing is announced then; the discarded address typed again is written after one second

#### Scenario: web-item-video/R1-S8 The keyboard goes through the fields in order
- **GIVEN** a saved video item with unsaved changes, in the editor at 80rem and wider (a browser test, the player stubbed)
- **WHEN** the teacher tabs from the Title field
- **THEN** focus goes to the address, then the video title, then "Save" and "Discard", and then into the "How students see it" box, in DOM order
- **AND** Enter in either input submits the editor form as "Save" does (web-content-items R7-S12)

#### Scenario: web-item-video/R1-S9 A new video item is created by the first Save, against the real backend
- **GIVEN** the real backend, a teacher with a lesson part holding no item and the picker open, at 1280 CSS px (`desktop-chromium`) and at 360 CSS px (`phone-chrome`, `phone-safari`), requests to `https://www.youtube-nocookie.com/**` answered by a local stub page (a browser test)
- **WHEN** the teacher activates "Video", puts `https://youtu.be/dQw4w9WgXcQ?t=90` into the address, types "Past simple" into the video title and presses "Save"
- **THEN** the pick sends no request; before "Save" the line reads "Recognised: video dQw4w9WgXcQ, starts at 1:30"; "Save" sends exactly one `POST` with the body `{"type":"video","payload":{"url":"https://youtu.be/dQw4w9WgXcQ?t=90","title":"Past simple"}}` and no item `title`
- **AND** the note reads "Saved" and the outline row reads "Video, Past simple"

#### Scenario: web-item-video/R1-S10 The editor fits a phone in English and Russian
- **GIVEN** the item of R1-S9 with a start time, in the editor at 360 CSS px, in `en` and in `ru`, and again with the address message of R2-S2 shown (a browser test, the player stubbed)
- **WHEN** the editor is shown and each field is focused in turn
- **THEN** the page has no horizontal scroll, the hint, the recognised line, the label and the message wrap inside the column, each input is as wide as the column, and the focused field is not hidden by the sticky footer or the tab bar

### Requirement: R2 Errors: the check before Save and the backend 400 at the field

The Editor's check SHALL stop Save before any request on a blank address (`REQUIRED`), one over 2000 characters (`TOO_LONG`), one that is not one YouTube video (`INVALID_FORMAT`, pointing to the Link item) and a video title over 200 (`TOO_LONG`). The same messages serve a backend 400 at `payload.url` and `payload.title`. While the Editor stays mounted and no new answer arrives, the address message and mark go once the address is edited; the title message stays until the next Save.

#### Scenario: web-item-video/R2-S1 A blank address stops the Save
- **GIVEN** a video draft with the address empty, in a second run spaces only, in UI language `en` and `ru` (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** no request is sent, the address is marked `aria-invalid="true"` and described by its hint and then the message "Enter the address of the video." («Введите адрес видео.») under the hint, with no `role="alert"`, and focus moves to the address
- **AND** no footer banner is shown and the note does not change

#### Scenario: web-item-video/R2-S2 An address that is not one YouTube video points to the Link item
- **GIVEN** a video draft, UI language `en`, and in a second run `ru`, one run for each url of item-video/R2-S5, R2-S7 and R2-S8, and of R2-S6 except those that differ from a valid one only by outer whitespace (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** no request is sent, and the address is marked, focused and described by "Enter the address of one YouTube video, starting with https://. For another site, add a Link item." («Введите адрес одного видео на YouTube, который начинается с https://. Для другого сайта добавьте элемент «Ссылка».», «на» and «YouTube», and «с» and «https://», joined by U+00A0)
- **AND** every url of item-video/R2-S4, and a valid one with outer whitespace, passes the check and is sent trimmed

#### Scenario: web-item-video/R2-S3 Values over the limits, and all errors together
- **GIVEN** a video draft, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher presses "Save" with in turn a trimmed address of 2001 characters, a video title of 201 characters, both of these, and then an address of 2000 characters that is a YouTube video with a title of 200
- **THEN** the address shows "The address is longer than 2,000 characters. Use a shorter one." («Адрес длиннее 2 000 символов. Укажите более короткий.») and the title "The video title is longer than 200 characters. Shorten it." («Название видео длиннее 200 символов. Сократите его.»), the number formatted for the language and joined to its noun by U+00A0 in Russian
- **AND** with both, both messages stand at once and focus moves to the address, the first marked field; with only the title, focus moves to the video title; no request is sent
- **AND** at exactly 2000 and 200 one request is sent

#### Scenario: web-item-video/R2-S4 The address message goes when the address is edited, the title message stays
- **GIVEN** a video draft after a refused "Save" with a message at the address and at the video title, the Editor staying mounted (no crossing of 64rem) and no new answer arriving (a component test)
- **WHEN** the teacher types one character into the address, then changes it to a valid url, then back to the refused one, then edits the video title, and presses "Save" again
- **THEN** at the first edit of the address its message and mark are gone, the hint or the recognised line standing alone, and they do not come back before the next Save, so in these conditions the message never stands next to "Recognised"
- **AND** the removal shows no footer banner and moves no focus
- **AND** the title message and mark stay while the teacher types, and the second "Save" shows again whatever the check finds then

#### Scenario: web-item-video/R2-S5 A backend 400 is shown at the field of its path
- **GIVEN** a video item with a valid address and unsaved changes, the save answered by a stubbed 400 `VALIDATION_FAILED` with one error per run, UI language `en` and `ru` (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** `payload.url` `REQUIRED`, `TOO_LONG` and `INVALID_FORMAT` show the messages of R2-S1, R2-S3 and R2-S2 at the address, and `payload.title` `TOO_LONG` that of R2-S3 and `REQUIRED` "Enter a title or clear the field." («Введите название или очистите поле.») at the video title
- **AND** `INVALID_TYPE` at either path shows the generic message `fieldErrors.INVALID_TYPE` at that field
- **AND** in each run the field is marked and focused, the typed values stay and no footer banner is shown; an edit of the address removes its message as in R2-S4

#### Scenario: web-item-video/R2-S6 An error that belongs to no field shows the footer banner
- **GIVEN** a video item with unsaved changes, the save answered 400 with in turn `payload` `INVALID_FORMAT` and `payload` `UNKNOWN_FIELD` (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** neither input is marked, the footer banner "Some of the entered values are not valid." is shown (web-content-items R7-S13) and the typed values stay

### Requirement: R3 The student view: the player frame and the link to YouTube

The `View` SHALL show the video title, if any, a 16:9 full-width iframe of `https://www.youtube-nocookie.com/embed/<videoId>` (`?start=<n>` with a start) over a muted placeholder, and below it the link "Watch on YouTube", always visible, since a blocked player cannot be detected. With no valid video id it SHALL show only a muted line. `project` SHALL give `{provider, videoId, startSeconds?, title?}` from the url as item-video R1 does, and never throw.

#### Scenario: web-item-video/R3-S1 The iframe has exactly these attributes
- **GIVEN** the contents `{"provider": "youtube", "videoId": "dQw4w9WgXcQ", "startSeconds": 90}` and, in a second run, one with no `startSeconds`, and in further runs one with `startSeconds` `"90"`, `0`, `-1` and `1.5` (a component test of the `View`)
- **WHEN** the `View` is shown
- **THEN** there is one `iframe` with `src` `https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?start=90`, in the second run `https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ`
- **AND** it has `loading="lazy"`, `sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"`, `allow="encrypted-media; picture-in-picture; fullscreen"`, `allowfullscreen` and `referrerpolicy="strict-origin-when-cross-origin"`
- **AND** in each further run the `src` has no `?start` and the `href` of the link no `&t`

#### Scenario: web-item-video/R3-S2 The link to YouTube is always there
- **GIVEN** the first two contents of R3-S1, each with every mix of content language `en` and `ru` and UI language `en` and `ru`, among them an English course with the Russian UI and a Russian course with the English UI, and with an empty content language (a component test)
- **WHEN** the `View` is shown, before and after the iframe's `load`
- **THEN** below the frame stands a link with the visible text "Watch on YouTube" («Смотреть на YouTube», «на» and «YouTube» joined by U+00A0), `target="_blank"` and `rel="noopener noreferrer"`, whose accessible name ends with the visually hidden "(opens in a new tab)" of the existing key `content.opensInNewTab`, with no icon
- **AND** its `href` is `https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=90s`, and without a start `https://www.youtube.com/watch?v=dQw4w9WgXcQ`
- **AND** in every mix, and with an empty content language, the link has `lang` = the UI language, the hidden suffix inside it

#### Scenario: web-item-video/R3-S3 The titles of the view and of the frame, in their languages
- **GIVEN** a content with the title «Разбор «Ёлки»: падежи», content language `ru` and UI language `en`; in a second run a content with no title and UI language `en` and `ru`; in a third run the first with an empty content language (a component test)
- **WHEN** the `View` is shown
- **THEN** in the first run the title stands above the frame as a paragraph, not a heading, and the iframe's `title` is that text, both with `lang="ru"`
- **AND** in the second run no paragraph is drawn and the iframe's `title` is "YouTube video" («Видео на YouTube», «на» and «YouTube» joined by U+00A0) in the UI language, with `lang` = the UI language
- **AND** in the third run neither the paragraph nor the iframe has a `lang` attribute

#### Scenario: web-item-video/R3-S4 The placeholder stands until the frame loads, and only a new address reloads it
- **GIVEN** the preview box of a video item with a title, at 360 CSS px, the stub's answer held (a browser test; its component part fires `load` itself)
- **WHEN** the view is shown, then the answer is released, then the teacher types into the video title, then changes the start time and the preview delay passes, and in a further run the request is aborted
- **THEN** while held a muted placeholder with the icon `tVideo`, `aria-hidden`, with no text and no spinner, fills the frame under the iframe, which is not hidden, and the link is visible
- **AND** after the iframe's first `load` the placeholder is gone
- **AND** typing the video title keeps the same iframe element, changing its `title` only; a new start or id gives a new iframe element with the placeholder again, and one browser Back then shows the outline, not old videos
- **AND** in the aborted run the link stays visible and no failure message is claimed

#### Scenario: web-item-video/R3-S5 No valid video shows only a muted line
- **GIVEN** the contents `{}`, `null` and the number 5, and, each with a title and a start, `{"provider": "youtube"}` and contents with a `videoId` of `""`, of 10 characters, of 12 characters, with `/` or `?` in it, and the number 5, in every mix of content language `en` and `ru` and UI language `en` and `ru`, and with an empty content language (a component test)
- **WHEN** the `View` is shown
- **THEN** it shows only the muted line "The video appears here once the address is recognised." («Видео появится здесь, когда адрес будет распознан.») in the UI language, with `lang` = the UI language, also with an empty content language
- **AND** there is no iframe, no link and no title, and nothing throws

#### Scenario: web-item-video/R3-S6 `project` follows the backend's student view for every accepted url and start time
- **GIVEN** the `video` entry (a unit test)
- **WHEN** `project` is called with each payload of item-video/R1-S8 and item-video/R1-S9, and with the Russian payload of item-video/R1-S10
- **THEN** each result has the `videoId` and `startSeconds` those scenarios name, `provider` `"youtube"`, the title when the payload has one, no key for an absent value and no `url`

#### Scenario: web-item-video/R3-S7 `project` gives no video for what the backend refuses and never throws
- **GIVEN** the `video` entry (a unit test)
- **WHEN** `project` is called with each url of item-video/R2-S4 to R2-S8, with a url of 2001 characters, with `{"url": ""}`, `{}`, `null`, an array and `{"url": 5}`, and with a valid url whose title is `""`, spaces, `null` or a number
- **THEN** each url of R2-S4 gives its `videoId`, and every url of R2-S5 to R2-S8 (the ones with outer whitespace included) and the other values give a result with no `videoId` and no `startSeconds`, without throwing
- **AND** a blank or non-string title gives no `title` key

#### Scenario: web-item-video/R3-S8 The frame is 16:9 and full width, and fits a phone
- **GIVEN** a video item with a long title and a start time on the student page at 360 and 1280 CSS px and in the preview box at 360 CSS px, in `en` and `ru`, the player stubbed (a browser test)
- **WHEN** the view is shown and the student tabs through it
- **THEN** the frame is as wide as its column and its height is nine sixteenths of its width, within 1 CSS px
- **AND** the page has no horizontal scroll, and the title and the link text wrap inside the column
- **AND** the frame comes before the link in the Tab order, and the link shows a complete focus ring
- **AND** the link is start-aligned and as wide as its text, not stretched to the column, so its focus ring and click area do not span the column

### Requirement: R4 The preview box, the lesson preview, the student page and the outline row

The "How students see it" box, the lesson preview page and the student lesson page SHALL show the `View` with no Send button and no request to the backend; a draft has no box until its first Save (web-content-items R15). The outline row SHALL show the first line of the video title, else "YouTube video" in the UI language.

#### Scenario: web-item-video/R4-S1 The preview box follows the typed address
- **GIVEN** a saved video item with no video title in the editor at 80rem and wider, and in a second run a video draft (a component test, the preview delay passed, a Save answered by a stub)
- **WHEN** the saved item is opened, then the teacher changes the address to another valid one, then types a video title, then changes the address to one that is not recognised; in the second run the draft is opened, a valid address is put in and "Save" is pressed
- **THEN** in the first run the box shows the frame and the link of the saved address, then those of the new one, then the title above the frame, then only the muted line of R3-S5, with no frame or link
- **AND** in the second run, until the first Save, "Appears here after you save the item." (web-content-items R15-S2) stands with no box, muted video line or frame, whatever is typed; after it the box shows the frame and the link
- **AND** nothing but that Save is sent to the backend

#### Scenario: web-item-video/R4-S2 The lesson preview page shows the video
- **GIVEN** a lesson with a saved video item with an item title, and the preview page (web-content-items R21, R22) at 1280 and 360 CSS px, the player stubbed (a browser test)
- **WHEN** the page is shown
- **THEN** the item shows its item title, then the video title, the frame with the `src` of R3-S1 and the link
- **AND** there is no Send button, no request follows the page's reads, and the page has no horizontal scroll

#### Scenario: web-item-video/R4-S3 A student sees the video with no Send button
- **GIVEN** a student's lesson page over the real backend with a video item with a start time and one without a title, at 1280 and 360 CSS px, UI language `en` and `ru`, the player stubbed (a browser test)
- **WHEN** the page is shown
- **THEN** each item shows the frame with the `src` and the link built from the student's content, which holds no url, and no Send button and no result
- **AND** the page sends no `PUT`, the line "This item cannot be shown yet." is not shown, and the page has no horizontal scroll

#### Scenario: web-item-video/R4-S4 `outlineText` gives the video title or "YouTube video"
- **GIVEN** the `video` entry, UI language `en`, and in a second run `ru` (a unit test)
- **WHEN** `outlineText` is called with a payload titled "Past simple", with the title "\n\nsecond line", with no title, a blank one, a number, `{}` and `null`
- **THEN** it returns "Past simple", "second line" and, for every other one, "YouTube video" («Видео на YouTube», «на» and «YouTube» joined by U+00A0), and never throws
- **AND** the item's own title is not read

#### Scenario: web-item-video/R4-S5 The outline row
- **GIVEN** a part with a video item titled in its payload and one without, the UI language `en` (a component test)
- **WHEN** the lesson page is shown and the UI language is then switched to `ru`
- **THEN** each row has the `tVideo` icon and the short name "Video" («Видео»), and the accessible names are "Video, <video title>" and "Video, YouTube video"
- **AND** after the switch the second row reads «Видео на YouTube», in the normal row colour, not that of a draft
