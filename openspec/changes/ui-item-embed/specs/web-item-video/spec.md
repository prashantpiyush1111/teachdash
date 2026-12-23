# Spec Delta

## MODIFIED Requirements

### Requirement: R1 The Video type, its draft and the editor fields

The client SHALL register the item type `video` as a type with no starting payload (a pick opens a local draft from `{url: ""}`). Its `Editor` has the text inputs "YouTube address" and "Video title (optional)" and emits `{url, title?}` on change, never on mount: `url` trimmed, a blank title omitted. While the address is one YouTube video (item-video R2), the line "Recognised: video <id>[, starts at <time>]" replaces its hint and is announced.

#### Scenario: web-item-video/R1-S1 The video entry
- **GIVEN** the application's registry (a unit test of the entry)
- **WHEN** the entry of the code `video` is read, `initialPayload` is called and `draftPayload` is called twice
- **THEN** it is the twelfth entry of the registry (index 11, after Gap fill with a word box), its names are the keys `items.types.video.short`, `.full` and `.description` ("Video", "Video", "A YouTube video."; «Видео», «Видео», «Видео с YouTube.») and its icon is `tVideo`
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
