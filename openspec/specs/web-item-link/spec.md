# web-item-link Specification

## Purpose

The Link item (type `link`) in the web client: the teacher's editor of a web address, a link title
and an optional note, the check on Save with the errors at its fields, and the student view with a
link that opens in a new tab beside its host, in the preview box, the lesson preview, the student
lesson page and the outline row.

## Requirements

### Requirement: R1 The teacher adds and edits a link item

The client SHALL register the type `link` as the thirteenth entry (group "Material", after Video). A pick opens a local draft; the first Save creates the item (web-content-items R15, R16). The Editor SHALL have "Web address", "Link title" and "Note (optional)", and send `{url, title, note?}` as typed, never trimmed or normalised, without a blank `note`. The fields SHALL take the payload's values again when it differs from what they would send (Discard, "Load saved version").

#### Scenario: web-item-link/R1-S1 The registry entry of the type
- **GIVEN** the application's registry (a unit test), the UI language `en` and in a second run `ru`
- **WHEN** the entry of `link` is read
- **THEN** it is the thirteenth entry (index 12), its names are the keys `items.types.link.short`, `.full` and `.description` ("Link", "Link", "A link to a page on another site."; «Ссылка», «Ссылка», «Ссылка на страницу другого сайта.») and its icon is `tLink`
- **AND** `initialPayload("en")` and `initialPayload("ru")` return `null`, `draftPayload` returns `{url: "", title: ""}`, and the entry has no `answerBody` and no `AnswerResult`
- **AND** the picker lists it in the group "Material" («Материал») right after "Video"

