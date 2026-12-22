# Spec Delta

## MODIFIED Requirements

### Requirement: R2 Translated UI strings

Every string the web client shows to a user SHALL come from the translation resources,
except time zone names, from `Intl` in the UI language. The UI languages are English (`en`)
and Russian (`ru`). The `en` and `ru` resources SHALL each hold every string (R15), and a key
missing in the active language SHALL still show its `en` text. The
`TARGET_ACCOUNT_DEACTIVATED` problem code SHALL have its own translated message in both
languages. Zones SHALL show and match name, offset and IANA id.

#### Scenario: web-client/R2-S1 Page text comes from the translation resources
- **GIVEN** the translation resources are replaced with test values
- **WHEN** the login page and the not-found page are rendered
- **THEN** each page shows the test values
- **AND** no English text from the real resources is shown

#### Scenario: web-client/R2-S2 A Russian string is shown when the UI language is Russian
- **GIVEN** the UI language is `ru` and the `ru` resources hold a value for a key
- **WHEN** a page that shows that key is rendered
- **THEN** the page shows the `ru` value, not the `en` one

#### Scenario: web-client/R2-S3 A key missing in Russian shows the English text
- **GIVEN** the UI language is `ru` and a test `ru` bundle lacks a key that `en` has
- **WHEN** a page that shows that key is rendered
- **THEN** the page shows the `en` text for it

#### Scenario: web-client/R2-S4 Deactivated target account has its own message
- **GIVEN** the backend answers with a problem response with code `TARGET_ACCOUNT_DEACTIVATED`
- **WHEN** the API client handles the response
- **THEN** the caller gets the message "This account has been deactivated, so a reset link cannot be created. Reload the list to see the current status."
- **AND** it is not the generic error message

#### Scenario: web-client/R2-S5 Deactivated target account has its Russian message
- **GIVEN** the UI language is `ru` and the backend answers with a problem response with code `TARGET_ACCOUNT_DEACTIVATED`
- **WHEN** the API client handles the response
- **THEN** the caller gets the message from `ru.json` key `errors.TARGET_ACCOUNT_DEACTIVATED`, which is not the `en` text and not the generic message

#### Scenario: web-client/R2-S6 The time zone select shows name, offset and id
- **GIVEN** the browser's zone and the user's stored zone are "Europe/Moscow", in separate runs with the UI language `en` and `ru`
- **WHEN** each of the four forms with a time zone is shown: the admin's "Add teacher" dialog, the teacher's "Add student" dialog, `/join` and `/profile`
- **THEN** the time zone field is a group named by its visible legend "Time zone" (ru «Часовой пояс»), which comes first and names both controls
- **AND** under the legend are, in order, a search input with the visible label "Search zones" (ru «Поиск часового пояса»), the select, whose own label "Time zone" is visually hidden, and the hint; the search input is part of the time zone field, not a form field of its own, and it is marked as controlling the select (`aria-controls`)
- **AND** the chosen option reads "Moscow Standard Time (UTC+03:00), Europe/Moscow" (ru «Москва, стандартное время (UTC+03:00), Europe/Moscow»)
- **AND** the hint under the select, which is part of the select's description, reads "UTC+03:00, Europe/Moscow"
- **AND** every other option of a zone for which `Intl` gives a name has the same form, with that zone's own `longGeneric` name in the UI language and its current offset; the others read as in R2-S13 and R2-S14
- **AND** in a run with the clock fixed in July, the option of "America/New_York" shows the offset "(UTC-04:00)", the one in force then

#### Scenario: web-client/R2-S7 Table rows show the name and the id
- **GIVEN** people with the zones "Europe/Moscow" and "America/Argentina/ComodRivadavia", in separate runs with the UI language `en` and `ru`
- **WHEN** the admin's teacher list, the teacher's Students page and the admin's view of a teacher's students are shown
- **THEN** the Moscow time zone cell has on its first line "Moscow Standard Time (UTC+03:00)" (ru «Москва, стандартное время (UTC+03:00)») and on a second line the visible text "Europe/Moscow", muted and small
- **AND** at 360 CSS pixels both lines of every zone cell wrap and are never cut, and the page has no horizontal scroll

