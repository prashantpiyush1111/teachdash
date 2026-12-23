# web-item-embed Specification

## Purpose

The Embed item (type `embed`) in the web client: the teacher's editor of a Wordwall or LearningApps
address and an activity title that says which provider was recognised, the errors at its fields, and
the student view with the framed game and a link that opens it in a new tab, in the preview box, the
lesson preview, the student lesson page and the outline row.

## Requirements

### Requirement: R1 The Embed type, its draft and the editor fields

The client SHALL register the item type `embed` as a type with no starting payload (a pick opens a local draft from `{url: "", title: ""}`). Its `Editor` has the text inputs "Embed address" and "Activity title" and emits `{url, title}` on change, never on mount, `url` trimmed. One hint under the address says where to copy it from, or "Recognised: <provider>" for an allowed address (item-embed R2), then the note on default theme and language; the recognition is announced.

#### Scenario: web-item-embed/R1-S1 The embed entry
- **GIVEN** the application's registry (a unit test of the entry)
- **WHEN** the entry of the code `embed` is read, `initialPayload` is called and `draftPayload` is called twice
- **THEN** it is the fourteenth entry of the registry (index 13, after Link), its names are the keys `items.types.embed.short`, `.full` and `.description` ("Embed", "Embed", "A Wordwall game or a LearningApps app inside the lesson."; «Вставка», «Вставка», «Игра Wordwall или приложение LearningApps внутри урока.») and its icon is `tEmbed`
- **AND** `initialPayload` returns `null`, and each call of `draftPayload` returns a new object `{"url": "", "title": ""}`, whatever the content language is
- **AND** the entry has no `AnswerResult`, no `check` and no `answerBody`, and the picker lists it in the group "Material" after "Link"

#### Scenario: web-item-embed/R1-S2 The editor is two labelled text inputs, the first with a hint
- **GIVEN** a draft of the type `embed`, UI language `en`, and in a second run a Russian course and UI language `ru`; a third run with a saved item whose payload is `{"url": "https://learningapps.org/watch?app=pn9r7abc5", "title": "Match the words"}` (a component test)
- **WHEN** the editor is shown
- **THEN** below the item's Title field stand a text input "Embed address" («Адрес для встраивания») and a text input "Activity title" («Название упражнения»), neither labelled "(optional)", empty in the draft and holding the stored values in the third run; the activity title carries the content language as `lang`
- **AND** in the draft one muted hint stands under the address and is its `aria-describedby`: "Copy the address after src= from the embed code of a Wordwall game or a LearningApps app. Students see the game with its default theme and language." («Скопируйте адрес после src= из кода для встраивания игры Wordwall или приложения LearningApps. Ученики увидят игру с темой и языком по умолчанию.», «с» and «темой», and «и» and «языком», joined by U+00A0); the activity title has no hint
- **AND** the address input has `type="text"`, `inputmode="url"`, `autocomplete="off"`, `autocorrect="off"`, `autocapitalize="off"` and `spellcheck="false"`; neither input has `maxlength` or a placeholder, and a paste is not prevented

#### Scenario: web-item-embed/R1-S3 Each accepted address form is recognised before Save
- **GIVEN** the editor of R1-S2 over a draft, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher puts in turn each url of item-embed/R1-S8 and item-embed/R2-S4 into the address (Wordwall on `wordwall.net` and `www.wordwall.net`, with or without a language segment such as `/ru` or `/pt-br`, a query and a fragment; LearningApps on `learningapps.org` and `www.learningapps.org` with one `app`; scheme and host in any case)
- **THEN** for each the hint reads "Recognised: Wordwall." or "Recognised: LearningApps." («Распознано: Wordwall.», «Распознано: LearningApps.»), as item-embed gives the provider, followed by a space and the note of R1-S2, muted as before, with no icon, and no request is sent

