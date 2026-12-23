# An upload control for images and audio, with `uploadMedia` and `prepareImage`

## Clarifications

Unattended run (orchestrator mode): the engineer delegated every gate and question of #476 to the main agent. Sources: the issue #476 (its Scope, Contract, "Decided" and Decisions are the engineer's written decisions), `.agents/reports/ui-media-upload/clarify.md` (the research and the orchestrator decisions O1, O3-O9 and U1-U17, whose ids are given in brackets below) and `.agents/reports/ui-media-upload/frontend-researcher-1.md` (the UI research; its DQ and OQ ids are answered by the decisions below). The Russian copy in this change is a draft the engineer has not read.

### Engineer's decisions (written in issue #476)

- E1. `uploadMedia` lives in `frontend/src/api/media.ts`, uses `XMLHttpRequest` (progress, abort signal), the `Accept` value of `api/headers.ts` and `X-XSRF-TOKEN` from the `XSRF-TOKEN` cookie; `client.ts` exports the cookie reader and a problem parser taking the status, the Content-Type and the body text; `ApiError` gets an optional `limitBytes`; a 401 from an upload calls the unauthorized handler as `apiRequest` does; status 0 is the network error.
- E2. Images are resized and re-encoded in the browser before upload (longest side 2048 px, JPEG quality 0.85, PNG and WebP keep their format, a GIF unchanged); the size limit is checked against the resized file; decoding uses `createImageBitmap` and a `<canvas>`, never a `blob:` URL; `prepareImage(file): Promise<Blob>` is exported for #480.
- E3. Paste and drop are part of the control from the start; no library list, no delete, no several files at once; a failed limits request does not block an upload; students have no limits request.
- E4. No screen of its own: a component fixture like `frontend/e2e/dataTable.spec.ts`; strings in `en` and `ru`; 360 px; no third-party storage links; capability `web-media` R1-R4; Vitest with a fake `XMLHttpRequest` for progress, abort, 401 and status 0.
- E5. The issue's Playwright note (a `paste` and a `drop` event with a `DataTransfer`, and a real screenshot pasted and a real file dragged by hand in Chrome and Safari, "recorded in the PR's Proofs") is carried out as D5, D6 and D4 say.

### Decided by the main agent on the engineer's delegation (unattended run)

#### Engineer must look