#### Scenario: web-client/R2-S8 Zones are ordered by offset, then by name in the UI language
- **GIVEN** a browser whose zone list (stubbed) holds "Asia/Tokyo", "Africa/Nairobi", "Asia/Riyadh", "Europe/Moscow", "Europe/Minsk", "Etc/GMT+3" and "Etc/GMT+10", and whose own zone is "Europe/Moscow"
- **WHEN** the time zone select is shown with the UI language `en`, and in another run `ru`
- **THEN** in `en` the options are in the order "Etc/GMT+10", "Etc/GMT+3", "UTC", "Asia/Riyadh", "Africa/Nairobi", "Europe/Minsk", "Europe/Moscow", "Asia/Tokyo"
- **AND** in `ru` the order is "Etc/GMT+10", "Etc/GMT+3", "UTC", "Africa/Nairobi", "Europe/Minsk", "Europe/Moscow", "Asia/Riyadh", "Asia/Tokyo"
- **AND** "Europe/Minsk" and "Europe/Moscow", which have the same name and offset, are ordered by id
- **AND** "Europe/Moscow" is preselected and no zone is pinned to the top

#### Scenario: web-client/R2-S9 The search filters by name, id and offset
- **GIVEN** a time zone form in January, the browser's zone "Europe/Moscow" and a zone list (stubbed) that holds "Europe/Moscow", "Asia/Tokyo", "America/New_York", "Asia/Kolkata" and "Etc/GMT-13" (UTC+13:00)
- **WHEN** the user types in the search input, one run for each text: with "Europe/Moscow" chosen, "JAPAN" (UI language `en`), «япония» (`ru`), "tokyo" and "new york"; with "Asia/Tokyo" chosen, "+3", "+03", "utc+3" and "GMT+3"
- **THEN** the options are the zones whose name, id (with `_` read as a space) or offset holds the text, compared case-insensitively, in the order of R2-S8, and the chosen zone, which stays an option and stays chosen
- **AND** "japan", «япония» and "tokyo" leave "Asia/Tokyo" and "Europe/Moscow", "new york" leaves "America/New_York" and "Europe/Moscow", and each of the four offset texts leaves "Europe/Moscow" and "Asia/Tokyo", so "+3" does not match "UTC+13:00"
- **AND** an offset is matched as written "UTC+03:00", "UTC+3", "GMT+03:00" and "GMT+3", with "-" for a negative one and the minutes kept when not zero: "+5:30", "+05:30" and "gmt+5:30" each find "Asia/Kolkata", and "-5" finds "America/New_York"
- **AND** the time zone field adds no status region until its search input first gets focus; from then on the region stays in the page, and it is there, empty, before its text first changes
- **AND** the region announces the number of matching zones, a chosen zone that does not match not counted: in each run above "1 time zone" (ru «1 часовой пояс»); other counts read "{{count}} time zones" (Russian plural forms, R16)
- **AND** clearing the input brings back every zone and empties the announcement, and an input of spaces only counts as empty
- **AND** in each run above the same count shows as muted text between the search input and the select and describes the input, and that text is gone when the input is cleared or holds only spaces

#### Scenario: web-client/R2-S10 A search with no match
- **GIVEN** a time zone form with "Europe/Moscow" chosen, in separate runs with the UI language `en` and `ru`
- **WHEN** the user types "zzzz" in the search input
- **THEN** the muted text "No time zones match" (ru «Подходящих часовых поясов нет») shows between the search input and the select, and describes the input
- **AND** the select offers only the chosen zone, still chosen
- **AND** the status region of R2-S9 announces the same text

#### Scenario: web-client/R2-S11 Enter in the search does not submit
- **GIVEN** each of the four time zone forms with every required field filled and "tokyo" typed in the search input
- **WHEN** the user presses Enter in the search input
- **THEN** no request is sent, the form stays open with its values, and the chosen zone does not change

#### Scenario: web-client/R2-S12 The IANA id is what is sent and stored
- **GIVEN** each of the four time zone forms
- **WHEN** the user finds "Asia/Tokyo" with the search, picks it and submits
- **THEN** the request's `timeZone` is "Asia/Tokyo", with no name or offset
- **AND** `/profile`, opened again against the backend after a save, has "Asia/Tokyo" chosen

#### Scenario: web-client/R2-S13 A zone without a name shows its offset once
- **GIVEN** a teacher whose stored zone is "Etc/GMT+3", for which `Intl` gives only an offset as the name, in separate runs with the UI language `en` and `ru`
- **WHEN** `/profile` is opened, and a table row with that zone is shown
- **THEN** the chosen option and the hint read "UTC-03:00, Etc/GMT+3", and the option of "UTC" reads "UTC+00:00, UTC"
- **AND** the row shows "UTC-03:00" on its first line and "Etc/GMT+3" on the second

