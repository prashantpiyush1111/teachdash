# Design

## Context

See proposal.md for the decisions (E1-E5 the engineer's, D1-D34 decided by the main agent on the engineer's delegation). On `main` `frontend/src` has no upload code: `apiRequest` in `client.ts` takes a JSON `body` and uses `fetch`; `readCookie`, `isProblemResponse`, `parseProblem` and `toApiError` are module-private; `parseProblem` keeps only `code` and `errors`, so `limitBytes` is lost; a 401 calls the handler of `setUnauthorizedHandler` unless the request has `sessionCheck: false` or the session epoch moved. The backend contract (media-files R1-R4) and Caddy's `@upload` 32MB rule for both media POSTs are on `main`. CSP has no `connect-src` (same-origin XHR is covered by `default-src 'self'`). `EditorProps.onBusy` and the footer note "Wait for the upload to finish" exist for the host (#477).

## Goals / Non-Goals

- Goals: one control for the four hosts (#477-#480) with the API of D21; one error mapping for `fetch` and XHR; `prepareImage` and `uploadMedia` callable on their own.
- Non-goals: see proposal.md "Out of scope". No backend, Caddy, CSP, token, radius, shadow or dependency change.

## Decisions

- **Files.** `frontend/src/api/client.ts` exports `readCookie` and a `parseProblemResponse(status, contentType, text)` (the one parser: `isProblem`, `code`, `fieldErrors`, `limitBytes`) that `toApiError` calls; `frontend/src/api/media.ts` holds `uploadMedia(endpoint, file, {onProgress, signal})` and `getMediaLimits()`; image preparation lives in `frontend/src/media/prepareImage.ts` (pure helpers apart from the canvas part); the control is `frontend/src/ui/MediaUpload.tsx` plus `ProgressBar.tsx` (native `<progress>`). The final names inside these files are the implementer's; the exported names `uploadMedia`, `prepareImage(file): Promise<Blob>`, and the options `kind`, `endpoint`, `pageWidePaste` are fixed because #477-#480 call them.
- **XHR for upload (E1).** `fetch` reports no upload progress. `uploadMedia` rejects with an abort error (not an `ApiError`) on abort, with the shared `ApiError` otherwise; status 0 or `onerror` gives an `ApiError` with no status that is not a problem response, which the control shows as a network failure. A 401 calls the unauthorized handler and a 403 `FORBIDDEN` awaits the forbidden handler, both as `apiRequest` does (same exemptions and epoch rule; D27); the promise rejects after the forbidden handler resolved.
- **`limitBytes` (D1).** Read only when it is a non-negative whole number; anything else is left out. Alternative: a number guard of any finite number; rejected, a byte count is a whole number.
- **Size check order.** For audio the picked file against `audio.maxBytes`; for an image the prepared Blob against `image.maxBytes`; a GIF as picked. The check runs only when limits are known (E3). The server's answers stay authoritative (R3-S5, R3-S6).
- **Image type from bytes (D7).** The first 12 bytes tell JPEG (`FF D8 FF`), PNG (`89 50 4E 47`), GIF (`GIF8`) and WebP (`RIFF....WEBP`). Alternative: trust `file.type`; rejected, it is empty for some pasted files (researcher-2). Undo: decode by `file.type`.
- **Resize (D8, E2).** `createImageBitmap(file)` (its default `imageOrientation` applies EXIF), scale = `min(1, 2048 / max(w, h))`, a canvas of the rounded size (at least 1 px), `toBlob(type, 0.85)` for JPEG (the quality argument is ignored for PNG); WebP is requested as `image/webp` and the Blob's own `type` is used when the browser fell back; a `null` Blob, a decode rejection or an unsupported type refuses with one error that the control shows as the unsupported-type message. The bitmap is closed after use. Memory risk: a 48 MP phone photo decodes to about 190 MB RGBA on iOS; a failure is refused as above (live-check item).
- **No `blob:` URL.** `createImageBitmap` and the canvas need none, so the teacher path works under today's CSP (E2); proven by R4-S8.
- **Paste and drop.** Listeners on the control's root for `dragenter`/`dragover`/`dragleave`/`drop` and `paste`; a page-wide paste is one listener on `document` added only with `pageWidePaste`. Drag-over uses a depth counter (or `relatedTarget` check) so the highlight does not flicker over children (researcher risk). The drag highlight appears only when `dataTransfer.types` holds `Files`. When two controls sit on one page, a paste handled by a control is marked handled so another does not take it again (R1-S8).
- **Student formats (D26).** With `endpoint: "student"` the control uses the `media-files` student lists: image JPEG, PNG, WebP; audio WebM, MP4, in `accept`, the format text and the 415 message; a GIF is refused before `prepareImage` is called, with the unsupported-type message. Alternative: the teacher lists for both; rejected, the server would refuse a GIF and an MP3 from a student with a 415 after a full upload. Undo: the teacher lists.
- **Focus (D12).** After an end state the control checks `document.activeElement`: inside the control or `<body>` means focus goes to "Choose file" (a named target, never `<body>`); anything else is left alone. Undo: always focus the button.
- **Busy (D13, D21, D31).** `onBusyChange(true)` from the pick (also while preparing) to the end; "Choose file" is natively `disabled`, and when focus was on it or inside the control, focus moves to "Cancel" at the start so it is not lost (`design-code.md#Accessibility`); at the end D12 applies. A drop or paste while busy is default-prevented and ignored (D30). Why: `design-code.md#Space and shape` allows no `aria-disabled` here (its only exception is the pending retry); no `.agents/design/` edit is needed. Undo: `aria-disabled` plus a design-code exception.
- **Cancel, unmount and late ends (D29).** Each pick has its own `AbortController` and a token; the end of a request, of a preparation or of a limits refresh counts only while its token is the current one. Cancel during preparing marks the token canceled, so the end of `createImageBitmap` sends nothing. Unmounting aborts the request and drops every callback (`onUploaded`, `onBusyChange`). A failed limits refresh keeps the last values (R3-S12).
- **Drop and paste edges (D30).** The zone default-prevents every `dragover` and `drop` (a dropped link or text would otherwise navigate away and lose the unsaved item); a drop with no file is ignored. A paste with no image file is ignored and not prevented. A dropped non-image file in the image zone goes to `prepareImage`, which refuses it; a GIF on the student endpoint is refused before it (D26).
- **Tests.** Vitest (jsdom): `client` parser and `limitBytes` (web-client R5-S7, R5-S8), `uploadMedia` with a hand-written fake `XMLHttpRequest` installed by `vi.stubGlobal` (web-media R2-S1 to R2-S6), the pure logic of `prepareImage` with stubs (R4-S6, R4-S9, the stubbed part of R4-S7), the formats text and the label (R1-S9, R1-S10). Playwright on the fixture page (`frontend/e2e/fixtures/mountMediaUpload.ts` and `mediaUpload.tsx`, built like `mountDataTable.ts`, with the real css and tokens, en and ru i18n and a fake XHR and fake limits route injected by `page.addInitScript`/`page.route` so a test can hold 42%, fail or answer 413, 409, 415): every `web-media` scenario that says "a browser test", R4-S1 to R4-S5, R4-S7 (cut-off JPEG), R4-S8 and R4-S10 on a real canvas in the three projects. Drop uses `locator.drop`, pick uses `setInputFiles`, paste is a synthetic `ClipboardEvent` (D6); the three-project run is the `test-runner`'s. Every test title starts with `[web-media/R<n>-S<m>]` or `[web-client/R5-S<m>]`. No existing test changes except where `client.test.ts` gains cases.
- **Dependencies.** None (C16). Alternatives rejected: a drop-zone library, `browser-image-compression` or `blueimp-load-image` (all do what a canvas and `createImageBitmap` do here).
- **Copy through `i18n`.** Keys under `media.upload.*`, no hard-coded language (constitution section 9); sizes through `Intl.NumberFormat` with `style: unit` in binary MB/GB (bytes divided by 1048576, as the backend limits are), at most one decimal, GB from 1 GB, with the no-break space put in by `formatBytes` itself (D37).
- **Flyway migrations:** none.

## Risks / Trade-offs

- A WebKit-only difference in EXIF rotation or in the synthetic `ClipboardEvent` constructor → R4-S5 runs on the Chromium projects only, and paste may run on Chromium only (D6); both are live-check items for Safari.
- The `paste` target after a click on the zone depends on the browser (D14) → live check in Chrome and Safari.
- `aria-invalid` is not used; the error is a separate alert with no `aria-describedby` (D11), so a reader may not link it to the button → live check with VoiceOver and NVDA.
- Progress shows 100% a moment while the server stores the file; no separate state (accepted).
- A fake XHR and a fake limits route prove the control, not the real backend; the server contract is proven by `media-files`, and the real upload is the engineer's hand check (D4).
- In Safari a WebP is re-encoded as PNG (the browser cannot encode WebP), and a 2048 px PNG of a photographic WebP can pass 10 MB; the teacher then sees "The file is larger than 10 MB" and cannot fix it by choosing another format (D34). Accepted; a follow-up issue (a JPEG fallback for photos).
- A bare 413 over 32MB may reach XHR as status 0 (not confirmed) → both end in a retryable message (D2, D3).

## Decision notes for the fix round (D26-D34)

The reasons and undo notes of D26 (student lists), D28 (generic failure keeps the file), D31 (`disabled`) and D34 (Safari) are in "Decisions" and "Risks" above; D27 (403) copies `apiRequest` so a deactivated teacher is sent to the who-am-I check (undo: 401 only); D29 adds scenarios only (undo: remove them and the token rule); D30 stops a mis-dropped link from navigating away (undo: prevent only when a file is held, at the risk of losing the unsaved item); D32 and D33 are design text only. Follow-ups for the orchestrator to file: the `design-code.md` Components entry for the upload control; a Safari WebP-to-PNG size fallback (D34).

## Migration Plan

None; the control is unused until #477.

## UI design

### Screens touched

No screen of its own: the component fixture page (a `--content-width` column in a `main` stand-in, as `frontend/e2e/fixtures/dataTable.tsx`). The first real host is #477 (the image editor); #478 (audio), #479 and #480 follow.

### Layout (desktop and 360 px)

One column capped at `--content-width`, the same at every width, no media query. Order: label (weight 600), the zone, below the zone the file row, the progress row, the notices and errors, last the library line. The zone never changes size, so a state only grows the control downward.

```
 Image file
 +- - - - - - - - - - - - - - - - - - - - - - - - - - - +
 :  [ Choose file ]  or drop an image here, or paste     :
 :                   it (Ctrl+V or Cmd+V)                  :
 :  JPEG, PNG, WebP or GIF, up to 10 MB.                  :
 +- - - - - - - - - - - - - - - - - - - - - - - - - - - +
 photo.png
 1.2 MB after resizing
 [==========-----------]  42%  (Cancel)
 (the notice "Only one file at a time; the first was used.")
 (the error: ! The file is larger than 10 MB)
 Library: 120 MB of 1 GB
```

At 360 px the control is full width, the hint wraps under the button, "Cancel" drops under the bar if the row is too narrow, text wraps and is never truncated.

### States per screen (empty, error, loading, disabled, success)

- **Idle, image, teacher:** label, zone with "Choose file" and the hint, the formats and limit line, the library line below.
- **Idle, audio:** hint "or drop an audio file here", no paste text, zone without `tabindex`.
- **Student endpoint:** as idle with no library line, formats only, from the student lists (D26): image "JPEG, PNG or WebP.", audio "WebM or MP4.".
- **Limits loading or failed:** formats only, no size, no library line, no banner (D17).
- **Drag-over:** the border goes from 1 px dashed to 2 px solid `--color-accent`, fill `--color-accent-subtle`, the padding is reduced by one border width so nothing moves; only for a drag that holds files.
- **Preparing and uploading (disabled):** the zone is unchanged, "Choose file" is dimmed (`--opacity-disabled`, native `disabled`; focus moved to "Cancel" when it was on it, D31); the file name (wraps), its size ("1.2 MB after resizing" for an image), a row with the bar, the percent and "Cancel" (quiet); preparing shows the bar at 0% and "Preparing photo.png…".
- **Success:** the bar row and the file row are gone (D39); a success `StatusMessage` "Uploaded: photo.png, 1.2 MB.", the library line refreshed, "Choose file" enabled.
- **One-file notice:** a neutral `StatusMessage` under the file row in its own always-rendered status region, until the next pick.
- **Canceled:** the bar and file rows are gone; a neutral `StatusMessage` "Upload canceled." (icon and word, `role="status"`, D33).
- **Errors 415, 413, 409:** the file row is gone; a danger `StatusMessage` (alert icon and text) under the zone; no border on the zone.
- **Network error and other failure (D28):** the file name stays; `ErrorWithRetry` (`retryVariant="secondary"`, "Try again") under it; "Try again" sends the same prepared Blob.

### Copy (i18n keys and text)

`en` (the `ru` draft is below it; both are drafts for the engineer). Keys under `media.upload.`:

| Key | en | ru |
| --- | --- | --- |
| `labelImage` / `labelAudio` | Image file / Audio file | Файл изображения / Аудиофайл |
| `choose` | Choose file | Выбрать файл |
| `hintImage` | or drop an image here, or paste it (Ctrl+V or Cmd+V) | или перетащите изображение сюда, или вставьте его (Ctrl+V или Cmd+V) |
| `hintAudio` | or drop an audio file here | или перетащите аудиофайл сюда |
| `formatsImage` / `formatsAudio` | JPEG, PNG, WebP or GIF / MP3 or M4A | JPEG, PNG, WebP или GIF / MP3 или M4A |
| `formatsWithLimit` ("{{formats}}." alone is built in code, D38) | {{formats}}, up to {{size}}. | {{formats}}, до {{size}}. |
| `progressName` | Upload progress: {{name}} | Ход загрузки: {{name}} |
| `preparing` / `uploading` | Preparing {{name}}… / Uploading {{name}}… | Подготовка {{name}}… / Загружается {{name}}… |
| `resizedSize` | {{size}} after resizing | {{size}} после уменьшения |
| `cancel` | Cancel | Отмена |
| `uploaded` | Uploaded: {{name}}, {{size}}. | Загружено: {{name}}, {{size}}. |
| `canceled` | Upload canceled. | Загрузка отменена. |
| `oneFile` | Only one file at a time; the first was used. | Только один файл за раз; использован первый. |
| `library` | Library: {{used}} of {{quota}} | Библиотека: {{used}} из {{quota}} |
| `errorUnsupportedImage` / `errorUnsupportedAudio` | Use JPEG, PNG, WebP or GIF / Use MP3 or M4A | Выберите JPEG, PNG, WebP или GIF / Выберите MP3 или M4A |
| `errorTooLarge` / `errorTooLargeUnknown` | The file is larger than {{limit}} / The file is too large | Файл больше {{limit}} / Файл слишком большой |
| `errorQuota` / `errorQuotaUnknown` | Your library is full: {{used}} of {{quota}}. New files cannot be added. / Your library is full. | Библиотека заполнена: {{used}} из {{quota}}. Новые файлы добавить нельзя. / Библиотека заполнена. |
| `errorQuotaStudent` | There is no space left for answer files | Для файлов ответов не осталось места |
| `errorNetwork` | The connection was lost. The file was not uploaded. | Соединение потеряно. Файл не загружен. |
| `errorGeneric` | The file could not be uploaded. Try again. | Не удалось загрузить файл. Попробуйте ещё раз. |

"Try again" reuses `ui.tryAgain`. `errors.*` messages are not used for these codes. The `ru` sizes use a no-break space (`Intl.NumberFormat`).

### A11y (focus order, keyboard, aria-*)

- Tab order: "Choose file" (the only tab stop while idle); during an upload "Cancel" is the only tab stop ("Choose file" is `disabled`); then "Choose file" and "Try again" after a network or other failure. Enter and Space open the picker. The image zone has `tabindex="-1"` (D14), the audio zone none.
- The control is a `role="group"` named by its visible label (D9). The bar is a native `<progress>` (implicit `role="progressbar"`) named "Upload progress: <name>"; the percent text is `aria-hidden`.
- Announcements: one always-rendered polite `role="status"` region per message type (start, result, cancel, one-file notice); an error is a `role="alert"`; no `aria-describedby` between the error and the button.
- Focus at the start moves from "Choose file" or from inside the control to "Cancel" (D31); focus on another control or on `<body>` stays. After success, cancel and error it follows D12; a page-wide paste with focus on `<body>` leaves focus there during the upload and moves it to "Choose file" at the end.
- Reduced motion: a state change stays visible without animation; no indeterminate bar is used.

### Components and tokens (reused or new)

- Reused: `Button` (secondary for "Choose file", natively `disabled` while busy, quiet for "Cancel"), `StatusMessage` (success, neutral, danger), `ErrorWithRetry` (`retryVariant="secondary"`), `ui.tryAgain`; tokens `--content-width`, `--space-group`, `--space-inline`, `--radius`, `--border-width-strong`, `--color-control-border`, `--color-accent`, `--color-accent-subtle`, `--color-divider` (the track), `--color-text-muted`, `--text-small`, `--opacity-disabled`, `--progress-height` (reused for the upload bar: the same visual role, a thin progress bar, D31), `--control-height`, `--focus-offset`, `--color-focus-ring`.
- New components: `src/ui/MediaUpload.tsx` and css, `src/ui/ProgressBar.tsx` and css (native `<progress>` styled with `::-webkit-progress-*` and `::-moz-progress-bar`), a `formatBytes` helper through `Intl.NumberFormat`.
- New tokens: none. No existing token, radius or shadow is changed or deleted (C5), no new dependency (C16), no icons on "Choose file" and "Cancel".

### Visual plan per screen and state

Primary is "Choose file"; secondary the file name and the bar; tertiary the formats, limit and library lines. The zone is one dashed box (1 px `--color-control-border`, `--radius`, surface fill, padding `--space-group`, gap `--space-inline`) with no card around it and no shadow. The row [Choose file] + hint wraps under the button at 360. The formats line is muted at `--text-small`; the library line is muted at `--text-small` with tabular numbers. The bar fills its row (`flex: 1`, `min-width: 0`, height `--progress-height`, track `--color-divider`, fill `--color-accent`, `--radius`); the percent is `--text-small` with tabular numbers; gaps `--space-group`. The file name uses `overflow-wrap: anywhere`. Drag-over: accent edge and `--color-accent-subtle` fill, text colours unchanged (muted text on that fill is 5.7:1). Status is icon plus words through `StatusMessage`, never accent colour. Targets are `--control-height`.

### Live-check items

For the PR "Live check" block (agents cannot do them, D4; unattended run, not carried out):
- LC1. A real screenshot pasted with Ctrl+V (Chrome) and Cmd+V (Safari) with focus on "Choose file", with focus after a click in the zone (D14), and page-wide with `pageWidePaste` in #477 (needs the host).
- LC2. A real file dragged from the desktop onto the zone and over the button inside it (flicker), and a text drag over it (no highlight), in Chrome and Safari.
- LC3. Safari: a rotated phone JPEG (EXIF orientation) comes out upright after `prepareImage` (R4-S5); a large phone photo does not run out of memory; `.m4a` typed `audio/x-m4a` in the picker.
- LC4. Route: the fixture page, or the `/teacher` host once #477 has the control; account: none for the fixture, a teacher account for the host; viewport 360 px, `ru` (and `en`); states: idle, preparing, uploading, a long 413 and quota error, the network error with "Try again", an 80-character file name; check: no horizontal scroll, the hint wraps under the button, "Cancel" drops under the bar, text is never truncated. Reason: the shot list is desktop-only and R1-S11 asserts the layout, not how it looks.
- LC5. `ru` at 1280: idle, uploading, 413 and quota errors, "до 10 МБ" with a no-break space.
- LC6. Keyboard pass: Tab reaches "Choose file"; during an upload focus is on "Cancel", the only stop, and "Choose file" is disabled; Enter and Space open the picker; focus lands on "Choose file" after success, cancel and error and is not stolen when the person moved to another control (D12).
- LC7. Screen reader (VoiceOver, NVDA): announcements at start and end only, the error read once, the bar name read.
- LC8. Reduced motion and 200% zoom: the states stay visible, no horizontal scroll.
- LC9. Student endpoint (`/student`, a real student account): a bare 413 over 32MB and the two 409 answers.
- LC10. A real upload against the stack in both browsers: the limits request failing (route returning 500) and slow; a dropped network mid-upload and a Caddy-closed body (status 0) with the retry keeping the prepared file.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- `project-rules.md` base rules: "All colours, fonts, sizes, spacing, radii and shadows are tokens ... CSS has no raw colours and no raw px or rem lengths ... `.ts` and `.tsx` files have no inline styles; pages in `frontend/src/pages/` import no CSS and set no `className`." "Buttons never touch fields, cards or each other."
- `project-rules.md#Resolved conflicts`: C3 "Reuse an existing token first; add a new token only when none fits, as a role-named token"; C5 "Changing, renaming or deleting [`--radius`, `--shadow-overlay`] or any other existing token, is an engineer decision"; C6 reduced motion keeps state feedback; C7 "Native elements first ... Never add key handlers to a `<button>`"; C9/C18 touch floor 24 CSS px, controls `--control-height`; C10 "a message says what happened and how to fix it"; C14 empty states are text plus a `src/ui/` action.
- `design-code.md#Direction`: "One accent ... for actions and place, never for status ... Status is never colour alone: success, neutral and danger always carry an icon and a word."
- `design-code.md#Colour`: "`--color-control-border` ... a control edge meets 3:1 wherever it sits. `--color-divider` is below 3:1: it marks dividers ... and the progress track."
- `design-code.md#Space and shape`: "A box is a surface fill plus a divider; a card is not wrapped around everything"; "Shadow only on overlays"; "Parents lay children out with `gap`; components do not carry outer margins."; "Disabled = `--opacity-disabled`, `cursor: not-allowed` and the native `disabled` attribute (the focus-keeping pending retry in States is the one exception)."
- `design-code.md#States`: "Focus: `:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring` at `--focus-offset`"; "Loading ... its width does not change"; "Error: ... an alert icon at `--icon-size-small` and the message below it in danger text at `--text-small`"; "Empty: text that says what is missing and ... a `src/ui/` action".
- `design-code.md#Buttons...#Button roles`: "Primary ... one primary per group. Secondary: surface fill, control border. Quiet: transparent ... Height `--control-height`"; "Do not append arrows to button text"; icon-only buttons only for repeated row actions and universal symbols.
- `design-code.md#Components/Banner` and `#Accessibility`: "Error banners are `role="alert"`; success and neutral banners are `role="status"`."
- `design-code.md#Accessibility` (Focus after actions): "After a form request ends ... focus returns to the control that had it ..., else to the submit button ...; nothing is restored to a control that has left the page, and nothing is restored when the person moved focus to another control during the request. When the pressed control disappears, focus moves to a named target, never to `<body>`."
- `design-code.md#Copy and languages`: "UI copy is neutral, sentence case, second person, no apologies"; ru: formal «вы», buttons are infinitives, messages imperatives, busy label a noun with `…`; "a non-breaking space (U+00A0) between a number and its unit"; "text wraps and is never truncated"; «Отмена» is named by a noun; no «пожалуйста»; always ё.
- `design-code.md#Layout and screens`: "At 360 every page fits without horizontal scroll"; forms use `--content-width`; "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping".
- `refactoring-ui-patterns.md` Interaction states: "Loading: keep the submit button enabled until the request starts, then disable it and show progress; keep the layout size; announce the result through a `role="status"` message". Icon usage: "Don't use icons ... on buttons with clear text".
- `checklist.md`: Forms "Never block paste (`onPaste` + `preventDefault`)"; Locale "Numbers/currency: use `Intl.NumberFormat`"; Typography "`…` not `...`", "`font-variant-numeric: tabular-nums`"; Animation "Never `transition: all`"; Content "Flex children need `min-width: 0`"; Accessibility "Async updates ... need `aria-live="polite"`", "Semantic HTML before ARIA".
- `accessibility.md`: Dragging movements (2.5.7) "Any action that requires dragging must have a single-pointer alternative"; Live regions (4.1.3) "`src/ui/StatusMessage` renders error banners with `role="alert"` and success or neutral banners with `role="status"`"; Target size 24x24.
- `accessibility-patterns.md#Live regions and notifications`: status regions must exist before their text changes; `LiveStatus` is "one always-rendered, visually hidden status region".
- `visual-criteria.md` 4 and 6: "Is accent colour kept for actions and place, never for status ... ?"; "Do empty, loading and error states keep the layout steady, with no jumps?"
- `critique-rubric.md` Nielsen 1, 3, 9 and personas Sam (keyboard, announcements) and Casey (phone, slow connection): visibility of status, a way out (Cancel), errors in plain language with a fix.

Departures from the sources, stated: none in `design-code.md` (D31 keeps "Choose file" natively `disabled`); D12 (focus) is the design code's rule applied, deviating from the issue; the error has no `aria-describedby` (the issue's `role="alert"` and `design-code.md` win over `accessibility.md` Error handling).

