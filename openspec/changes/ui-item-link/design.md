# Design: link item

## Context

The registry (`items/registry.ts`), the draft flow (web-content-items R15 to R17), the Save check (`registerCheck`, R7-S15), the 400 mapping (`pages/saveErrors.ts`) and the handling of answerless types in `ui/LessonItemView.tsx` exist. See proposal.md "Why".

## Goals / Non-Goals

Goals: the thirteenth entry (index 12, after Video, D16) with its Editor and View; a client check by the address, blank and length rules of item-link R2 (NUL and lone surrogates in the title or note are left to the backend: 400 at `payload`, shown in the banner). Non-goals: proposal.md "Out of scope".

## Decisions

1. **Files:** `frontend/src/items/link/{entry.tsx, Editor.tsx, check.ts, entry.module.css}`. The new-tab link stays inside `items/link` until a second user appears.
2. **Check (`check.ts`), one error per field, in this order:** blank (`items/isBlank.ts`, not `trim()`) gives `REQUIRED`; then `.length` (UTF-16) over 2000, 200 or 1000 gives `TOO_LONG`; then, for the address: (a) `/[\\\p{Z}\p{Cc}\p{Cf}]/u` matches: invalid; (b) no prefix `/^https?:\/\//i`, written WITHOUT the `u` flag (with it `httpſ://` passes): invalid; (c) the authority ends at the first `/`, `?` or `#`; no `@` in it; (d) split at the first `:`; the host is not empty; a port, when there is a colon, matches `/^[1-9][0-9]{0,4}$/` and is at most 65535. No stricter rule (`[abc]` and `!!` are accepted, as by the backend). No `new URL()`. The note is checked only when it is not blank.
3. **Message choice for an address `INVALID_FORMAT`:** from the text of the Save press (the snapshot): a match of `/[\p{Z}\p{Cc}\p{Cf}]/u` gives `errors.url.space`; else no scheme prefix gives `errors.url.noScheme`; else `errors.url.INVALID_FORMAT`. So a `\` takes the general message unless the scheme is missing. A backend 400 uses the same choice over the sent text. Messages are built once per set of errors, as `items/numeric/Editor.tsx` does.
4. **400:** `saveErrors.ts` is unchanged. For a code at `payload.url|title|note` the text is `items.link.errors.<path>.<CODE>`, else `fieldErrors.<CODE>`, else the field is not marked and `EditorPane`'s count rule adds the banner (R7-S14).
5. **Payload:** emitted on change only, never on mount; no `note` key while the note is blank (the dirty check `jsonEqual` compares key sets), the typed text stays in the field. The Editor holds the three strings and, as `items/numeric/Editor.tsx` does, derives them again from the payload during the render only when its emitted form (blank note left out) differs from that of the typed ones (Discard, "Load saved version"), so the caret, the focus and a blank-typed note stay otherwise. The page already clears the errors then (`dropDraft` in `pages/LessonPage.tsx`).
6. **Host:** from the stored string, between `//` and the first `/`, `?`, `#` or `:`, only when the address passes the check. The `href` is the stored string.
7. **`project` and `outlineText`** are total over `null` and unknown values. `project` gives `{url, title}` as strings ("" for a non-string value) and `note` only when it is a non-blank string; `View` also accepts the student `content` of that shape. `outlineText` gives "title (host)"; the title alone without a usable address; the host alone for a blank or non-string title with a usable address; "" with neither, so `ui/ItemRows.tsx` shows and names the row by the type's short name alone (its existing fallback for an empty text).
8. **Focus, footer, draft, conflict, preview delay:** existing behaviour of `EditorPane`; nothing is added.
9. **Tests:** unit for every case of the check, the message choice, `project` and `outlineText`; component for the Editor, the 400 mapping and the View; `e2e/itemLink.spec.ts` against the real backend for the add, edit and student round trip, 360 px and the keyboard. No 400 at a `payload.<path>` of a link is reachable through the UI, because the client check equals the backend rule, so R2-S8 and R2-S9 use a mocked 400.

No new dependency. No Flyway migration.

## Existing tests this change edits