#### Scenario: web-client/R2-S14 A zone the browser does not know shows its id
- **GIVEN** a teacher whose stored zone is "Mars/Olympus", which `Intl` rejects
- **WHEN** `/profile` is opened, and a table row with that zone is shown
- **THEN** the chosen option, the hint and the row show "Mars/Olympus" alone, the row on one line, and the page does not fail
- **AND** the option comes after every zone that has an offset
- **AND** saving the profile without touching the field sends `timeZone` "Mars/Olympus"

#### Scenario: web-client/R2-S15 A UI language switch keeps the choice and the query
- **GIVEN** `/profile`, and in another run `/join`, with the UI language `en`, "Asia/Tokyo" chosen and "tokyo" typed in the search input
- **WHEN** the user switches the UI language to `ru`
- **THEN** "Asia/Tokyo" stays chosen and the input still holds "tokyo"
- **AND** the options and the hint are written in Russian, in the order for `ru`

#### Scenario: web-client/R2-S16 The search is disabled while the profile saves
- **GIVEN** a logged-in teacher on `/profile`
- **WHEN** a profile save is still running
- **THEN** the search input and the time zone select are both disabled

### Requirement: R15 Russian strings

The `ru` resources SHALL hold a Russian value, with the same `{{variables}}`, for every
leaf of `en`, and no key `en` lacks except the plural suffixes of R16. With the UI language
Russian, every page, dialog and message state SHALL show Russian text that follows
`design-code.md` "Copy and languages" (R15-S5), wraps and is never truncated, and fits 360
pixels.

#### Scenario: web-client/R15-S1 Every English string has a Russian one
- **GIVEN** the bundled `en` and `ru` resources
- **WHEN** the key-parity check runs
- **THEN** every `en` leaf has a non-empty `ru` leaf and `ru` has no leaf that `en` lacks, except plural suffixes (R16)
- **AND** every leaf has the same set of `{{variables}}` in `en` and `ru`
- **AND** the check reports no problem

#### Scenario: web-client/R15-S2 The parity check names the keys that break it
- **GIVEN** synthetic `en` and `ru` bundles where one `ru` key is missing, one is an empty string, one has no `en` counterpart, one plain key drops a `{{variable}}` that `en` has, and one plain key renames it (`{{name}}` against `{{title}}`)
- **WHEN** the key-parity check runs
- **THEN** it fails
- **AND** the failure lists each of the five key names with its problem

#### Scenario: web-client/R15-S3 Russian pages show Russian text
- **GIVEN** the UI language is `ru`
- **WHEN** the login page, the set-password page (with a token, and with an incomplete link), the not-found page, the teacher's Courses page with its create and rename dialogs, the student cabinet («Кабинет ученика»), the Profile page and the admin teacher list with the create dialog, the deactivate dialog and the issued-link box open are rendered
- **AND** the message states are rendered: the login banners `login.unreachable` and `login.sessionEnded`; `startup.error`; `header.logoutError`; the admin list load error (an `errors.*` message with `ui.tryAgain`); the status badges `ACTIVE`, `WAITING`, `DEACTIVATED` and «Только что добавлена»; one message of every `errors.*` and `fieldErrors.*` key; the Profile error banners `profile.validationFailed`, `profile.validationFailedTeacher`, `profile.wrongPassword` and `profile.passwordValidationFailed`, and the success states `profile.saved` and `profile.passwordChanged`; `issuedLink.copyByHand` and `issuedLink.copied`; `setPassword.incompleteLink`; `languages.loadFailed`, `languages.required` and the `languages.*` options; `adminTeachers.empty` and `adminTeachers.create.validationFailed`; every `courses.*` message and `errors.COURSE_LIMIT_REACHED`; `password.mismatch`, `password.tooShort` and `password.tooLong`; `ui.tryAgain`, `ui.loading`, `ui.show`, `ui.hide`, `ui.showPassword` and `ui.hidePassword`; `header.backToCabinet`
- **THEN** no text on them equals an `en` leaf value, except the values of an allow-list of three: `teachdash`, `English` and `Русский` (`app.name`, `uiLanguage.name.en`, and `languages.ru` together with `uiLanguage.name.ru`, which have the same text in `ru` and `en`); the text compared is the text content of every element and the `aria-label`, `title`, `placeholder` and `alt` attributes, trimmed, against every `en` leaf value minus that set
- **AND** the page titles are «Вход», «Задайте пароль», «Страница не найдена», «Курсы», «Ваш профиль» and «Кабинет администратора»