### Shot list

Desktop 1280x800, en, teacher, on the fixture page, into `frontend/screenshots/ui-media-upload/`; no "before" (a new component). Full fixture screens (3):
1. `idle.png`: the image and the audio controls stacked, library line on the image control: layout and hierarchy.
2. `uploading.png`: the image at 42% with the resulting size and the one-file notice: the main working state.
3. `errors.png`: the image with the quota error and the audio with the 415 error stacked: tone and wrapping.

Crops of the control in a state (10), one reason each:
4. `drag-over.png`: the highlight and the stable padding.
5. `success.png`: the success line with the refreshed library line.
6. `network-error.png`: the network error with "Try again" (`ErrorWithRetry`, secondary).
7. `too-large.png`: the 413 error with the formatted limit.
8. `student-idle.png`: the student variant, no library line, formats only.
9. `focus-ring.png`: the focus ring on "Choose file" against the dashed edge.
10. `preparing.png`: the bar at 0% and "Preparing photo.png…" with "Choose file" dimmed and "Cancel" focused.
11. `canceled.png`: the neutral "Upload canceled." status (icon and word).
12. `generic-error.png`: the generic failure with the file name kept and "Try again" (D28).
13. `limits-failed.png`: the control with formats only, no size, no library line, no banner (D17).

Not shot, with the reason: 360 px and `ru` (a live-check item, LC4: the desktop shot list is the agreed set and R1-S11 asserts the layout); the 409 student message (the same look as `errors.png`).