#### Scenario: web-item-link/R1-S2 A pick opens a draft with the three fields
- **GIVEN** the lesson page of a course with the content language `en`, a part with no item and the picker open, UI language `en`, and in a second run `ru`
- **WHEN** the teacher activates "Link" («Ссылка»)
- **THEN** no request is sent, and below the field "Title (optional)" the pane shows, in this order, the empty field "Web address" («Адрес страницы») with the hint "Starts with http:// or https://" («Начинается с http:// или https://»), the empty field "Link title" («Название ссылки») and the empty multi-line field "Note (optional)" («Примечание (необязательно)»), then "Save" and "Discard", and under "How students see it" the muted line of a draft (web-content-items R15-S2)
- **AND** the address input has `type="text"`, `inputmode="url"`, `autocomplete="off"`, `autocapitalize="off"`, `autocorrect="off"`, `spellcheck="false"` and no `lang`, and the link title and the note have the course's content `lang`

#### Scenario: web-item-link/R1-S3 The first Save creates the item, against the real backend
- **GIVEN** the draft of R1-S2 over the real backend
- **WHEN** the teacher enters the address "https://example.com/a?b=1", the link title "Dictionary" and the note "Use it daily.\nEvery day.", leaves the item title empty and presses "Save"; in a second run, in a Russian course, "https://пример.рф/статьи/ёлка", "Словарь «ё»" and no note
- **THEN** one `POST` is sent with exactly `{"type": "link", "payload": {"url": "https://example.com/a?b=1", "title": "Dictionary", "note": "Use it daily.\nEvery day."}}` and no `title` key (web-content-items R16), the answer is 201, the footer reads "Saved", `?item=` holds the new id and the row reads "Dictionary (example.com)"
- **AND** the second run's payload has exactly `url` and `title`, both as typed (no punycode), and the row reads "Словарь «ё» (пример.рф)"

#### Scenario: web-item-link/R1-S4 A stored item loads unchanged and an edit is sent with the version
- **GIVEN** a stored link item with `{"url": "https://example.com/a", "title": "Old", "note": "Old note"}` and `version` 1, against the real backend
- **WHEN** the teacher opens it, changes the link title to "New" and presses "Save"
- **THEN** on opening, the three fields hold the stored values and the footer reads "Saved" (nothing is changed by the mount)
- **AND** one `PATCH` is sent with `version` 1, the payload `{"url": "https://example.com/a", "title": "New", "note": "Old note"}` and the item title `null`, and after the answer the footer reads "Saved" and the row "New (example.com)"

#### Scenario: web-item-link/R1-S5 A blank note is left out and the typed text stays
- **GIVEN** a link draft with the address "https://example.com" and the link title "Ok" (a component test over a stubbed save), in separate runs with the note "", "   ", "\n\t" and a single no-break space U+00A0
- **WHEN** the teacher presses "Save"
- **THEN** the first three payloads have exactly `url` and `title`, with no `note` key, no message is shown at the note and the field keeps the typed text
- **AND** the no-break space is not blank: that payload holds `"note": "\u00a0"`

#### Scenario: web-item-link/R1-S6 Nothing is trimmed or normalised
- **GIVEN** a link draft (a component test over a stubbed save)
- **WHEN** the teacher enters the address "HTTPS://Example.COM:8080/A%20b?x=1&y=<b>#Top", the link title "  Spaced   title  " and the note "<b>Hi</b> $x^2$\n" and moves focus out of each field, then presses "Save"
- **THEN** each field still holds what was typed, and the payload sent holds the three strings character by character

#### Scenario: web-item-link/R1-S7 An emptied note is removed from the stored item
- **GIVEN** a stored link item with `{"url": "https://example.com/a", "title": "Old", "note": "Old note"}` (a component test over a stubbed save)
- **WHEN** the teacher empties the note and presses "Save"
- **THEN** the `PATCH` payload has exactly `url` and `title`, `{"url": "https://example.com/a", "title": "Old"}`, with no `note` key

#### Scenario: web-item-link/R1-S8 Discard and "Load saved version" set the three fields back
- **GIVEN** stored link items with and without a note (a component test of the lesson page over a stubbed API), each open with a changed address and link title, the note typed as three spaces and a Save that was stopped by an emptied link title; in a third run the Save is instead answered 409 `VERSION_CONFLICT` and the server holds another address, title and note
- **WHEN** the teacher confirms "Discard changes" after "Discard", and in the third run after "Load saved version"
- **THEN** the three fields hold the stored values (the note empty for the item without one), in the third run the server's new ones, no field is marked and the footer reads "Saved"
- **AND** a letter then added to the link title and saved sends the address and the note as the fields now show them

### Requirement: R2 The link fields are checked on Save and errors stand at their fields

On each Save press the client SHALL check the payload by the address, blank and length rules of item-link R2 sending nothing on a failure; NUL or a lone surrogate in the title or note is left to the backend's banner. Messages SHALL stand under their fields until the next Save, focus on the first invalid one. An address `INVALID_FORMAT` SHALL name a space or hidden character, else a missing scheme, else the general fault. A 400 SHALL show at its `payload.url|title|note` field, else in the banner.

#### Scenario: web-item-link/R2-S1 Save of the empty draft shows two messages and sends nothing
- **GIVEN** an untouched link draft, UI language `en`, and in a second run `ru`
- **WHEN** the teacher presses "Save"
- **THEN** no request is sent, "Web address" shows "Enter the web address." («Введите адрес страницы.») and "Link title" shows "Enter the link title." («Введите название ссылки.»), the note shows nothing, and no footer banner is added
- **AND** both inputs have `aria-invalid="true"` and `aria-describedby` naming their message, and focus is on "Web address"

#### Scenario: web-item-link/R2-S2 Accepted addresses give no message
- **GIVEN** a link draft with the link title "Ok" (unit tests of the check, and a component test for the request)
- **WHEN** Save is pressed with each address: "http://example.com", "HTTP://EXAMPLE.COM", "HtTpS://example.com/a", "https://пример.рф/статьи/ёлка", "https://example.com/?email=a@b.com", "https://a.com#x@y", "https://example.com/@user", "https://a.com:1", "https://a.com:65535/", "https://localhost", "https://192.168.0.1:8080/x", "https://example.com/😀", "https://example.com/" followed by 1980 "a" (2000 UTF-16 units) and "https://example.com/" followed by 990 "😀" (2000 units)
- **THEN** no message is shown and the request carries the address exactly as typed

#### Scenario: web-item-link/R2-S3 A space or a hidden character is named first
- **GIVEN** a link draft with the link title "Ok", UI language `en`, and in a second run `ru`
- **WHEN** Save is pressed with each address: " https://example.com", "https://example.com ", "https://exa mple.com", "https://example.com/\t", "https://exam\u200bple.com", "https://example.com/\u00a0", "\u00a0", "https://example.com/\udb40\udc01", "ftp://a b" and "https://a.com\\ b"
- **THEN** each gives no request and the message "The address has a space or a hidden character. Delete it, and check the start and the end." («В адресе есть пробел или скрытый символ. Удалите его, проверьте начало и конец.») at "Web address", and the field keeps the text untrimmed

#### Scenario: web-item-link/R2-S4 A missing scheme is named next
- **GIVEN** a link draft with the link title "Ok", UI language `en`, and in a second run `ru`
- **WHEN** Save is pressed with each address: "javascript:alert(1)", "data:text/html,hi", "ftp://example.com", "mailto:a@b.com", "//example.com", "www.example.com/a", "https:/example.com", "https:example.com", "httpſ://example.com" (U+017F) and "example.com\\a"
- **THEN** each gives no request and the message "Start the address with http:// or https://." («Начните адрес с http:// или https://.»)

#### Scenario: web-item-link/R2-S5 Every other fault takes the general message
- **GIVEN** a link draft with the link title "Ok", UI language `en`, and in a second run `ru`
- **WHEN** Save is pressed with each address: "https://", "https:///p", "https://:80", "https://?q=1", "https://a.com:0", "https://a.com:65536", "https://a.com:70000", "https://a.com:", "https://a.com:80a", "https://a.com:00080", "https://a.com:٨٠", "https://a.com:80:90", "https://[::1]/", "https://user@example.com", "https://a.com:80@b.com", "https://evil.com\\.example.com" and "https://a.com/x\\y"
- **THEN** each gives no request and the message "Check the address. It needs a site name, no \ anywhere, no @ before the first /, and a port, if any, from 1 to 65535." («Проверьте адрес. Нужно имя сайта, без \ в любом месте и без @ до первой /, а порт, если есть, от 1 до 65535.»)

#### Scenario: web-item-link/R2-S6 Blank is checked before length, and length counts UTF-16 units
- **GIVEN** link drafts whose other fields are valid, UI language `en`, and in a second run `ru`
- **WHEN** Save is pressed with: the address "   " and 2001 spaces; the address "https://example.com/" followed by 1981 "a", by 991 "😀", and by 1980 "a" and a space; the link title "  ", 201 spaces, 201 "Я", 101 "😀" and, in a last run, 200 "Я"; the note 1001 spaces, 1001 "я", 501 "😀" and, in a last run, 1000 "я"
- **THEN** the blank addresses give "Enter the web address." and the three long ones "The address is longer than 2,000 characters. Use a shorter one." («Адрес длиннее 2 000 символов. Используйте более короткий.»), also for the one with a space
- **AND** the two blank titles give "Enter the link title." and the next two "The link title is longer than 200 characters. Shorten it." («Название ссылки длиннее 200 символов. Сократите его.»)
- **AND** 1001 spaces give no message and no `note` key, the next two notes give "The note is longer than 1,000 characters. Shorten it." («Примечание длиннее 1 000 символов. Сократите его.»), no failed run sends a request, and the two last runs send one

#### Scenario: web-item-link/R2-S7 Messages stay until the next Save and focus goes to the first invalid field
- **GIVEN** a link draft with the address "https://example.com", a blank link title and a note of 1001 "a"
- **WHEN** the teacher presses "Save", then types a link title, then shortens the note, then presses "Save" again
- **THEN** the first press marks "Link title" and "Note (optional)" and puts focus on "Link title", the first invalid field in DOM order, with no request
- **AND** both messages stay while the teacher types, and the second press removes them and sends one request

#### Scenario: web-item-link/R2-S8 A 400 is shown at its fields
- **GIVEN** a stored link item with a valid payload whose link title was edited, and a `PATCH` answering a mocked 400 `VALIDATION_FAILED` (a component test; the client check keeps such a payload from the real backend), with `errors` `payload.url` `INVALID_FORMAT`, `payload.title` `TOO_LONG` and `payload.note` `REQUIRED`, and in a second run `payload.url` `TOO_LONG` alone
- **WHEN** the teacher presses "Save"
- **THEN** the first run shows the general address message of R2-S5 (the sent address passes the client check), "The link title is longer than 200 characters. Shorten it." and, at the note, the shared message "Fill this in.", with no footer banner and focus on "Web address"
- **AND** the second run shows the address length message of R2-S6 at "Web address", and in both runs the typed values are kept

#### Scenario: web-item-link/R2-S9 An error no field can show goes to the footer banner
- **GIVEN** the item of R2-S8 and a mocked 400 `VALIDATION_FAILED` with `errors` `[{field: "payload", code: "INVALID_FORMAT"}]`, and in a second run `[{field: "payload.url", code: "NO_SUCH_CODE"}]`
- **WHEN** the teacher presses "Save"
- **THEN** each run shows the footer banner "Some of the entered values are not valid." (web-content-items R7-S13), marks no field and keeps the typed values

### Requirement: R3 Students and the preview see a safe link with its host

The View SHALL show the link title as a new-tab link (`rel="noopener noreferrer"`) with a visible "opens in a new tab" inside it, the host as written in the stored address, and the note with its line breaks, all as plain text. It SHALL make an anchor only for an address that passes the R2 check, and never throw. The student page has no answer or "Send"; the preview box and lesson preview show the same View. The outline row reads "title (host)".

#### Scenario: web-item-link/R3-S1 The View shows the link, the hint, the host and the note
- **GIVEN** the View of `{"url": "https://example.com/a", "title": "Dictionary", "note": "Use it daily.\nEvery day."}` with the content language `en` (a component test), UI language `en`, and in a second run `ru`
- **WHEN** it is shown
- **THEN** there is one link named "Dictionary (opens in a new tab)" («Dictionary (откроется в новой вкладке)») with `href` exactly the stored address, `target="_blank"` and `rel="noopener noreferrer"`; the hint is visible text inside the link with the UI `lang`, and the title has `lang="en"`
- **AND** beside the link the host "example.com" stands in an element with `dir="ltr"` and `translate="no"`, and below them the note shows on two lines with `lang="en"`
- **AND** with an empty content language no `lang` attribute is set on the title or the note

#### Scenario: web-item-link/R3-S2 The host is taken from the stored string
- **GIVEN** the View of each address with the title "T" (a component test): "HTTPS://Example.COM:8080/x", "https://пример.рф/ёлка", "https://a.com?q=1", "https://a.com#top" and "https://example.com/?email=a@b.com"
- **WHEN** it is shown
- **THEN** the hosts read "Example.COM", "пример.рф" (no `xn--`), "a.com", "a.com" and "example.com", and each `href` attribute is the stored string

#### Scenario: web-item-link/R3-S3 An unusable address makes no anchor and nothing throws
- **GIVEN** the View, `project` and `outlineText` over: `{"url": "javascript:alert(1)", "title": "T"}`, `{"url": "https://a b", "title": "T", "note": "N"}`, `{"url": "https://example.com", "title": "  "}`, `{"url": "nope", "title": ""}`, `{}`, `null`, `"x"` and `{"url": 5, "title": ["a"]}` (unit and component tests)
- **WHEN** each is read and shown
- **THEN** nothing throws; `project` returns, in order, `{"url": "javascript:alert(1)", "title": "T"}`, `{"url": "https://a b", "title": "T", "note": "N"}`, `{"url": "https://example.com", "title": "  "}`, `{"url": "nope", "title": ""}` and four times `{"url": "", "title": ""}`, with no other key
- **AND** `outlineText` returns, in order, "T", "T", "example.com" and five times ""
- **AND** in the View the first shows "T" as plain text, the second "T" and "N", with no link and no host; the third shows the host "example.com" as plain text and no link
- **AND** the last five show the muted line "The text appears here as students will see it." («Здесь появится текст так, как его увидят ученики.»)

#### Scenario: web-item-link/R3-S4 Title and note are plain text
- **GIVEN** the View of an address with the title "<b>Hi</b> $x^2$" and the note "<img src=x onerror=alert(1)> **bold** https://other.example"
- **WHEN** it is shown
- **THEN** both show the characters as typed, with no bold, image or formula element, and the item's link is the only anchor

#### Scenario: web-item-link/R3-S5 The student page shows link items with no answer form, against the real backend
- **GIVEN** a lesson with a link item titled "Homework reading" with a note and, after it, an untitled link item without a note, and a student of its course
- **WHEN** the student opens the lesson
- **THEN** the first item shows its `h3` "Homework reading", its link and hint, its host and its note, and the second shows no heading and no note
- **AND** neither has "Send", an answer field, a result or a live region, and activating a link opens a new tab while the lesson stays

#### Scenario: web-item-link/R3-S6 The preview box and the lesson preview show the same View
- **GIVEN** a stored link item open in the editor, and then its lesson preview page
- **WHEN** the teacher replaces the address with "javascript:alert(1)", waits for the preview, then restores it, and then opens the lesson preview with the item saved
- **THEN** under "How students see it" the title is plain text with no link while the address is unusable, and is the link of R3-S1 again after it is restored, with no request sent by the preview
- **AND** the lesson preview page shows the View of R3-S1

#### Scenario: web-item-link/R3-S7 The outline row shows the link title and host
- **GIVEN** the lesson page with stored link items `{"url": "https://example.com/a", "title": "Dictionary"}`, `{"url": "https://пример.рф", "title": "Словарь"}` and, in a unit test of `outlineText`, `{"url": "nope", "title": "Dictionary"}`
- **WHEN** the rows are shown, UI language `en`, and in a second run `ru`
- **THEN** the rows show the icon `tLink`, "Link" («Ссылка») and "Dictionary (example.com)" and "Словарь (пример.рф)", named "Link, Dictionary (example.com)" («Ссылка, Словарь (пример.рф)»)
- **AND** the unusable address gives the text "Dictionary" alone

#### Scenario: web-item-link/R3-S8 The editor and the view fit 360 CSS px
- **GIVEN** a link item whose host is 100 letters and whose link title is 100 letters with no space, with a long note, at 360 CSS px, UI language `en`, and in a second run `ru` (a browser test)
- **WHEN** the editor view with its preview box, and then the student page, are shown, and in the editor the three messages of a failed Save are shown
- **THEN** the link title, the host and the messages wrap, nothing is clipped, and neither page has horizontal scroll

#### Scenario: web-item-link/R3-S9 The item is filled, saved and opened by keyboard alone
- **GIVEN** a link draft at 1280 CSS px (a browser test; skipped on WebKit, whose Tab does not reach links by default)
- **WHEN** the teacher tabs from "Title (optional)", types the address, the link title and the note, moves back to "Link title" and presses Enter, then tabs on and presses Enter on the preview's link
- **THEN** Tab visits "Web address", "Link title", "Note (optional)", "Save" and "Discard" in this order, Enter in "Link title" saves the item, the preview link is reached after the footer with a visible focus ring, and Enter on it opens a new tab