#### Scenario: web-client/R15-S4 Names and roles keep their case
- **GIVEN** the UI language is `ru`, a logged-in teacher named "Анна", and an admin teacher list with an active teacher with a password and one without
- **WHEN** the app header, the deactivate dialog and the issued-link box are shown for a teacher named "Анна"
- **THEN** the header reads «Анна (учитель)»
- **AND** the deactivate dialog title is «Деактивировать: Анна?» and the issued-link label is «Ссылка для входа: Анна»
- **AND** the row button for the teacher without a password is «Новое приглашение» and for the teacher with a password is «Ссылка для сброса пароля»

#### Scenario: web-client/R15-S5 The Russian copy follows the typographic rules
- **GIVEN** the bundled `ru` and `en` resources
- **WHEN** the copy-rules check runs
- **THEN** no `ru` value contains «пожалуйста», «преподавател», «учетн» or three dots in a row, or the whole word «еще», compared case-insensitively, and no `en` value contains three dots in a row
- **AND** every `ru` value contains a Cyrillic letter, except `app.name` and `uiLanguage.name.en`, which are on an explicit allow-list
- **AND** every `ru` value with a number followed by a unit («символов», «байт», «дней») has a non-breaking space (U+00A0, asserted by character code) between them, so «8 символов», «72 байт» and «7 дней» use it
- **AND** `app.name` has the same value in `en` and `ru`, and `uiLanguage.name.en` and `uiLanguage.name.ru` are the same in both
- **AND** every `adminTeachers.actions.*` `ru` value is at most 24 characters
- **AND** no `ru` value has a one-letter word (a single Cyrillic letter with no letter, digit, `_` or `-` before it) followed by a normal space (U+0020); such a word is followed by a non-breaking space (U+00A0)
- **AND** the only text left out of that check is the typed example «ст о л», quoted in `items.reorder.mode.hint.letters`; the rest of that value is checked

#### Scenario: web-client/R15-S6 Russian pages fit a phone screen
- **GIVEN** the local stack is running with an admin, a teacher without a password and a teacher with a password, the browser has a 360-pixel-wide screen and the UI language is `ru`
- **WHEN** a user opens the login page, the set-password page, the not-found page, and a logged-in teacher opens the Courses page, with a course whose title is a 200-letter Cyrillic word and a course with a target language, and then the create dialog (with a field error and the limit banner) and the rename dialog (with the `TITLE_TAKEN` error), and a logged-in teacher and admin open the cabinet, Profile and admin pages
- **AND** on the admin page the create dialog, the deactivate dialog and the issued-link box are opened in turn, the two longest admin rows are shown (the just-added teacher: name, «Ожидает пароля», «Только что добавлена», «Новое приглашение», «Деактивировать»; and a teacher with a password: «Ссылка для сброса пароля», «Деактивировать»), and the banners are shown (login `login.unreachable` and `login.sessionEnded`, the Profile error banners, the admin load error)
- **THEN** on every page and dialog `document.documentElement.scrollWidth <= clientWidth` and no element is wider than the viewport
- **AND** the buttons of the create dialog and of the issued-link box may sit on two lines
- **AND** with the browser 768 pixels wide, the admin list with its two longest rows meets the same two checks (the current CSS has no `72rem` container condition, so the existing wrapping rule applies between 360 and 72rem)

### Requirement: R43 Public frame and form layout

The login, set-password and join pages SHALL share one public frame: a banner-landmark band above `<main>` with the wordmark and the interface language select (R20), and below it a centred `--form-width` form column that starts `--login-top-offset` under the band from 40rem and `--space-section` under it below 40rem. The band SHALL stay while `/login` shows its loading text or startup error. The form SHALL NOT be vertically centred, so a banner grows it downward only.

#### Scenario: web-client/R43-S1 The band is a banner landmark before main with a plain wordmark
- **GIVEN** an anonymous user on `/login` and on `/set-password` in `en` and in `ru`
- **WHEN** the page is rendered
- **THEN** one top-level `<header>` with the banner role, filled with `--color-rail`, comes before the one `<main>` in the DOM, and holds the wordmark "teachdash" as plain text with `translate="no"` that is not a link, and the language select
- **AND** the band holds no heading and the page's only heading is the title in `<main>`
- **AND** the Tab order starts with the select, then the email field, the password field, its Show button and the submit button on `/login`