The base is `main` with Video (#901). Rule: only the expected lists and counts gain "Link" (twelve entries become thirteen), the positions of picker entries after "Video" move up by one, and picker viewport heights are raised for the thirteenth entry with a margin for Linux fonts (the implementer measures the values). Every assertion on Video stays as on `main`; no assertion is dropped and no THEN weakened (D17).

- Unit: `ui/ItemPicker.test.tsx` (R2-S2, R2-S20, the Russian names test, R7-S17, R12-S9), `items/registry.test.tsx` (R7-S9), `items/testOnlySetup.test.ts` (R13-S4), `pages/ItemEditor.test.tsx` (R7-S1), `ruPages.test.tsx` (web-content-items/R2-S19), `items/{free-text,true-false,reorder,sort,wordBox}/registered.test.tsx`, `items/video/entry.test.tsx` (the registry length only; Video stays at index 11). In `reorder` and `sort` the group "Material" has 3 entries.
- E2E: `items.spec.ts` (R2-S2, R2-S3, R2-S9, R2-S13, R2-S20), `russianFit.spec.ts` (R2-S19), `itemWordBox.spec.ts` (R4-S1: 13 entries, "Sorting into columns" at index 12), `itemSort.spec.ts` and `itemReorder.spec.ts` (the group "Material" has 3 entries).
- The list may be incomplete: the merge runs the specs and names any other edit under the same rule. `e2e/fixtures/typeCatalogue` and `typeCatalogueFit.spec.ts` build from the catalogue and are expected unchanged.

## UI design

### Screens touched

- The teacher's lesson page: the type picker (a new entry "Link" after "Video" in "Material"), the outline row, the editor pane and its "How students see it" box.
- The lesson preview page and the student's lesson page: the View.

### Layout (desktop and 360 px)

The editor is one column below 50rem of its width and has the sticky preview beside it from 50rem (existing). The fields stand in one column `--space-block` apart. The View, in the student column and the preview box, is the same at 360 px and wider: the link and host wrap on one line, the note below.

```
Title (optional)
[                                              ]
Web address
[                                              ]
Starts with http:// or https://
Link title
[                                              ]
Note (optional)
[                                              ]  3 rows
                                  [Save] [Discard]
How students see it
+--------------------------------------------------+
| Dictionary (opens in a new tab)   example.com    |
| Use it daily.                                    |
+--------------------------------------------------+
```

### States per screen

- Editor: empty draft (empty fields, the draft's muted preview line); errors at fields, and the footer banner for an error no field shows; loading, saving, saved, unsaved, conflict and gone are the existing footer's. Nothing new is disabled.
- View: full; no note; untitled item (no heading); address that fails the check (plain title, no host); blank title (plain host); nothing to show (muted line). No loading or error state of its own.
- Outline row: "Title (host)"; title only; host only; type name only; the draft row "Not saved yet".
- Picker: one more entry, existing look.

### Copy (i18n keys and text)

Keys under `items.link.*`. In the Russian strings a one-letter word is followed by U+00A0, and U+00A0 stands between a number and «символов» (web-client R15). `{{max, number}}` is 2000, 200 or 1000.

| key | en | ru |
| --- | --- | --- |
| `urlLabel` | Web address | Адрес страницы |
| `urlHint` | Starts with http:// or https:// | Начинается с http:// или https:// |
| `titleLabel` | Link title | Название ссылки |
| `noteLabel` | Note (optional) | Примечание (необязательно) |
| `errors.url.REQUIRED` | Enter the web address. | Введите адрес страницы. |
| `errors.url.TOO_LONG` | The address is longer than {{max, number}} characters. Use a shorter one. | Адрес длиннее {{max, number}} символов. Используйте более короткий. |
| `errors.url.noScheme` | Start the address with http:// or https://. | Начните адрес с http:// или https://. |
| `errors.url.space` | The address has a space or a hidden character. Delete it, and check the start and the end. | В адресе есть пробел или скрытый символ. Удалите его, проверьте начало и конец. |
| `errors.url.INVALID_FORMAT` | Check the address. It needs a site name, no \ anywhere, no @ before the first /, and a port, if any, from 1 to 65535. | Проверьте адрес. Нужно имя сайта, без \ в любом месте и без @ до первой /, а порт, если есть, от 1 до 65535. |
| `errors.title.REQUIRED` | Enter the link title. | Введите название ссылки. |
| `errors.title.TOO_LONG` | The link title is longer than {{max, number}} characters. Shorten it. | Название ссылки длиннее {{max, number}} символов. Сократите его. |
| `errors.note.TOO_LONG` | The note is longer than {{max, number}} characters. Shorten it. | Примечание длиннее {{max, number}} символов. Сократите его. |

Reused: `content.opensInNewTab`, `items.editor.preview.empty`, `fieldErrors.*`, `items.types.link.*`.

### A11y (focus order, keyboard, aria-*)

- DOM and Tab order: Title, Web address, Link title, Note, Save, Discard, then the preview's link. Enter in a one-line field submits.
- Field errors: `aria-invalid` and `aria-describedby`, no `role=alert`; focus on the first invalid field.
- The link is a native `<a>`, named "Title (opens in a new tab)". The hint has the UI `lang`, the title and note the course's `lang` (none when it is empty). The host has `dir="ltr"` and `translate="no"`.
- No live region and no new `aria-*` beyond the field components.

### Components and tokens

Reused: `TextInput` (its `inputMode` union gains `'url'`, additive), `TextArea`, `PlainText`, the footer. New CSS only for the field stack and the View. **New tokens: none.**

### Visual plan per screen and state

Editor (desktop pane, one column below 50rem, two with the sticky preview from 50rem; phone view):
- Hierarchy: the head (item title or "Link"), then the fields, then Save; the preview secondary.
- Fields in a column `--space-block` apart: "Title (optional)" (existing), "Web address" with hint, "Link title", "Note (optional)" textarea of 3 rows.
- Errors: the existing field error look. Footer and its states: existing. Tokens: existing field tokens only.

View (student page column and preview box, 360 px to the reading width):
- Line 1: the link (primary; `--color-accent`, underline, `--underline-offset`, hover `-hover`, active `-active`, visited the same) with "(opens in a new tab)" inside it; then the host (`--color-text-muted`, `--text-base`); wrapping flex, `gap: var(--space-inline)`, baseline.
- Line 2: the note, `--text-reading` / `--line-height-reading`, `pre-wrap`, `--space-inline` above.
- Link text `--text-reading`. All three `overflow-wrap: anywhere`, `min-inline-size: 0`. No box, icon or card. Focus: the global ring.

Outline row: type icon `tLink`, short name "Link" («Ссылка»), text "Title (host)", wrapping, never clamped.

Picker: one more entry, "Link" after "Video" in "Material".

Departure: D5 (no right-hand metadata in the row).

### Live-check items

Not shot because phone width and other locales are covered by Playwright and the live check.
- `/teacher/courses/{c}/lessons/{l}?item={i}`, teacher, `en` and `ru`, 360 px: editor, three errors, preview with a 100-letter host and title; no page scroll.
- Same route, `ru`, 1280: labels and long messages wrap.
- `/student/courses/{c}/lessons/{l}`, student, 360 px `en`/`ru`: link, host, multi-line note wrap; tap opens a new tab; lesson stays.
- Same, real phone: URL keyboard in the address field (teacher), no auto-capital.
- `/teacher/courses/{c}/lessons/{l}/preview`, teacher, 360 px: view as on the student page.
- Editor 1600+ (two columns): preview beside the form with a long host.
- Safari desktop: keyboard reaches the link (Option+Tab) and the ring is visible.
- `/teacher/courses/{c}/lessons/{l}?item={i}`, teacher, `en`, 1280: empty the link title of a saved item (preview: host as plain text), then the address too (preview: the muted line).
- Same route, teacher, `en`: paste an address with a trailing space and press Save: the space message shows; nothing is altered.
- `/teacher/courses/{c}/lessons/{l}`, teacher, `en`, 1280x720 and 360 px, "Add item" open: the taller picker panel scrolls inside.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.
- "One accent, petrol `#155770`, used rarely, for actions and place, never for status: primary buttons, links, the focus ring..." (design-code.md#Direction)
- "Never below `--text-small`... student content is never small." "Student reading text (lesson, homework, builder preview): `--text-reading` with `--line-height-reading`." (design-code.md#Type)
- "Labels are 600 at base size." "Sentence case, no all-caps." (design-code.md#Type)
- "Parents lay children out with `gap`; components do not carry outer margins." (design-code.md#Space and shape)
- "Buttons never touch fields, cards or each other." (design-code.md#Space and shape)
- "Focus: `:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring`... `outline: none` is never used." (design-code.md#States)
- "Hover: one step... Hover is applied only under `@media (hover: hover)`." "Active: one more step... with no layout shift." (design-code.md#States)
- "Error: an input gets a `--border-width-strong` `--color-danger-text` border..., an alert icon... and the message below it in danger text at `--text-small`; `aria-invalid="true"` and `aria-describedby`. A form-level error is a banner." (design-code.md#States)
- "Empty: text that says what is missing... no image assets." (design-code.md#States)
- "A field is a label (600), the control, an optional hint (`--text-small`, muted) and an error, with `--space-adjacent` between them; fields in a form are `--space-block` apart." (design-code.md#Components/Fields)
- "Optional fields get "(optional)" in the label." (design-code.md#Components/Fields)
- "Item row: ... then the item text..., then metadata on the right... The text wraps and is never clamped." (design-code.md#Components/Builder)
- "The student preview is "How students see it", a `--color-surface-sunken` box in `--text-reading`." (design-code.md#Components/Builder)
- "At 360 every page fits without horizontal scroll." "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping..., not by truncating." (design-code.md#Layout and screens)
- "UI copy is neutral, sentence case, second person, no apologies." "In Russian copy a one-letter word is followed by a non-breaking space." (design-code.md#Copy and languages)
- "Content blocks in a lesson carry the course's `lang`; the UI carries the UI language." (design-code.md#Accessibility)
- "Use native keyboard behavior first." "After a form request ends... a field error keeps the focus on that field." (design-code.md#Accessibility)
- "Errors inline next to fields; focus on error follows web-client R14-S12 and R17-S3." "Use correct `type` ... and `inputmode`." (checklist.md#Forms)
- "Text containers handle long content..." "User-generated content: anticipate short, average, and very long inputs." (checklist.md#Content Handling)
- "Error messages say what happened and how to fix it." (checklist.md#Content & Copy)
- "The specific problem ("The email needs an @", not "Invalid input")." (critique-rubric.md#9. Help users recognise, diagnose and recover from errors)
- "A button says exactly what happens... Errors don't apologise and are never vague." (frontend-design-copy.md#Writing in the interface)
- "Combine levers, don't multiply." (refactoring-ui.md#1. Visual hierarchy)
- "Don't truncate: body text, important information, search results, error messages." (refactoring-ui-patterns.md#Text wrapping and truncation)
- "Do not rely on eyesight alone... Information conveyed by colour also needs text, shape, iconography or position." (visual-colour.md#Perception)
- "2.4.4 Link Purpose: link purpose clear from link text or context." "2.5.3 Label in Name." (accessibility-wcag22.md#Success criteria by level)
- "Interactive targets must be at least 24 x 24 CSS pixels... Exceptions: inline text links." (accessibility.md#Target size (2.5.8), new in 2.2)

### Shot list

Desktop 1280x800, `en`.
Full screens
1. Lesson page, saved link item open (outline row with "Title (host)", editor filled): the main modified screen.
2. Lesson page, new link draft after Save with empty fields: draft and error state.
3. Student lesson page with two link items (with title and note; untitled, no note, long host): the student view.
Crops
4. Preview box, full item (the fourth part of the editor, may be below the fold).
5. Address field: missing scheme; space message (also shows link-title and note TOO_LONG if in the same crop).
6. Preview with an invalid address (plain title, no link).
7. Picker "Material" group, before (Theory, Video) and after (Theory, Video, Link). Also two crops: the address field with the general "Check the address…" message, and the preview link with keyboard focus.

## Risks / Trade-offs

- web-item-video/R1-S1 on `main` calls Video "the last entry of the registry"; with Link after it (D16) that is no longer so. This change does not edit that spec; it is an open question to the main agent.
- A View that links any stored string could render `javascript:`. Guard: the anchor exists only when the check passes (web-item-link/R3-S3).
- Other orchestrators add types to the same registry and picker tests; a later merge needs new lists, counts and heights.
- A Cyrillic host can imitate a Latin one. The issue chose raw display; not reopened.
- The browser's `\p{..}` tables and the JVM's may differ for newly assigned characters; the backend then answers 400, shown with the general message.