- **D1 (O1) `web-client` R5 is MODIFIED, not a new requirement.** `ApiError.limitBytes` and the exported problem parser go into R5 (restated in full from main, shortened below 500 characters with no behaviour change, with new scenarios R5-S7 and R5-S8), so `apiRequest` and `uploadMedia` share one rule. MODIFIED does not count in the requirement limit. Undo: move the clause into a `web-media` requirement. No open PR modifies `web-client` R5 (checked 2026-12-23).
- **D2 (O3) The spec follows main's Caddyfile, not the issue's older text.** On main the `@upload` rule (32MB) covers `POST /api/teacher/media` and `POST /api/student/media`; the issue's "student uploads above 1 MB fail with a bare 413 until #546" is obsolete (#546 is merged). A bare 413 or status 0 above 32MB on either path shows the generic too-large or network message. Undo: none needed; text only.
- **D4 (O5) The issue's hand checks are live-check items, not Proofs.** A real screenshot pasted with Ctrl+V / Cmd+V, a real file dragged from the desktop and the Safari EXIF rotation of a phone JPEG cannot be done by agents; they go into the PR "Live check" block for the engineer. Browser proof is Playwright on `desktop-chromium`, `phone-chrome` and `phone-safari` (Chromium and WebKit; the repo has no Firefox project).
- **D6 (O7) The paste test may run on Chromium only.** The scenario drives a synthetic `ClipboardEvent` with a `DataTransfer`; if WebKit rejects the constructor, that scenario's test runs on Chromium projects only with the reason written in the test, and Safari paste becomes a live-check item. Undo: none; a project skip in one test.
- **D12 (U4) Focus returns to "Choose file" only when it would otherwise be lost (deviates from the issue's "focus returns to the button after success, cancel and error").** After success, cancel and error focus goes to "Choose file" when focus is still inside the control or on `<body>`; if the person has moved to another control it stays there (`design-code.md#Accessibility`, which wins by C0). Undo: always focus the button. Scenario: web-media/R2-S10.

#### Routine

- **D3 (O4) A 413 without `limitBytes`** (Caddy's bare 413) shows "The file is larger than <limit>" with the limit from the limits request when the control has it, else "The file is too large". Scenario R3-S5.
- **D5 (O6) `prepareImage` is proven in Playwright on the fixture page** with a real canvas (dimensions, output type, no `Exif` marker, GIF bytes unchanged); Vitest covers its pure logic with stubs. XHR progress, abort, 401 and status 0 are proven in Vitest with a hand-written fake XHR (`vi.stubGlobal`, no new dependency); drop is driven with `locator.drop`, pick with `setInputFiles`. The issue names Vitest only for the XHR cases, so there is no conflict.
- **D7 (O8) The image type is read from the first bytes** (JPEG, PNG, WebP, GIF), not from `file.type`; any other type (HEIC included) is refused before decoding with the unsupported-type message, as the server would. A decode or encode failure (also memory on a huge photo) is refused with the same message. Undo: decode by `file.type`.
- **D8 (O9) Decode at full size, then draw scaled** on the canvas (the issue's design); `resizeWidth` decoding is not used.
- **D9 (U1) The control renders its own visible label** ("Image file" / "Audio file"), overridable by a `label` option.
- **D10 (U2) After success the control stays on a success line** with the file name and size ("Uploaded: photo.png, 1.2 MB."); "Choose file" stays; the host shows the media.
- **D11 (U3) An error is a danger `StatusMessage` with `role="alert"`** under the control, with no `aria-describedby` on the button (focus plus alert would read twice).
- **D13 (U5) "Cancel" shows from the pick, also while an image is prepared.** (U5's `aria-disabled` "Choose file" is superseded by D31.)
- **D14 (U6) The image zone has `tabindex="-1"`**, so a click on the zone and then Ctrl+V reaches the control; "Choose file" is the only tab stop. Where a paste lands after a click is a live-check item.
- **D15 (U7) The quota 409 reads** "Your library is full: <used> of <quota>. New files cannot be added." (the issue's "Your library is full" kept, numbers added when known).
- **D16 (U8) Any other failure** (400, 5xx, a non-problem answer) shows "The file could not be uploaded. Try again." with "Try again", keeping the file row (D28). An addition to the issue's list of errors.
- **D17 (U9) While the limits load or after they failed** the control shows the formats only: no size, no library line, no banner, no reserved space.
- **D18 (U10) Student endpoint:** (formats: D26) a 413 without `limitBytes` reads "The file is too large" (with the number when `limitBytes` is present); both student 409 answers (the student quota with `limitBytes`, the teacher cap without) read "There is no space left for answer files". #479 and #480 may refine.
- **D19 (U11) No host `disabled` option.**
- **D20 (U12) Audio uses the same zone,** with no paste text and no `tabindex`.
- **D21 (U13) The component API** is `kind`, `endpoint`, `pageWidePaste`, `label`, `onUploaded` and `onBusyChange` (maps to `EditorProps.onBusy` of #477); `uploadMedia` and `prepareImage` keep the names and signatures of the issue.
- **D22 (U14) `preventDefault` on paste** only when a file is taken and the target is not editable.
- **D23 (U15) US spelling "canceled".**
- **D24 (U16) Student endpoint:** no limits request, no library line (the issue).
- **D25 (U17) "Native input" is a `Button` plus a visually hidden `<input type="file">`** (one button look, `setInputFiles` still works).

#### Critique round 1 (frontend-spec-critic-1, F1-F8)

All decided by the main agent on the engineer's delegation (clarify.md "Critique round 1"); none changes an engineer's decision E1-E5 except as noted.

- **D26 (spec-writer-1 open question) The student endpoint has its own format lists.** `accept` and the format text of the student control are the lists of `media-files` on main: image JPEG, PNG, WebP (no GIF), audio WebM, MP4 (no MP3); no size text and no library line (D24). A GIF picked on the student image control is refused in the browser with the unsupported-type message and no request. Scenario R1-S14. Undo: the teacher lists for both.
- **D27 (F1) A 403 `FORBIDDEN` from an upload is handled as `apiRequest` handles it.** The forbidden handler is awaited once for a 403 `FORBIDDEN` of the current session, not after the epoch moved and not for `CSRF_INVALID`; the rejection follows the handler. Scenarios R2-S4 and R5-S8. Undo: handle the 401 only.
- **D28 (F2) A generic failure keeps the file row, like the network error.** "Try again" sends the same prepared Blob again, with no second preparation. Scenario R3-S9; the design States list is aligned. Undo: remove the file row for a generic failure and ask for a new pick.
- **D29 (F3) Four scenarios added:** Cancel while an image is prepared (R2-S12), unmount mid-upload (R2-S13), a late end of an aborted request after a new pick (R2-S14), a failed limits refresh after success (R3-S12). No new requirement.
- **D30 (F4) Drop and paste edge rules.** Inside the zone `dragover` and `drop` are always default-prevented, a drop with no file is then ignored; a paste with no image file is ignored and not prevented; a dropped non-image file in the image zone is refused like a picked one (unsupported type); a paste or a drop while preparing or uploading is ignored. Scenarios R1-S4, R1-S6, R1-S7, R1-S12, R1-S13.
- **D31 (F5) During preparing and uploading "Choose file" is native `disabled`** and, when focus was on it or in the control, focus moves to Cancel at the start; the D12 rules apply at the end. This supersedes D13's (U5) `aria-disabled`, so there is no departure from `design-code.md` and no edit of `.agents/design/`. The upload bar reuses `--progress-height` (a thin progress bar, the same visual role). The design-code component entry for the control is a follow-up issue. Undo: `aria-disabled` plus a design-code exception.
- **D32 (F6) The shot list gains four crops** (preparing, canceled, generic error, limits failed); 360 px `ru` is a live-check item (LC4, with its route, account, state and reason).
- **D33 (F7) "Upload canceled." is a neutral `StatusMessage`** (icon and word, `role="status"`), per `design-code.md#Direction`.
- **D34 (F8) Accepted risk: a WebP re-encoded to PNG in Safari may pass 10 MB** and be refused with "The file is larger than 10 MB" (design Risks); a follow-up issue.

#### Code phase (decided by the orchestrator on the engineer's delegation, unattended run)

- **D35 `prepareImage` removes any APP1 `Exif` segment from the JPEG it produced (`stripExif`),** because WebKit's JPEG encoder writes its own small Exif block (size, colour space) and R4-S1, R4-S2 say "no `Exif` marker" in all three projects; the scenarios are kept as written. Undo: drop the helper and reword the scenarios for Safari. Report `.agents/reports/ui-media-upload/frontend-implementer-2.md`.
- **D36 R4-S3 uses one embedded 3000 by 1000 px lossless WebP** (170 bytes, made with `cwebp -lossless`) in all three projects, since Safari cannot encode WebP to build the input. Undo: build the input per browser.
- **D37 `formatBytes` puts U+00A0 between number and unit itself in every language** (ICU gives a plain space before "МБ"), with `useGrouping: false` ("1023 MB", R3-S6); below 1 MB it shows ICU's "kB". Undo: plain `Intl.NumberFormat` output.
- **D38 No `formatsOnly` key:** the ru text "{{formats}}." has no Cyrillic and fails the existing `copyRules` test, which is not changed; the full stop is added in code. Undo: the key plus a `copyRules` exception.
- **D39 After success the file row is hidden;** the success line holds the name and size. Undo: keep the row.
- **D40 The fixture's idle screen shows a library line on both teacher controls** (each host shows its own). Undo: show it on the image control only.
- **D41 No new token:** the hint's wrap basis reuses `--form-width` and the bar's minimum width reuses `--name-min-width`. Undo: role-named tokens (C3).
- **D42 The fixture bundle swaps `src/i18n` for its own instance** (the real module has a top-level await a script bundle cannot hold) and is served from the stack origin so the limits request can be routed. Undo: none needed outside tests.
- **D43 The R3-S2 "still over the limit after resizing" test uses a 50 kB image limit** (a resized JPEG over 10 MB cannot be built in a test); the 15 MB case is a padded JPEG. Undo: a larger fixture.
- **D44 A non-API failure while preparing shows the generic error with "Try again",** which prepares again (no Blob exists yet). Undo: the unsupported-type message.
- **D45 A teacher 409 without `limitBytes` shows `errorQuotaUnknown`** ("Your library is full."). Undo: a new key.
- **D46 Paste runs in all three projects:** WebKit accepts the synthetic `ClipboardEvent`, so the D6 Chromium-only fallback was not needed.
- Follow-ups filed: D31's `design-code.md` Components entry as a comment on #816; D34's Safari JPEG fallback as #917.

## Research

- researcher-1 (the contract on main): endpoints, codes and `limitBytes`, the limits JSON, Caddy's `@upload` 32MB for both media POSTs, CSP (no `connect-src`; `blob:` allowed for `img-src`, not needed), `client.ts` and the `web-client` spec, test infrastructure. `web-client` R8 is stale against the CSP of #546 (checked by the main agent, O2: R8-S1 and R8-S2 do not contradict it; this change does not touch R8).
- researcher-2 (browser APIs): `createImageBitmap` applies EXIF orientation by default and is supported in Chrome 50, Firefox 42, Safari 15; Safari's `toBlob('image/webp')` falls back to PNG, so the Blob's real type is used; `file.type` is unreliable; no Playwright paste API (a synthetic `ClipboardEvent` works in Chromium); `locator.drop` and `setInputFiles` are cross-browser; jsdom cannot run `prepareImage`.
- frontend-researcher-1 (the control's UI): `.agents/reports/ui-media-upload/frontend-researcher-1.md`; no new token, radius, shadow or dependency; its DQ1-DQ12 and OQ1-OQ4 are answered by D9-D25 above.

## Why

The editors of images (#477), audio (#478), the voice recorder (#479) and the photo answer (#480) all need to send a file, and a teacher's textbook screenshot should go in without first being saved to disk. No upload code exists in `frontend/src`.

## What Changes

- A reusable upload control `MediaUpload` (a "Choose file" button, a drop zone, paste for images) with progress, cancel, errors with the fix, the size limit, the library line and the student endpoint option.
- The exported `uploadMedia` (`frontend/src/api/media.ts`, XHR) and `prepareImage` (resize to 2048 px, EXIF strip, GIF unchanged) that #479 and #480 call directly; `client.ts` exports the cookie reader and the problem parser; `ApiError` gets `limitBytes`.
- Strings in `en` and `ru`; `web-media` added to `FRONTEND_CAPABILITIES`; a component fixture for the browser tests.

## Capabilities

### New Capabilities

- `web-media`: ADDED R1 (pick, paste and drop), R2 (upload with progress, cancel and the result), R3 (errors and limits), R4 (image preparation).

### Modified Capabilities

- `web-client`: MODIFIED R5 (translated API errors: `limitBytes` and the shared problem parser; R5-S7 and R5-S8 added).

## Impact

Frontend only: `frontend/src/api/client.ts` and `media.ts`, `frontend/src/ui/MediaUpload` and `ProgressBar`, an image-preparation module, the `en` and `ru` bundles, Vitest tests, a component fixture and Playwright specs, screenshots, and `scripts/check-scenario-coverage.sh` (one name added to `FRONTEND_CAPABILITIES`; open PRs #901 and #902 edit the same line, a text conflict at merge only). No backend, API, migration, dependency (C16), token, radius or shadow change (C5). The first host is #477.

## Out of scope

- Several files at once, a library list, delete or "choose an earlier file" (no backend endpoint; quota is freed by #265).
- A student upload-limits endpoint; the voice recorder (#479) and the photo answer (#480), which call `uploadMedia` and `prepareImage` directly; the image and audio editors (#477, #478).
- Real-backend upload tests (the server contract is proven by `media-files`); Firefox.
- Any change to `web-client` R8, `media-files`, the Caddyfile or the CSP.