#### Scenario: web-client/R43-S2 The band keeps its look and height
- **GIVEN** the local stack is running, `/login` and `/set-password` at 1280 and at 360 CSS pixels, in `en` and in `ru`
- **WHEN** the band is measured and its rules are read
- **THEN** its fill is `--color-rail`, it has a `--color-divider` line below it and no shadow, and its height equals `--topbar-height` at 360 and at 1280 (at least that when the content wraps)
- **AND** the wordmark is at the start and the select at the end, both inside the viewport, and the document has no horizontal scrolling
- **AND** at 320 CSS pixels or with large text the select drops below the wordmark inside the band, with no overflow or clipped focus ring

#### Scenario: web-client/R43-S3 The form column is narrow and centred
- **GIVEN** `/login` at 1280 and at 360 CSS pixels, and `/set-password` at 1280
- **WHEN** the form's fields are measured
- **THEN** at 1280 the form column is `--form-width` wide and centred, and each input is `--form-width` wide, never wider than the screen minus `--space-group` on each side
- **AND** at 360 each input is the screen width minus `--space-group` on each side
- **AND** the submit button width follows R27-S9

#### Scenario: web-client/R43-S4 The form top is measured from the band and does not move
- **GIVEN** `/login` at 1280x800, at 600 CSS pixels wide, and in a 1280x400 window, in separate runs
- **WHEN** the top of the title is measured from the bottom edge of the band
- **THEN** at 1280 wide it equals `--login-top-offset`, and at 600 wide, below 40rem (640 CSS pixels), it equals `--space-section`; in the 400-pixel-high window it is still below the band and the submit button can be reached by scrolling
- **AND** after a failed login, or with the unreachable or session-ended banner shown, the title's top is at the same position and only the content below it moves down
- **AND** the page is not vertically centred

#### Scenario: web-client/R43-S5 Set-password uses the same frame and offset
- **GIVEN** `/set-password` with a link token, one with a rejected password hint and a form-level error, and one without a token, at 1280 and at 360 CSS pixels
- **WHEN** each page is rendered
- **THEN** each has the band, and the title is at the same offset from the band as on `/login` at the same width
- **AND** with a hint and a form-level error the form grows downward and the page scrolls on a short window, with the submit button reachable
- **AND** without a token the title and its alert show in the same frame and no form is shown

#### Scenario: web-client/R43-S6 The banner under the title keeps its gap above the first field
- **GIVEN** `/login` with the unreachable banner, then with the session-ended banner, then with both, at 1280 and at 360 CSS pixels, in `en` and in `ru`, and `Page.module.css` read as text
- **WHEN** the banners and the first field's label are measured
- **THEN** the bottom of each banner is at least `--space-block` above the top of the next banner or of the label, and the banners come directly after the title
- **AND** the rule that sets that gap in `Page.module.css` lists the new form layout's class as well as the existing ones, so login leaving the reading layout does not remove it

#### Scenario: web-client/R43-S7 The login help line wraps without a lone last word
- **GIVEN** `/login` at 1280 and at 360 CSS pixels in `ru`, and in `en`, and `Text.module.css` read as text
- **WHEN** the help line under the form is rendered
- **THEN** the shared `Text` rule has `text-wrap: pretty` and the help line's words are unchanged; in `ru` the space after each one-letter word in it is a non-breaking space (U+00A0)
- **AND** in `ru` no line of the help line ends on a one-letter word, at 1280 and at 360
- **AND** where the browser supports it, the last line of the Russian line at 360 holds more than one word

#### Scenario: web-client/R43-S8 The join page uses the same frame and offset
- **GIVEN** `/join#token=abc` for an anonymous visitor, in its checking state, with the visitor form and with the invalid-link banner, at 1280 and at 360 CSS pixels, in `en` and in `ru`
- **WHEN** each state is rendered
- **THEN** each has the band as in R43-S1 and the one heading in `<main>` is the title, at the same offset from the band as on `/login` at the same width
- **AND** the language select is the first tab stop, before the form's fields
- **AND** the visitor form is `--form-width` wide and centred (R43-S3), grows downward only, and the page scrolls on a short window with the submit button reachable
- **AND** for a signed-in student, teacher and admin on `/join#token=abc` the band and the language select are the same (R20), and the select is the first tab stop
- **AND** the document has no horizontal scrolling at 360