#### Scenario: web-item-embed/R1-S4 An address that is not recognised keeps the static hint and no message while typing
- **GIVEN** the editor of R1-S3 showing a recognised address, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher changes the address in turn to each url of item-embed/R2-S5, R2-S7 and R2-S8 (among them `https://wordwall.net/resource/12345/my-quiz`, `https://learningapps.org/watch?v=pn9r7abc5`, a lookalike host and another provider), to each url of item-embed/R2-S6 except those that differ from a valid one only by outer whitespace (a bad scheme, userinfo, a port, a backslash, a zero-width space), to a whole `<iframe src="..."></iframe>` code, and then clears it
- **THEN** for each the static hint of R1-S2 is back and no "Recognised" text stands
- **AND** no error message or mark appears while the teacher types

#### Scenario: web-item-embed/R1-S5 Each change emits the trimmed address and the title as typed
- **GIVEN** the editor over a saved item with the payload `{"url": "https://learningapps.org/watch?app=pn9r7abc5", "title": "Match"}` and no unsaved changes (a component test)
- **WHEN** it mounts, then the teacher types two spaces before the address and a space after it, then adds two spaces around the title, then clears the title
- **THEN** the mount calls no `onChange`; each change calls `onChange` once with `{url, title}`, `url` without the outer whitespace (`String.prototype.trim`) and `title` exactly as typed, `""` when cleared
- **AND** after the spaces around the address the note reads "Saved" and "Discard" is disabled, the field still showing what was typed, and the hint still reads "Recognised: LearningApps.", since the trimmed address is what is read
- **AND** after the change to the title the note reads "Unsaved changes"

#### Scenario: web-item-embed/R1-S6 The fields are rewritten only when the payload no longer matches them
- **GIVEN** the editor of R1-S5 in its editor pane, with the address typed with outer spaces and another activity title typed (a component test)
- **WHEN** in a first run a Save succeeds with the payload equal to what was sent, then the teacher changes the title again and confirms "Discard changes"; in a second run the Save is answered 409 `VERSION_CONFLICT` (web-content-items R8-S15) and the teacher confirms "Load saved version" (R8-S17); in a third run "Save" is refused for an activity title of 201 characters and the teacher confirms "Discard changes"
- **THEN** in the first run the typed spaces, the caret and the focus stay after the Save
- **AND** after "Discard changes" or "Load saved version" the fields show the saved address and title
- **AND** in the third run the message and the mark of the activity title are gone after "Discard changes"

#### Scenario: web-item-embed/R1-S7 The recognised provider is announced once, after a pause, and never on mount
- **GIVEN** the editor over a saved item with a recognised Wordwall address (a component test with fake timers)
- **WHEN** it mounts, then the teacher changes the address to another Wordwall game, then types into the activity title, then changes the address to a LearningApps app, types on within one second and then stops, then clears the address, then puts the same address back; in further runs the address is changed to one that is not recognised within one second of an edit, and the payload is reset to the saved one, as "Discard changes" and "Load saved version" do (R1-S6), once after the text was written and once within one second of an edit that changed the provider, and then the discarded address is typed again
- **THEN** a visually hidden `role="status"` region is in the DOM from the mount and holds no text at the mount
- **AND** another game of the same provider and an edit of the title write nothing
- **AND** one second after the last edit that leaves a LearningApps address the region holds "Recognised: LearningApps" alone, without the note, once; nothing is written before that
- **AND** clearing the address, or changing it to one that is not recognised, empties the region at once and cancels a pending timer, so nothing is written later, and the same address put back is written again after one second
- **AND** a reset of the payload empties the region and cancels a pending timer, so nothing is announced then; the discarded address of another provider typed again is written after one second

#### Scenario: web-item-embed/R1-S8 The keyboard goes through the fields in order
- **GIVEN** a saved embed item with unsaved changes, in the editor at 80rem and wider (a browser test, both providers stubbed)
- **WHEN** the teacher tabs from the Title field
- **THEN** focus goes to the address, then the activity title, then "Save" and "Discard", and then into the "How students see it" box, the frame before the link
- **AND** Enter in either input submits the editor form as "Save" does (web-content-items R7-S12)

