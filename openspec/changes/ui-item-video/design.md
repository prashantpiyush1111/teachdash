# Design

## Context

See proposal.md. On `main` the registry holds eleven entries (`ITEM_TYPES` in `frontend/src/items/registry.ts`); a type whose `initialPayload` returns `null` opens a local draft (web-content-items R15-R17); the `Editor` contract has `payload`, `onChange`, `errors`, `lang`, `onBusy`, `registerCheck`. `catalogueRowOf('video')` already has the names and `tVideo`. The backend (`item-video`, #228) stores `{url, title?}` raw and gives a student `{provider, videoId, startSeconds?, title?}`. `infra/Caddyfile` already allows `frame-src https://www.youtube-nocookie.com`; it has no COOP, COEP or Permissions-Policy.

## Goals / Non-Goals

- Goals: the `video` entry with its editor and view, one pure parser shared by `project` and the check, the MODIFIED requirements a twelfth entry makes wrong, and tests that never load YouTube.
- Non-goals: a player API or `postMessage`, failure detection, other hosts, list or create code (#578), the Link type (#474), new tokens, dependencies or CSP changes.

## Decisions to check

The engineer reads these first: **D4** the address message leaves on edit, unlike every other editor (while the Editor stays mounted, D21); **D5** the message names the Link item while #474 is unmerged (merge order); **D13** the frame at 360 px is below YouTube's stated 200x200 minimum; **D17** merge order with #474, #473, #476, #477 on web-content-items R2, R7, R12, R13; and readings 1 and 2 of proposal.md. Engineer's answers: no token, radius, shadow or dependency is added; nothing had to be left out (D18).

## Decisions

1. **The parser (D16), `items/video/youtube.ts`, pure.** A port of the backend's raw string scan (`UrlScan`, `HttpUrlValidator`, `YoutubeUrlParser`), never `new URL()`, which drops `:443` and `:80`, strips tabs, maps fullwidth hosts and decodes `%76`. It returns `{videoId, startSeconds?}` or nothing, and never throws:
   1. blank (`items/isBlank.ts`) or longer than 2000 UTF-16 units: nothing (the check says `REQUIRED` or `TOO_LONG` first);
   2. refuse any `\`, any Cc, Cf or Z* code point and any `Character.isWhitespace` one; the prefix `http://` or `https://` compared ASCII case-insensitively only (no U+017F or U+212A folding, so no plain `toLowerCase` over non-ASCII);
   3. the authority ends at the first `/`, `?` or `#`; ASCII-lowercase it; refuse `@` or `:`. Cut at the first `#`, split at the first `?`, decode nothing;
   4. `youtube.com`, `www.`, `m.youtube.com`: path exactly `/watch` (id = `v`) or `/shorts/`, `/embed/`, `/live/` (id = the whole rest); `youtube-nocookie.com` and `www.`: `/embed/` only; `youtu.be`: id = the path after `/`. Paths are case-sensitive;
   5. the query split on `&`, name = before the first `=`; for `/watch` exactly one raw `v`. The id is 11 of `[A-Za-z0-9_-]` and not `videoseries` or `live_stream`;
   6. start: the first `start`; if absent or invalid, the first `t`. Valid: 1 to 6 ASCII digits, or `(Nh)?(Nm)?(Ns)?` in order, lowercase, N of 1 to 6 digits, the whole string; a total of 1 to 359999, else ignored.
2. **The payload the Editor emits (D11, D12).** The Editor holds the two typed texts and emits `{url: url.trim(), ...(isBlank(title) ? {} : {title})}` on each change, never on mount. As numeric and free-text do, it re-derives the fields from the payload only when `!jsonEqual(emitted(fields of the payload), emitted(typed fields))`. So outer spaces stay in the field, and the draft equals the saved payload: the note reads "Saved" (web-item-video R1-S5), never a wrong "Unsaved changes".
3. **The check and the messages (D4).** `items/video/messages.ts` maps both the registered check and a 400. Address: blank `REQUIRED`; over 2000 `TOO_LONG` (the trimmed text); the parser gives nothing `INVALID_FORMAT`. Title: over 200 `TOO_LONG`. All found errors come in one object. Own messages for url `REQUIRED`, `TOO_LONG`, `INVALID_FORMAT` and title `REQUIRED`, `TOO_LONG`; another code shows `fieldErrors.<code>`; a bare `payload` or an unknown field marks nothing, so the page's banner shows.
4. **Dropping the address message.** The Editor records the `errors` object for which the address was edited and shows the address message only while `errors` is another object. `ui/EditorPane.tsx` acts on errors only when the `errors` object changes (its effect on `[errors]`), so removing the mark inside the Editor raises no banner and moves no focus. The removal holds while the Editor stays mounted and no new answer arrives (D21); the banner count of web-content-items R7-S14 was taken when the mark was there. `EditorPane` is not changed. R7 and R8 ask no editor to keep a message until the next Save (R10-S7 says so for gap fill only).
5. **The announcement (D3).** `ui/LiveStatus` with the recognised text, set by a 1 s debounce after an edit, only when id or start differs from the baseline: the pair last written, or the one at mount; a Discard or reload is not an edit. When the address stops being recognised, the status is emptied, the timer cancelled and the baseline forgotten, so the same address recognised again is announced after the pause (D22, D24). On a resync (Discard, Load saved version) the status is emptied, the timer cancelled and the baseline becomes the id and start of the reset payload, as on mount: nothing is announced then (D24).
6. **The view (D6-D10).** `items/video/View.tsx`: the video title `<p>` (`PlainText`), a frame component **keyed by the iframe `src`** holding the placeholder, the iframe and the `loaded` flag (so the flag resets with the frame, and no live iframe changes `src`, which would add a history entry), and the link. The View itself checks `videoId` against `^[A-Za-z0-9_-]{11}$` and uses `startSeconds` only when it is a positive integer. React: `allowFullScreen`, `referrerPolicy`. The View stands in content-language containers, so each UI string it draws (the link with its hidden suffix, the empty line, the fallback iframe `title`) carries `lang` = the UI language, also when the content language is empty.
7. **`project` and `outlineText`.** `project(payload)` = `{provider: 'youtube'}` plus `videoId` and `startSeconds` from the parser over `payload.url` as stored (no trim, as the backend) and `title` when it is a non-blank string; total over `null` and unknown shapes. `outlineText` = `firstLine(payload.title)` else `i18n.t('items.video.outline')`; `ItemRows` uses `useTranslation`, so a language switch redraws it.
8. **The entry.** `entry.tsx`: code, names and icon from the catalogue, `initialPayload: () => null`, `draftPayload: () => ({url: ''})`, no `answerBody`, `check` or `AnswerResult`; appended last in `ITEM_TYPES`. The picker orders by the catalogue, so it shows after Theory in "Material".
9. **`TextInput` (D14).** `inputMode` gains `'url'`; the other attributes use existing props.
10. **Tests.** Vitest for the parser (the tables of item-video R1-S8, R1-S9, R2-S4 to R2-S8), entry, `outlineText`, Editor, messages and View; jsdom loads no iframe. Playwright `e2e/itemVideo.spec.ts` with a helper that calls `page.context().route('https://www.youtube-nocookie.com/**', ...)` with a local stub page, set before any navigation in every test that shows a video, the zshots run included. No test loads YouTube.

## Risks / Trade-offs

- **The frame at 360 px** (about 336x189, preview 312x176, computed from the gutters) is under YouTube's 200x200 minimum: controls may be cramped (D13; live check).
- **The sandbox** has no `allow-popups-to-escape-sandbox`, so a tab opened from inside the player stays sandboxed and may misbehave (the attribute string is binding; live check).
- **Chrome logs one warning** for `allow="fullscreen"` with `allowfullscreen` (D15).
- **`load` fires on failure too**: a blocked player leaves its own error or blank page over where the placeholder was; only the link helps.
- **Two near-identical titles** (the item's and the video's) may stand above the frame.
- **Crossing 64rem** remounts the Editor (#695); the record of decision 4 is lost, so a removed address message may come back beside "Recognised" until the next edit, and the snapshot-built messages behave as in other editors. A 400 that answers after an edit made during the request does the same. Both are accepted (D21); neither is covered by a scenario.
- **The stub in WebKit**: that Playwright WebKit routes an iframe request as Chromium does is not checked; if it does not, the e2e task reports it and no test may reach YouTube.
- **The preview loads the real player** for a teacher on every visit of a video item (the issue asks for it).

## Migration Plan

No Flyway migration, no new dependency, endpoint, token, radius, shadow or CSP change. Rollback is a revert.

## Existing tests this change edits

Registering a twelfth type changes lists and counts; no assertion is dropped and no THEN is weakened. Lines are on `main` ab69f6d2; read them again before editing. A file not named here is named in the slice report and the PR before it is edited.

- `frontend/src/ui/ItemPicker.test.tsx` (`:149-180`, `:805`, `:905`): the entries, the count 11 to 12, the registry codes.
- `frontend/src/items/testOnlySetup.test.ts:21`, `items/registry.test.tsx:154` and its per-code tables, `frontend/src/pages/ItemEditor.test.tsx:405` (the picker run, read first).
- `items/free-text/registered.test.tsx`, `items/true-false/registered.test.tsx`, `items/sort/registered.test.tsx`, `items/reorder/registered.test.tsx:87`, `items/wordBox/registered.test.tsx:55` and `:132`: the lists and lengths.
- `frontend/e2e/items.spec.ts` (`:2559`, `:2574-2586`, `:2697-2715`, `:2803` onwards, `:2866`, `:3200`) and `e2e/itemWordBox.spec.ts` (`:2091`, `:2107`): entries, Tab runs, counts.
- **Picker viewport heights**: `e2e/items.spec.ts` (1210, 910, 1110), `e2e/russianFit.spec.ts` (`:477`, `:509`, 1010) and `e2e/itemWordBox.spec.ts` (910) were sized for eleven entries. The implementer measures the panel with twelve entries (`en` and `ru`, at the widths of each test, with the limit banner where the test shows it) and raises each height that no longer fits by the measured height of the new row, reporting the numbers; no height is taken from this document.
- Files this list did not have, now changed: `frontend/e2e/itemReorder.spec.ts` and `frontend/e2e/itemSort.spec.ts` (the "Material" group count 1 to 2); `frontend/src/items/gapFill/Editor.test.tsx`, `items/gapFill/View.test.tsx` and `frontend/src/ruPages.test.tsx` (entries picked by index, which the twelfth entry moved).

## UI design

### Screens touched

The lesson builder (`/teacher/courses/<c>/lessons/<l>`: picker, outline row, editor, preview box), the lesson preview page and the student lesson page.

### Layout (desktop and 360 px)

```
Editor                              View (student page, preview page, preview box)
Title (optional)      [________]    Video title
YouTube address       [________]    +---------------------------+
  hint or Recognised                |  16:9 iframe / placeholder |
  error                             +---------------------------+
Video title (optional)[________]    Watch on YouTube
footer; How students see it
```

Desktop: as other editors, two columns from 50rem. 360 px: one column; the frame is the column's width.

### States per screen

- Empty: a draft has empty fields, the static hint and, until the first Save, the shared line "Appears here after you save the item." with no box (web-content-items R15-S2, D20); the player shows there after the first Save. In a saved item an address that is not recognised shows the muted line in the preview box.
- Error: the field error under the address or the video title; the footer banner only for a code that marks no field.
- Loading: the placeholder until the iframe's `load`; no spinner, no text.
- Disabled: only the existing footer states; the fields have none.
- Success: the recognised line; "Saved" in the footer.

### Copy

Keys under `items.video`; `␣` is U+00A0 in `ru`. `frameTitle` and `outline` share their text.

| Key | en | ru |
|---|---|---|
| urlLabel | YouTube address | Адрес видео на YouTube |
| urlHint | The address of one video, for example https://youtu.be/dQw4w9WgXcQ | Адрес одного видео, например https://youtu.be/dQw4w9WgXcQ |
| recognised | Recognised: video {{id}} | Распознано: видео {{id}} |
| recognisedAt | Recognised: video {{id}}, starts at {{time}} | Распознано: видео {{id}}, начало с␣{{time}} |
| titleLabel | Video title (optional) | Название видео (необязательно) |
| errors.url.REQUIRED | Enter the address of the video. | Введите адрес видео. |
| errors.url.TOO_LONG | The address is longer than {{max}} characters. Use a shorter one. | Адрес длиннее {{max}}␣символов. Укажите более короткий. |
| errors.url.INVALID_FORMAT | Enter the address of one YouTube video, starting with https://. For another site, add a Link item. | Введите адрес одного видео на␣YouTube, который начинается с␣https://. Для другого сайта добавьте элемент «Ссылка». |
| errors.title.REQUIRED | Enter a title or clear the field. | Введите название или очистите поле. |
| errors.title.TOO_LONG | The video title is longer than {{max}} characters. Shorten it. | Название видео длиннее {{max}}␣символов. Сократите его. |
| frameTitle / outline | YouTube video | Видео на␣YouTube |
| watch | Watch on YouTube | Смотреть на␣YouTube |
| previewEmpty | The video appears here once the address is recognised. | Видео появится здесь, когда адрес будет распознан. |

`{{max}}` goes through `Intl.NumberFormat`. The hidden link suffix is the existing `content.opensInNewTab`. Other codes use `fieldErrors.<code>`; no other key is added. The keys are `urlLabel`, `urlHint`, `recognised`, `recognisedAt`, `titleLabel`, `errors.url.*`, `errors.title.*`, `frameTitle`, `outline`, `watch`, `previewEmpty`.

### A11y

- Focus order: Title, address, video title, "Save", "Discard", then the preview's player and link; in the View the frame, then the link.
- Keyboard: native controls only, no key handler; Enter submits the editor form.
- The hint or recognised line, then the error, are the address's `aria-describedby`; `aria-invalid` on a refused field; no `role="alert"` on a field message; one hidden `role="status"` for the recognised line.
- The iframe has a `title` (D6) with the matching `lang`; the placeholder and its icon are `aria-hidden`.
- The link (with its hidden suffix) and the empty line carry `lang` = the UI language.

### Components and tokens

Reused: `ui/TextInput` (plus `inputMode` `'url'`), `ui/LiveStatus`, `items/PlainText`, `firstLine`, `isBlank`, the field error look. New: `items/video/` (parser, limits, messages, Editor, View, entry, CSS module). Tokens: all existing, none added; no radius or shadow added.

### Visual plan

Editor, filled (desktop and 360):
- Primary: the address field. Secondary: video title field, preview box. Tertiary: recognised line (`--text-small`, `--color-text-muted`, hint look).
- Order: Title (optional), YouTube address, Video title (optional), footer, "How students see it". Fields `--space-block` apart (`TextInput` default). Two columns from 50rem as today.
- No icon, badge or success colour on the recognised line.

Editor, error: existing field error (strong danger border, alert icon, message under the hint); one message; no banner unless a code marks no field.

Preview box of a saved item with no valid video: one muted `--text-base` line (as theory's `.empty`), UI `lang`.

Student view (lesson page, preview page, preview box):
- Item `h3` (page), video title `<p>` `--text-reading` regular with `PlainText`, frame, link. Gap `--space-inline` (flex column).
- Frame: `inline-size: 100%`, `aspect-ratio: 16 / 9`, `--radius`; iframe `border: 0`, absolute over the placeholder.
- Placeholder: `--color-surface-sunken`, `--border-width` `--color-divider`, centred `tVideo` `--icon-size-placeholder` `--color-text-muted`.
- Link: `--color-accent`, `--underline-offset`, hover `--color-accent-hover`, `--text-base`; hidden suffix; `align-self: flex-start`, so it is as wide as its text and its focus ring does not span the column.
- Missing `videoId`: the muted empty line.

Outline row: existing row; text is the video title or "YouTube video" in the normal row colour (not the muted draft style).

Tokens: all existing; none added. Density: as other editors; one column of reading width.

### Live-check items

- `/student/courses/<c>/lessons/<l>`, student, en and ru, 360: real player usable at about 336x189, fullscreen works, no side scroll (stub cannot show it).
- Same page, Chrome and Safari behind the Caddy CSP: real playback, start time honoured, no error 153 (issue Proofs).
- Same page, player blocked (request blocking): placeholder stays, link visible and opens the video at the start time.
- `/teacher/courses/<c>/lessons/<l>?item=<id>`, teacher, 360 en and ru: fields, recognised line wraps, preview frame, focus in the frame not hidden by the footer or tab bar.
- Same, desktop, keyboard only: Tab into the player and out to the link; screen reader hears the frame title and the recognised line.
- Same, phone: change the address twice, then Back returns to the outline in one step.
- Links inside the player open a working page despite the sandbox.
- `/teacher/courses/<c>/lessons/<l>?item=<id>`, teacher, ru, 1280, a saved video item, filled and with the address message: labels, hint, recognised line, message and preview wrap and read well (all shots are `en`).
- `/teacher/courses/<c>/lessons/<l>/preview`, teacher, en and ru, 1280 and 360, a lesson with a video item: video title, frame and link, no side scroll.
- `/student/courses/<c>/lessons/<l>`, student, en and ru, 320, a video with a title and a start: the page fits without horizontal scroll and the link wraps (web-student-content R3).

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- "One accent ... used rarely, for actions and place, never for status: primary buttons, links, the focus ring" (design-code.md#Direction)
- "A field is a label (600), the control, an optional hint (`--text-small`, muted) and an error, with `--space-adjacent` between them; fields in a form are `--space-block` apart." (design-code.md#Components/Fields)
- "Optional fields get \"(optional)\" in the label" (design-code.md#Components/Fields)
- "an input gets a `--border-width-strong` `--color-danger-text` border ..., an alert icon at `--icon-size-small` and the message below it in danger text at `--text-small`; `aria-invalid=\"true\"` and `aria-describedby`." (design-code.md#States)
- "Page loading is the text \"Loading…\" in the page body, with no spinner or skeleton until lists are real." (design-code.md#States)
- "Empty: text that says what is missing and, where there is one, a `src/ui/` action; no image assets" (design-code.md#States)
- "`:focus-visible` shows a `--border-width-strong` outline ... on every interactive element; `outline: none` is never used." (design-code.md#States)
- "images in a 4:3 frame (a muted placeholder with a `--icon-size-placeholder` icon until loaded)" (design-code.md#Components/Lesson and homework (student)); video is 16:9 by the issue.
- "Never below `--text-small`. ... student content is never small." and "Student reading text ...: `--text-reading`" (design-code.md#Type)
- "One radius, one border width, one focus ring. A box is a surface fill plus a divider" and "Shadow only on overlays" (design-code.md#Space and shape)
- "Parents lay children out with `gap`; components do not carry outer margins." (design-code.md#Space and shape)
- "Decorative icons carry `aria-hidden=\"true\"` and `focusable=\"false\"`." (design-code.md#Buttons, icons and tooltips/Icons)
- "The student preview is \"How students see it\", a `--color-surface-sunken` box in `--text-reading`." (design-code.md#Components/Builder)
- "Content blocks in a lesson carry the course's `lang`; the UI carries the UI language" (design-code.md#Accessibility)
- "At 360 every page fits without horizontal scroll" and "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping" (design-code.md#Layout and screens)
- "UI copy is neutral, sentence case, second person, no apologies"; ru: imperative messages, «» quotes, U+00A0 after a one-letter word and between a number and its unit, ё always (design-code.md#Copy and languages)
- "Error messages say what happened and how to fix it, not just the problem" (checklist.md#Content & Copy)
- "Async updates (toasts, validation) need `aria-live=\"polite\"`" (checklist.md#Accessibility)
- "`<button>` for actions, `<a>`/`<Link>` for navigation" (checklist.md#Accessibility)
- "Text containers handle long content: ... `overflow-wrap: anywhere`" (checklist.md#Content Handling)
- "Never use a placeholder as the only label." (refactoring-ui-patterns.md#Placeholder and label)
- "Tokens only. Reuse an existing token first" (project-rules.md#Resolved conflicts, C3); "Nothing loads from third-party CDNs" (project-rules.md#Base rules); YouTube embeds are the exception of constitution §10.

### Shot list

Desktop 1280x800, en, player stubbed. No "before" shots (nothing changes look).
1. Full: lesson page builder, saved video item with title and start time (fields, recognised line, preview, outline row). Reason: the main teacher state.
2. Full: student lesson page, one video with a title and one without. Reason: the student view, with and without the title.
3. Full: lesson preview page with a video item. Reason: the main modified teacher view besides the builder.
4. Crop: address field with the `INVALID_FORMAT` message. Reason: the error state and its longest copy.
5. Crop: preview box with the empty line (saved item, address edited to invalid). Reason: the empty state of the view.
6. Crop: frame placeholder (stub request held). Reason: the loading state.
7. Crop: recognised line with an `h:mm:ss` start, plus outline rows with a title and with "YouTube video". Reason: the long time format and both row texts.
8. Crop: empty draft editor, with the static hint and the draft's preview line. Reason: the state every new item starts in.
9. Crop: the "Watch on YouTube" link with its focus ring. Reason: the ring spans the text only.
10. Crop: picker with the "Video" entry. Reason: the new entry and its icon in the picker.

The list was extended after review round 1 with shots 11 to 13:
11. Crop: lesson preview item with an item title and a video title. Reason: the two near-identical titles stacked (Risks).
12. Crop: video title field with its `TOO_LONG` message. Reason: the second field error.
13. Crop: footer banner above "Save" (a mocked 400 that marks no field). Reason: the error that belongs to no field.
