# Design

## Context

See proposal.md. On `main` (705d7862, merged into the branch by tasks group 5) the registry holds thirteen entries, `link` the last (`ITEM_TYPES` in `frontend/src/items/registry.ts`); a type whose `initialPayload` returns `null` opens a local draft (web-content-items R15-R17). `catalogueRowOf('embed')` already has the group, the names and `tEmbed`. The backend (`item-embed`, #227) stores `{url, title}` raw and gives a student `{provider, embedId, title}`. `infra/Caddyfile` already allows `frame-src https://wordwall.net https://learningapps.org`. The video type (`items/video/`) is the closest precedent. `src/api` needs no change (payload and content are `unknown`).

## Goals / Non-Goals

- Goals: the `embed` entry with its editor and view, one pure parser shared by `project`, the check, the hint and the outline row, the MODIFIED requirements a fourteenth entry makes wrong, and tests that never load a provider.
- Non-goals: a provider API or `postMessage`, failure detection, other providers, list or create code (#578), new tokens, dependencies, CSP or backend changes, any behaviour change of the video type.

## Decisions to check

The engineer reads these first: **D1** the 4:3 frame (live check); **D4** one refusal message, with no extraction from a pasted iframe; the unverified Wordwall frame (Risks); and the missing access check from Russia and the EU (constitution §10, "Live-check items"). No token, radius, shadow or dependency is added (D19).

## Decisions

1. **Module layout**, all new under `items/embed/`: `parse.ts` (the parser), `limits.ts` (2000, 200), `project.ts` (`project`, `outlineText`), `messages.ts`, `Editor.tsx`, `View.tsx`, `View.module.css` (only `.frame` with 4:3), `entry.tsx`. Data flow: typed fields, then `Editor` `onChange({url, title})`, then the page draft, then `project(draft)` in the preview box and `View`. On the student page the `View` gets the backend's content and no url exists there.
2. **Reuse from video (D13).** `video/youtube.ts` exports `scan` only (one word added, no behaviour change); `scan` returns the parsed query pairs and already applies the refused characters, the ASCII-only scheme match, the authority rules (`@`, `:`) and the fragment and query split. `View` imports `video/View.module.css` (`view`, `title`, `placeholder`, `player`, `link`, `visuallyHidden`, `empty`), so a video style change also changes embed, which is wanted. Also reused: `items/isBlank`, `items/PlainText`, `items/text` `firstLine`, `items/rowList/messageHelpers`, `ui/TextInput` (`inputMode="url"` exists), `ui/LiveStatus`, `ui/useDebouncedCallback`, `TEmbedIcon`, `jsonEqual`. Not reused: video's `Frame` (it hardcodes sandbox, `allow` and icon). Alternatives: a new shared module (more edits of video code and tests), a copy (about 100 duplicate lines).
3. **The parser, `items/embed/parse.ts`, pure.** It mirrors the backend's `EmbedUrlParser` over `scan`, never `new URL()`, and returns `{provider, embedId}` or nothing, never throwing:
   1. blank (`isBlank`) or longer than 2000 UTF-16 units: nothing (the check says `REQUIRED` or `TOO_LONG` first);
   2. the host is exactly `wordwall.net`, `www.wordwall.net`, `learningapps.org` or `www.learningapps.org`; no percent decoding, paths case-sensitive;
   3. Wordwall: the path is `/embed/<id>`, or one segment `[a-z]{2}` or `[a-z]{2}-[a-z]{2}` before `/embed/`; the id is the whole rest, `^[0-9a-f]{32}$`; the query is ignored;
   4. LearningApps: the path is exactly `/watch`; exactly one query pair is named `app`; its value is `^[A-Za-z0-9]{4,32}$`, case kept.
4. **The payload the Editor emits (D6).** `{url: url.trim(), title}` on each change, never on mount; the title is always present and as typed. The fields are re-derived from the payload only when `!jsonEqual(emitted(fields of the payload), emitted(typed fields))`, as video, so outer spaces stay in the field and the note reads "Saved".
5. **The check and the messages (D4, D5).** `messages.ts` maps both the registered check and a 400. Address: blank `REQUIRED`; over 2000 `TOO_LONG` (the trimmed text); the parser gives nothing `INVALID_FORMAT`. Title: blank `REQUIRED`; over 200 `TOO_LONG`. All found errors come in one object. Another code shows `fieldErrors.<code>`; a bare `payload` or an unknown field marks nothing, so the page's banner shows. The address message is dropped on edit by the video record (`editedFor`); `ui/EditorPane.tsx` is not changed.
6. **The hint and the announcement (D2, D3).** The hint is `recognised` + ". " + `note` when the trimmed address is recognised, else `urlHint` + " " + `note`. `LiveStatus` gets `recognised` alone, set by a 1 s debounce after an edit, only when the provider differs from the baseline (the one last written, or the one at mount). An address that stops being recognised empties the status, cancels the timer and forgets the baseline; a resync empties it, cancels the timer and sets the baseline to the reset payload's provider.
7. **The view (D7-D11).** The title `<p>` (`PlainText`, content `lang`), a Frame component keyed by the iframe `src` holding the placeholder, the iframe and the `loaded` flag (no live iframe changes `src`, which would add a history entry), and the link. The `View` itself checks `provider` and that provider's id pattern before building `src`: Wordwall `https://wordwall.net/embed/<embedId>`, LearningApps `https://learningapps.org/watch?app=<embedId>`. A blank or non-string title: no paragraph, frame `title` = the provider name, no link suffix. UI strings and the fallback frame title carry `lang` = the UI language. No `allow` attribute.
8. **`project` and `outlineText` (D12).** `project(payload)` = the parser over `payload.url` as stored (no trim, as the backend) plus `title` when it is a non-blank string; total over `null` and unknown shapes; nothing recognised gives no `provider` and no `embedId`. `outlineText` = "`firstLine(title)` (Wordwall)", the one that exists alone, or `""`; provider names are constants in the module.
9. **The entry (D14).** Code, names and icon from the catalogue, `initialPayload: () => null`, `draftPayload: () => ({url: '', title: ''})`, no `answerBody`, `check` or `AnswerResult`; appended last in `ITEM_TYPES`, after `linkEntry` (the fourteenth, index 13).
10. **Tests.** Vitest for the parser (the tables of item-embed R1-S8 and R2-S4 to R2-S8), the entry, `outlineText`, Editor, messages and View; jsdom loads no iframe. Playwright `e2e/itemEmbed.spec.ts` with a helper `e2e/embedStub.ts` that routes `https://wordwall.net/**` and `https://learningapps.org/**` with `page.context().route` (the `page.route` of the issue, at context level as `youtubeStub.ts`, so frame requests are caught) to a local stub page, set before the first navigation of every test that shows an embed, the zshots run included. No test loads a provider.

## Risks / Trade-offs

- **Wordwall is unverified.** Cloudflare answered 403 to curl and a headless browser: a bare `/embed/<id>` without `themeId`, a redirect (which the CSP would block unless it stays on `wordwall.net`), framing headers and the behaviour under the sandbox were not seen. Stubbed tests pass whatever it does: the real-game Proof is needed.
- **LearningApps** renders under the sandbox (headless); game interaction, fullscreen and popups were not exercised.
- **The sandbox** has no `allow-popups-to-escape-sandbox`, so a tab opened from inside a game stays sandboxed and may misbehave (the attribute string is binding; live check).
- **4:3 at 360 px** is about 336x252: an app designed for 500 px height scrolls inside the frame and traps the page scroll gesture; the link is the way out.
- **`load` fires on failure too**: a blocked game leaves the provider's error or a blank frame; only the link helps.
- **Two near-identical titles** (the item's and the activity's) may stand above the frame.
- **Crossing 64rem** remounts the Editor: a removed address message may return beside "Recognised", typed outer spaces are lost, the preview game restarts (as video).
- **The preview loads the real game** for a teacher on every visit of an embed item.
- **Merge of `main`.** Where the branch and `main` made the same edit to a count or an index (both went from twelve to thirteen entries), git merges it with no conflict and the value is wrong by one: every count, index, Tab run and picker height is checked, not only the conflicts. Another type merging first moves them again, and the later change rewrites the MODIFIED blocks.

## Migration Plan

No Flyway migration, no new dependency, endpoint, token, radius, shadow or CSP change. Rollback is a revert.

## Existing tests this change edits

A fourteenth type changes lists, counts and picker indexes; no assertion is dropped and no THEN is weakened (D18). Paths are under `frontend/`; the state is `main` 705d7862 (thirteen entries) merged with the branch, so find the places by content, not by line number. A file not named here is named in the slice report and the PR before it is edited.

- `src/ui/ItemPicker.test.tsx`: the count and entries, the Tab run, the Russian entries, the registry codes.
- `src/items/registry.test.tsx`: the codes, the `en` and `ru` tables, the entries of R12-S6 and their keys.
- `src/items/video/entry.test.tsx`: the registry length 14 (video stays index 11).
- `src/items/link/entry.test.tsx`: the registry length 13 to 14 (link stays index 12).
- `src/items/testOnlySetup.test.ts`: the codes.
- `src/items/free-text/registered.test.tsx`, `true-false/registered.test.tsx`, `reorder/registered.test.tsx`, `sort/registered.test.tsx`, `wordBox/registered.test.tsx`: codes, counts and indexes.
- `src/items/gapFill/Editor.test.tsx`, `View.test.tsx`, `src/ruPages.test.tsx`: Gap fill is button index 4 (3 on `main` and on the branch alone).
- `src/pages/ItemEditor.test.tsx`: the application-registry run of R7-S1.
- `e2e/items.spec.ts`: entries, `nth` indexes, Tab runs and disabled entries.
- `e2e/russianFit.spec.ts`, `e2e/itemWordBox.spec.ts`: counts and indexes.
- `e2e/itemSort.spec.ts`, `e2e/itemReorder.spec.ts`: the "Material" count is 4 (3 on `main` and on the branch alone).
- **Picker viewport heights** (`e2e/items.spec.ts`, `e2e/russianFit.spec.ts`, `e2e/itemWordBox.spec.ts`): `main` sized them for thirteen entries with "Link", the branch for thirteen with "Embed". The `frontend-implementer` measures the panel with fourteen (`en` and `ru`, at the widths of each test, with the limit banner where the test shows it) when the merge is done and raises each height that no longer fits, reporting the numbers; no height is given here. Measured after the merge (macOS): 928 px `en`, 964 px `ru`, 1043 px `ru` with the banner; heights are now 1380 and 1080 (`items`), 1090 (`itemWordBox`), 1150 (`russianFit`).

`e2e/typeCatalogueFit.spec.ts` uses its own registry of all 19 types and is not expected to change.

## UI design

### Screens touched

The lesson builder (`/teacher/courses/<c>/lessons/<l>`: picker, outline row, editor, preview box), the lesson preview page and the student lesson page.

### Layout (desktop and 360 px)

```
Editor                                View (student page, preview page, preview box)
Title (optional)   [______________]   Activity title
Embed address      [______________]   +---------------------------+
  hint (where to copy from, or        |  4:3 iframe / placeholder  |
  Recognised: X. + note)              |                           |
  error                               +---------------------------+
Activity title     [______________]   Open in a new tab
footer; How students see it
```

Desktop: as other editors, two columns from the editor's 50rem. 360 px: one column, the hint wraps to 3-4 lines; the frame is the column's width.

### States per screen

- Empty: a draft has empty fields, the static hint and, until the first Save, the shared line "Appears here after you save the item." with no box. In a saved item an address that is not recognised shows the muted line in the preview box.
- Error: the field error under the address or the activity title; the footer banner only for a code that marks no field.
- Loading: the placeholder until the iframe's `load`; no spinner, no text.
- Disabled: only the existing footer states; the fields have none.
- Success: the recognised hint; "Saved" in the footer.

### Copy

Keys under `items.embed`; `␣` is U+00A0. No straight quotes in any string.

| Key | en | ru |
|---|---|---|
| urlLabel | Embed address | Адрес для встраивания |
| urlHint | Copy the address after src= from the embed code of a Wordwall game or a LearningApps app. | Скопируйте адрес после src= из кода для встраивания игры Wordwall или приложения LearningApps. |
| recognised | Recognised: {{provider}} | Распознано: {{provider}} |
| note | Students see the game with its default theme and language. | Ученики увидят игру с␣темой и␣языком по умолчанию. |
| titleLabel | Activity title | Название упражнения |
| errors.url.REQUIRED | Enter the address of the game or app. | Введите адрес игры или приложения. |
| errors.url.TOO_LONG | The address is longer than {{max}} characters. Use a shorter one. | Адрес длиннее {{max}}␣символов. Укажите более короткий. |
| errors.url.INVALID_FORMAT | Enter the address from the embed code of a Wordwall game or a LearningApps app, starting with https://, not the address of its page or the whole code. | Введите адрес из кода для встраивания игры Wordwall или приложения LearningApps, который начинается с␣https://, а␣не адрес страницы и␣не весь код. |
| errors.title.REQUIRED | Enter the activity title. | Введите название упражнения. |
| errors.title.TOO_LONG | The activity title is longer than {{max}} characters. Shorten it. | Название упражнения длиннее {{max}}␣символов. Сократите его. |
| openNewTab | Open in a new tab | Открыть в␣новой вкладке |
| previewEmpty | The game appears here once the address is recognised. | Игра появится здесь, когда адрес будет распознан. |

Hint = `recognised` + ". " + `note` when recognised, else `urlHint` + " " + `note`; `LiveStatus` gets `recognised` only. The provider names "Wordwall" and "LearningApps" are constants, not keys. `{{max}}` goes through `Intl.NumberFormat`. Other codes use `fieldErrors.<code>`. The link's name is `openNewTab` plus the hidden ": " and the title.

### A11y

- Focus order: Title, address, activity title, "Save", "Discard", then the preview's frame and link; in the View the frame, then the link. A pick opens the draft with focus on the item Title (web-content-items R15-S1).
- Keyboard: native controls only, no key handler; Enter in either input saves. Tab enters the game frame and leaves to the link; Escape inside the frame does not reach the app.
- A Save refused by the check: focus on the first marked field (address, else title); the address's `aria-describedby` is the hint, then the error; `aria-invalid` on a refused field; no `role="alert"` on a field message; one hidden `role="status"` for the recognised text.
- A 409 uses the shared banner; "Load saved version" resyncs the fields, empties the status and announces nothing. Discard uses the shared dialog.
- The iframe has a `title` with the matching `lang`; the placeholder and its icon are `aria-hidden`.
- The link's visible text is in its accessible name; the link carries the UI `lang`, the hidden title the content `lang`.

### Components and tokens

Reused: the components of decision 2. New: `items/embed/`. Tokens: all existing, none added or changed; no radius or shadow added.

### Visual plan

Editor, filled (saved Wordwall item):
- Primary: the address field. Secondary: activity title, preview box. Tertiary: the recognised text and note (field hint look, `--text-small`, muted; no icon, no success colour).
- Order: Title (optional), Embed address, hint paragraph, error; Activity title; footer; "How students see it". Fields `--space-block` apart. Two columns from the editor's 50rem as today. At 360 one column, hint wraps to 3-4 lines.

Editor, draft/empty: empty fields; hint = "where to find" + note; preview line "Appears here after you save the item." with no box.

Editor, error: existing field error (strong danger border, alert icon, danger text under the hint); one message per field; footer banner only for a code that marks no field. Disabled: footer states only.

View, filled (student page, lesson preview, preview box):
- Item `h3`, then column with gap `--space-inline`: title `<p>` (`--text-reading`, regular, `PlainText`), frame, link.
- Primary: the frame. Secondary: title. Tertiary: the link.
- Frame: `inline-size: 100%`, `aspect-ratio: 4 / 3`, `--radius`, iframe `border: 0` over the placeholder.
- Link: `--color-accent`, `--underline-offset`, hover `--color-accent-hover`, `--text-base`, `align-self: flex-start`; no icon.

View, loading: placeholder `--color-surface-sunken`, `--border-width` `--color-divider`, centred `tEmbed` at `--icon-size-placeholder`, muted.

View, unusable content: one muted `--text-base` line.

Outline row: existing row, `tEmbed`, "Embed"/«Вставка», text "Title (Wordwall)" in the normal colour, wraps, never clamped.

Picker: one more entry, existing look, last in "Material".

Tokens: all existing; none added or changed. Density: as video.

### Live-check items

- `/student/courses/<c>/lessons/<l>`, student, en and ru, 360: a real Wordwall game and a real LearningApps app load behind the Caddy CSP and are playable in 336x252; page scroll is not trapped; no side scroll. A stub cannot show it.
- Same route, student, from a fixed-line connection in Russia and from one in the EU (constitution §10): a Wordwall game and a LearningApps app each load in the frame and open by the link; record the result per provider and place. No earlier result exists (item-embed tasks 4.1).
- Same route, Chrome and Safari, desktop: both providers load (no redirect blocked, no challenge page), fullscreen works (issue Proofs).
- Same route, provider blocked: placeholder or provider error stays, the link is visible and opens the game in a new tab.
- Same route: links and popups inside a game work despite the sandbox.
- Same route, 320, long title: no horizontal scroll, link wraps (web-student-content R3).
- `/teacher/courses/<c>/lessons/<l>?item=<id>`, teacher, en and ru, 360: fields, hint with note, the long message wraps, preview frame, focused field not hidden by footer or tab bar.
- Same route, teacher: clear the activity title of a saved item; the preview box shows the frame with no title paragraph, the frame named by the provider and the link with no suffix.
- Same, ru, 1280: labels, hint, message and row read well (shots are en only).
- Same, desktop keyboard only: Tab into the game and out to the link; a screen reader hears the frame title, the recognised text and the link name.
- `/teacher/courses/<c>/lessons/<l>/preview`, teacher, en and ru, 1280 and 360: title, frame, link; no side scroll.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- "One accent, petrol `#155770`, used rarely, for actions and place, never for status: primary buttons, links, the focus ring" (design-code.md#Direction)
- "Status is never colour alone: success, neutral and danger always carry an icon and a word." (design-code.md#Direction)
- "A field is a label (600), the control, an optional hint (`--text-small`, muted) and an error, with `--space-adjacent` between them; fields in a form are `--space-block` apart." (design-code.md#Components/Fields)
- "Optional fields get "(optional)" in the label" (design-code.md#Components/Fields); both embed fields are required.
- "Error: an input gets a `--border-width-strong` `--color-danger-text` border ..., an alert icon at `--icon-size-small` and the message below it in danger text at `--text-small`; `aria-invalid="true"` and `aria-describedby`." (design-code.md#States)
- "Page loading is the text "Loading…" in the page body, with no spinner or skeleton until lists are real." (design-code.md#States)
- "Empty: text that says what is missing and, where there is one, a `src/ui/` action; no image assets" (design-code.md#States)
- "`:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring` at `--focus-offset`, on every interactive element; `outline: none` is never used." (design-code.md#States)
- "images in a 4:3 frame (a muted placeholder with a `--icon-size-placeholder` icon until loaded)" (design-code.md#Components/Lesson and homework (student))
- "Never below `--text-small`. ... student content is never small." and "Student reading text (lesson, homework, builder preview): `--text-reading`" (design-code.md#Type)
- "One radius, one border width, one focus ring. A box is a surface fill plus a divider" and "Shadow only on overlays" (design-code.md#Space and shape)
- "Parents lay children out with `gap`; components do not carry outer margins." (design-code.md#Space and shape)
- "Decorative icons carry `aria-hidden="true"` and `focusable="false"`." (design-code.md#Buttons, icons and tooltips/Icons)
- "Item type icons are muted." (design-code.md#Direction); "Item row: ... then the item text ... The text wraps and is never clamped." (design-code.md#Components/Builder)
- "The student preview is "How students see it", a `--color-surface-sunken` box in `--text-reading`." (design-code.md#Components/Builder)
- "Content blocks in a lesson carry the course's `lang`; the UI carries the UI language" (design-code.md#Accessibility)
- "At 360 every page fits without horizontal scroll" and "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping" (design-code.md#Layout and screens)
- "UI copy is neutral, sentence case, second person, no apologies"; ru: imperative messages, «» quotes, U+00A0 after a one-letter word, ё always (design-code.md#Copy and languages)
- "Error messages say what happened and how to fix it, not just the problem" (checklist.md#Content & Copy)
- "Async updates (toasts, validation) need `aria-live="polite"`"; "`<button>` for actions, `<a>`/`<Link>` for navigation" (checklist.md#Accessibility)
- "The accessible name contains visible label text" (2.5.3 Label in Name, accessibility-wcag22.md#Success criteria by level)
- "Interactive targets must be at least 24 × 24 CSS pixels (AA, C9). Exceptions: inline text links, ... and targets where a 24 CSS px circle centred on the bounding box does not overlap another target." (accessibility.md#Operable)
- "Never use a placeholder as the only label." (refactoring-ui-patterns.md#Form design)
- "Reuse an existing token first" (project-rules.md#Resolved conflicts, C3); "Nothing loads from third-party CDNs" (project-rules.md#Base rules); provider frames are content embeds allowed by the change's spec.

### Shot list

Desktop 1280x800, en, providers stubbed. No "before" shots (no existing look changes; the picker only gains an entry).

1. Full: builder with a saved Wordwall item: fields, recognised hint with note, outline row. Reason: the main teacher state.
2. Full: student lesson page with a Wordwall and a LearningApps item. Reason: the student view, both providers.
3. Full: lesson preview page with an embed item that has an item title too. Reason: second teacher view; the stacked titles.
4. Crop: preview box with the frame and link. Reason: it may fall below the fold in shot 1.
5. Crop: address field with `INVALID_FORMAT`. Reason: error state, longest copy.
6. Crop: title field with `REQUIRED`. Reason: the second field error.
7. Crop: empty draft editor. Reason: the state every new item starts in; both hint sentences.
8. Crop: frame placeholder (stub held). Reason: loading state.
9. Crop: preview box with the empty line. Reason: empty state.
10. Crop: link with focus ring. Reason: ring spans the text only.
11. Crop: outline rows "Title (Wordwall)" and "LearningApps". Reason: row forms.
12. Crop: picker "Material" group. Reason: the new entry.
13. Crop: preview box of a saved item with the activity title cleared. Reason: a separate state of the view (no title paragraph), reachable while editing.