#### Scenario: web-item-embed/R1-S9 A new embed item is created by the first Save, against the real backend
- **GIVEN** the real backend, a teacher with a lesson part holding no item and the picker open, at 1280 CSS px (`desktop-chromium`) and at 360 CSS px (`phone-chrome`, `phone-safari`), requests to `https://wordwall.net/**` and `https://learningapps.org/**` answered by a local stub page; a second run with a Russian course and UI language `ru` (a browser test)
- **WHEN** the teacher activates "Embed", puts `https://wordwall.net/embed/0123456789abcdef0123456789abcdef?themeId=1` into the address, types "Past simple" into the activity title and presses "Save"; in the second run `https://learningapps.org/watch?app=pn9r7abc5` and «Падежи»
- **THEN** the pick sends no request; before "Save" the hint reads "Recognised: Wordwall." and the note; "Save" sends exactly one `POST` with the body `{"type":"embed","payload":{"url":"https://wordwall.net/embed/0123456789abcdef0123456789abcdef?themeId=1","title":"Past simple"}}` and no item `title`
- **AND** the note reads "Saved" and the outline row reads "Embed, Past simple (Wordwall)", in the second run «Вставка, Падежи (LearningApps)»

#### Scenario: web-item-embed/R1-S10 The editor fits a phone in English and Russian
- **GIVEN** the item of R1-S9 in the editor at 360 CSS px, in `en` and in `ru`, and again with the address message of R2-S2 shown (a browser test, both providers stubbed)
- **WHEN** the editor is shown and each field is focused in turn
- **THEN** the page has no horizontal scroll, the hint, the labels and the message wrap inside the column, each input is as wide as the column, and the focused field is not hidden by the sticky footer or the tab bar

### Requirement: R2 Errors: the check before Save and the backend 400 at the field

The Editor's check SHALL stop Save before any request on a blank address (`REQUIRED`), one over 2000 characters (`TOO_LONG`), one that is no allowed embed (`INVALID_FORMAT`, naming both sites), and a blank title (`REQUIRED`) or one over 200 (`TOO_LONG`). The same messages serve a backend 400 at `payload.url` and `payload.title`. While the Editor stays mounted and no new answer arrives, the address message and mark go once the address is edited; the title message stays until the next Save.

#### Scenario: web-item-embed/R2-S1 A blank address and a blank title stop the Save
- **GIVEN** an embed draft with both fields empty, in a second run both spaces only, in a third an address of 2001 spaces and an activity title of 201 spaces, in UI language `en` and `ru` (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** no request is sent, the address is marked `aria-invalid="true"` and described by its hint and then the message "Enter the address of the game or app." («Введите адрес игры или приложения.») under the hint, the activity title is marked with "Enter the activity title." («Введите название упражнения.»), neither message has `role="alert"`, and focus moves to the address
- **AND** no footer banner is shown and the note does not change

#### Scenario: web-item-embed/R2-S2 An address that is not an allowed embed names both sites
- **GIVEN** an embed draft with a title, UI language `en`, and in a second run `ru`, one run for each url of item-embed/R2-S5, R2-S7 and R2-S8, of R2-S6 except those that differ from a valid one only by outer whitespace, and for a whole `<iframe src="https://wordwall.net/embed/0123456789abcdef0123456789abcdef"></iframe>` code (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** no request is sent, and the address is marked, focused and described by "Enter the address from the embed code of a Wordwall game or a LearningApps app, starting with https://, not the address of its page or the whole code." («Введите адрес из кода для встраивания игры Wordwall или приложения LearningApps, который начинается с https://, а не адрес страницы и не весь код.», with U+00A0 after «с», «а» and «и»)
- **AND** every url of item-embed/R2-S4, an `http://` one of an allowed host and path, and a valid one with outer whitespace pass the check, and the url is sent trimmed

#### Scenario: web-item-embed/R2-S3 Values over the limits, and all errors together
- **GIVEN** an embed draft, UI language `en`, and in a second run `ru` (a component test)
- **WHEN** the teacher presses "Save" with in turn a trimmed address of 2001 characters, an activity title of 201 characters, both of these, a valid address with a blank title, and then an address of 2000 characters that is an allowed embed with a title of 200
- **THEN** the address shows "The address is longer than 2,000 characters. Use a shorter one." («Адрес длиннее 2 000 символов. Укажите более короткий.») and the title "The activity title is longer than 200 characters. Shorten it." («Название упражнения длиннее 200 символов. Сократите его.»), the number formatted for the language and joined to its noun by U+00A0 in Russian
- **AND** with both, both messages stand at once and focus moves to the address, the first marked field; with only the title, too long or blank, focus moves to the activity title; no request is sent
- **AND** at exactly 2000 and 200 one request is sent

#### Scenario: web-item-embed/R2-S4 The address message goes when the address is edited, the title message stays
- **GIVEN** an embed draft after a refused "Save" with a message at the address and at the activity title, the Editor staying mounted (no crossing of 64rem) and no new answer arriving (a component test)
- **WHEN** the teacher types one character into the address, then changes it to a valid url, then back to the refused one, then edits the activity title, and presses "Save" again
- **THEN** at the first edit of the address its message and mark are gone, the hint standing alone, and they do not come back before the next Save, so in these conditions the message never stands next to "Recognised"
- **AND** the removal shows no footer banner and moves no focus
- **AND** the title message and mark stay while the teacher types, and the second "Save" shows again whatever the check finds then

#### Scenario: web-item-embed/R2-S5 A backend 400 is shown at the field of its path
- **GIVEN** an embed item with a valid payload and unsaved changes, the save answered by a stubbed 400 `VALIDATION_FAILED` with one error per run and a last run with an error at both paths, UI language `en` and `ru` (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** `payload.url` `REQUIRED`, `TOO_LONG` and `INVALID_FORMAT` show the messages of R2-S1, R2-S3 and R2-S2 at the address, and `payload.title` `REQUIRED` and `TOO_LONG` those of R2-S1 and R2-S3 at the activity title
- **AND** `INVALID_TYPE` at either path shows the generic message `fieldErrors.INVALID_TYPE` at that field
- **AND** in each run the field is marked and focused (the address when both are), the typed values stay and no footer banner is shown; an edit of the address removes its message as in R2-S4

#### Scenario: web-item-embed/R2-S6 An error that belongs to no field shows the footer banner
- **GIVEN** an embed item with unsaved changes, the save answered 400 with in turn `payload` `INVALID_FORMAT` and `payload` `UNKNOWN_FIELD` (a component test)
- **WHEN** the teacher presses "Save"
- **THEN** neither input is marked, the footer banner "Some of the entered values are not valid." is shown (web-content-items R7-S13) and the typed values stay

### Requirement: R3 The student view: the game frame and the link to a new tab

The `View` SHALL show the title, a 4:3 full-width iframe of the provider's embed address built from `provider` and `embedId` over a muted placeholder, and below it the link "Open in a new tab" to that address. With no usable `provider` and `embedId` it SHALL show only a muted line. `project` SHALL give `{provider, embedId, title}` from the url as item-embed R1 does, never the url, and never throw.

#### Scenario: web-item-embed/R3-S1 The iframe has exactly these attributes
- **GIVEN** the contents `{"provider": "wordwall", "embedId": "0123456789abcdef0123456789abcdef", "title": "Past simple"}` and `{"provider": "learningapps", "embedId": "pn9r7abc5", "title": "Падежи"}` (a component test of the `View`)
- **WHEN** the `View` is shown
- **THEN** there is one `iframe` with `src` `https://wordwall.net/embed/0123456789abcdef0123456789abcdef`, in the second run `https://learningapps.org/watch?app=pn9r7abc5`
- **AND** it has `loading="lazy"`, `sandbox="allow-scripts allow-same-origin allow-popups allow-forms"`, `allowfullscreen`, `referrerpolicy="strict-origin-when-cross-origin"` and no `allow` attribute

#### Scenario: web-item-embed/R3-S2 The link that opens the game in a new tab is always there
- **GIVEN** the contents of R3-S1, each with every mix of content language `en` and `ru` and UI language `en` and `ru`, and with an empty content language (a component test)
- **WHEN** the `View` is shown, before and after the iframe's `load`
- **THEN** below the frame stands a link with the visible text "Open in a new tab" («Открыть в новой вкладке», «в» and «новой» joined by U+00A0), with no icon, `target="_blank"`, `rel="noopener noreferrer"` and an `href` equal to the frame's `src`
- **AND** its accessible name is the visible text, then visually hidden ": " and the title, such as "Open in a new tab: Past simple", with no "(opens in a new tab)"
- **AND** in every mix the link has `lang` = the UI language and the element of the title inside it `lang` = the content language; with an empty content language that element has no `lang` attribute

#### Scenario: web-item-embed/R3-S3 The title of the view and of the frame, in their languages
- **GIVEN** a LearningApps content with the title «Разбор «Ёлки»: падежи», content language `ru` and UI language `en`; in a second run contents of each provider whose title is missing, `""`, spaces and a number, UI language `en` and `ru`; in a third run the first with an empty content language (a component test)
- **WHEN** the `View` is shown
- **THEN** in the first run the title stands above the frame as a paragraph, not a heading, and the iframe's `title` is that text, both with `lang="ru"`
- **AND** in the second run no paragraph is drawn, the iframe's `title` is the provider name, "Wordwall" or "LearningApps", with `lang` = the UI language, and the link's accessible name is its visible text alone
- **AND** in the third run neither the paragraph nor the iframe has a `lang` attribute

#### Scenario: web-item-embed/R3-S4 The placeholder stands until the frame loads, and only a new address reloads it
- **GIVEN** the preview box of an embed item, at 360 CSS px, the stub's answer held (a browser test; its component part fires `load` itself)
- **WHEN** the view is shown, then the answer is released, then the teacher types into the activity title, then changes the address to another game and the preview delay passes, and in a further run the request is aborted
- **THEN** while held a muted placeholder with the icon `tEmbed`, `aria-hidden`, with no text and no spinner, fills the frame under the iframe, which is not hidden, and the link is visible
- **AND** after the iframe's first `load` the placeholder is gone
- **AND** typing the activity title keeps the same iframe element, changing its `title` only; the other game gives a new iframe element with the placeholder again, and one browser Back then shows the outline, not an earlier game
- **AND** in the aborted run the link stays visible and no failure message is claimed

#### Scenario: web-item-embed/R3-S5 No usable game shows only a muted line
- **GIVEN** the contents `{}`, `null` and the number 5, and, each with a title, a `provider` alone, an `embedId` alone, an unknown `provider` such as `"miro"` with in turn a valid Wordwall and a valid LearningApps `embedId`, a `"wordwall"` `embedId` that is `""`, 31 or 33 hex characters, 32 upper-case hex characters, `"pn9r7abc5"` or a number, and a `"learningapps"` `embedId` of 3 or 33 letters and digits, or of 4 to 32 characters with `&`, `/` or `?` among them, in every mix of content language `en` and `ru` and UI language `en` and `ru`, and with an empty content language (a component test)
- **WHEN** the `View` is shown
- **THEN** it shows only the muted line "The game appears here once the address is recognised." («Игра появится здесь, когда адрес будет распознан.») in the UI language, with `lang` = the UI language, also with an empty content language
- **AND** there is no iframe, no link and no title, and nothing throws

#### Scenario: web-item-embed/R3-S6 `project` follows the backend's student view for every accepted url
- **GIVEN** the `embed` entry (a unit test)
- **WHEN** `project` is called with each payload of item-embed/R1-S8 and R1-S9, and with each url of item-embed/R2-S4 under the title "Ok"
- **THEN** each result has the `provider` and `embedId` item-embed gives (the language segment, the query and the fragment of a Wordwall url dropped, the case of a LearningApps id kept), the title exactly as given, such as "  Урок «Ё»  ", and no `url`

#### Scenario: web-item-embed/R3-S7 `project` gives no game for what the backend refuses and never throws
- **GIVEN** the `embed` entry (a unit test)
- **WHEN** `project` is called with each url of item-embed/R2-S5 to R2-S8, with an otherwise allowed Wordwall url and LearningApps url, each padded in its query to 2001 characters, with `{"url": ""}`, `{}`, `null`, an array and `{"url": 5}`, and with a valid url whose title is `""`, spaces, `null` or a number
- **THEN** every url of R2-S5 to R2-S8 (the ones with outer whitespace included), the long urls and the other values give a result with no `provider` and no `embedId`, without throwing
- **AND** a blank or non-string title gives no `title` key

#### Scenario: web-item-embed/R3-S8 The frame is 4:3 and full width, and fits a phone
- **GIVEN** an embed item of each provider with a long title on the student page at 360 and 1280 CSS px and in the preview box at 360 CSS px, in `en` and `ru`, both providers stubbed (a browser test)
- **WHEN** the view is shown and the student tabs through it
- **THEN** the frame is as wide as its column and its height is three quarters of its width, within 1 CSS px
- **AND** the page has no horizontal scroll, and the title and the link text wrap inside the column
- **AND** the frame comes before the link in the Tab order, and the link shows a complete focus ring
- **AND** the link stands directly below the frame, start-aligned and as wide as its text, so its focus ring and click area do not span the column

### Requirement: R4 The preview box, the lesson preview, the student page and the outline row

The "How students see it" box, the lesson preview page and the student lesson page SHALL show the `View` with no Send button and no request to the backend; a draft has no box until its first Save (web-content-items R15). The outline row SHALL show "<first line of the title> (<provider>)", with the provider of the address; without one of the two the other stands alone, and without both the text is empty.

#### Scenario: web-item-embed/R4-S1 The preview box follows the typed address
- **GIVEN** a saved Wordwall embed item in the editor at 80rem and wider, and in a second run an embed draft (a component test, the preview delay passed, a Save answered by a stub)
- **WHEN** the saved item is opened, then the teacher changes the address to a LearningApps one, then edits the activity title, then changes the address to one that is not recognised; in the second run the draft is opened, a valid address and a title are put in and "Save" is pressed
- **THEN** in the first run the box shows the title, the frame and the link of the saved address, then those of the new one, then the new title, then only the muted line of R3-S5, with no frame or link
- **AND** in the second run, until the first Save, "Appears here after you save the item." (web-content-items R15-S2) stands with no box, muted game line or frame, whatever is typed; after it the box shows the frame and the link
- **AND** nothing but that Save is sent to the backend

#### Scenario: web-item-embed/R4-S2 The lesson preview page shows the game
- **GIVEN** a lesson with a saved embed item that has an item title, and the preview page (web-content-items R21, R22) at 1280 and 360 CSS px, both providers stubbed (a browser test)
- **WHEN** the page is shown
- **THEN** the item shows its item title, then the activity title, the frame with the `src` of R3-S1 and the link
- **AND** there is no Send button, no request to the backend follows the page's reads, and the page has no horizontal scroll

#### Scenario: web-item-embed/R4-S3 A student sees the game with no Send button
- **GIVEN** a student's lesson page over the real backend with a Wordwall item whose stored address has a language segment and `themeId`, and a LearningApps item with a Russian title, at 1280 and 360 CSS px, UI language `en` and `ru`, both providers stubbed (a browser test)
- **WHEN** the page is shown
- **THEN** each item shows the frame with the `src` and the link built from the student's content, which holds no url, so the Wordwall `src` has no language segment and no `themeId`, and no Send button and no result
- **AND** the page sends no `PUT`, the line "This item cannot be shown yet." is not shown, and the page has no horizontal scroll

#### Scenario: web-item-embed/R4-S4 `outlineText` gives the title and the provider
- **GIVEN** the `embed` entry, UI language `en`, and in a second run `ru` (a unit test)
- **WHEN** `outlineText` is called with a Wordwall url and in turn the titles "Past simple", "\n\nsecond line", `""`, spaces and a number; with a LearningApps url titled «Падежи»; with `https://miro.com/1` titled "Past simple"; and with `{"url": "", "title": ""}`, `{}` and `null`
- **THEN** it returns "Past simple (Wordwall)", "second line (Wordwall)" and "Wordwall" for the last three titles; «Падежи (LearningApps)»; "Past simple"; and `""` for the rest, and never throws
- **AND** the provider names are the same in both languages, and the item's own title is not read

#### Scenario: web-item-embed/R4-S5 The outline row
- **GIVEN** a part with embed items whose payloads give a title and a Wordwall address, a LearningApps address with no title, a title with an unrecognised address, and neither, the UI language `en` (a component test)
- **WHEN** the lesson page is shown and the UI language is then switched to `ru`
- **THEN** each row has the `tEmbed` icon and the short name "Embed" («Вставка»), and the accessible names are "Embed, <title> (Wordwall)", "Embed, LearningApps", "Embed, <title>" and "Embed", the text in the normal row colour, not that of a draft
