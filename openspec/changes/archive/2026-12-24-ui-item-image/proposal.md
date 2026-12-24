# Image item: editor and student view

## Clarifications

Unattended run (orchestrator mode). The issue's Scope, Contract and Decisions (#477) are the engineer's own and win over any point below. No question was put to the engineer; every point below was decided without an answer, as marked. The sources are `.agents/reports/ui-item-image/clarify.md` (D1 to D16) and the main agent's brief.

### The engineer's written decisions (issue #477, "Scope", "Contract", "Decisions")

- The teacher adds an Image item, uploads one image with the control of #476 (JPEG, PNG, WebP, GIF), sees it at once (`GET /api/media/{id}`) and edits an optional caption (up to 1000) and optional alt text (up to 300, with a hint); "Replace image" uploads a new file and swaps the id, the old file stays in the library.
- Save is disabled while an upload runs; a missing image shows "Upload an image" at the control, which is the first thing in the editor and takes `pageWidePaste` (the teacher who has just added the item presses Ctrl+V or Cmd+V and the screenshot is uploaded; drag and drop works too); a 400 puts each message at its field by path `payload.mediaId|caption|alt`; `payload.mediaId` `INVALID_FORMAT` shows "Upload the image again".
- The student view (also the preview): a 4:3 frame with the muted placeholder icon only until the image has loaded, then the image at its own aspect ratio at the width of the text column, never upscaled; `alt` on the `<img>`; the caption below in muted `--text-base`; the link "Open full size" to `/api/media/<mediaId>` in a new tab; no horizontal scroll at 360 px; a failed load shows a message and a retry. This departs from the fixed 4:3 frame of design-code.md, and the change updates its "Lesson" line.
- "How students see it" shows that view; the outline row shows the caption, else the alt text, else "Image".
- One registry entry (`Editor`, `project`, `View`) with `initialPayload` `null` and a `draftPayload` without `mediaId`; #578 builds the draft. No answer; UI strings in `en` and `ru`; every control works by keyboard; plain text through the shared text component. Out of scope, not planned: choosing a file uploaded earlier; an image and its exercises side by side; several screenshots at once.
- Size: 4 requirements, one page: R1 upload and fields, R2 errors, R3 student view with the full-size link, R4 preview and outline row.

### Decided by the main agent on the engineer's delegation

1. **Q3, no new token.** The editor image uses an existing token (see D5).
2. **`web-media` stays unchanged.** If a need arose that only a `web-media` change met, it would be raised and not written; none arose (D1 solves the paste with the registry, D6 the error focus with a wrapper).
3. **The `design-code.md` "Lesson" line** (line 375) may be edited, only its images clause; no other edit under `.agents/design/`.

### Decided by the orchestrator in an unattended run (delegated by the engineer to the main agent)

**Engineer must look: D1 to D4.**

- **D1 Paste right after adding the item (Q1).** Decided by the orchestrator in an unattended run (delegated by the engineer to the main agent). A registry entry gets an optional field `draftFocus: 'editor'`: a draft of that type focuses the first control of its Editor ("Choose file") and not the Title field; only Image sets it. MODIFIED `web-content-items` R7 (the entry contract, R7-S1, R7-S8, new R7-S18), R15 (S1, S3, S5 for the exception, new R15-S9) and R2 (S14). Reason: the issue requires the paste right after adding the item; leaving it would contradict the issue (the Title field has focus and `MediaUpload` ignores a paste into an input, web-media R1-S8), changing `web-media` is the alternative (R1-S8) and a capture-phase re-dispatch is fragile. Undo: drop the field, the Title field takes focus again.
- **D2 Failed load (Q5).** Decided by the orchestrator in an unattended run (delegated by the engineer to the main agent). Always the message "The image could not be loaded." with "Try again" (alert icon and word, design-code "Direction": status is never colour alone), and the alt text, when there is one, shown in the frame above it. This departs from the issue's "the alt text (or the message when there is none)": "or" becomes "and". Undo: show the message only without an alt text.
- **D3 No `design-code.md` component entry for `MediaUpload`.** Decided by the orchestrator in an unattended run (delegated by the engineer to the main agent). The `.agents/design/` edit is only the "Lesson" line. The entry text is in design.md "Components and tokens", and the point was added to the design-sync issue #816 by comment (8013051307). This departs from the comment on #477 ("add it when #477 edits design-code.md"). Undo: add the entry in a later docs PR (#816).
- **D4 The "Lesson" line of `design-code.md`.** Decided by the orchestrator in an unattended run (delegated by the engineer to the main agent). Only the images clause changes: an image keeps its own aspect ratio at the text column's width and is never upscaled, with the 4:3 frame only until it has loaded. The task requires it (the issue names it).
- **D5 No new token (Q3).** Decided by the orchestrator in an unattended run (delegated by the engineer to the main agent). The editor's image reuses `--thumbnail-width` (its role is "picture thumbnail in the builder editor"), keeps its own ratio and is not cropped; no `--image-editor-max-height`, so no change of `web-client` R24.
- **D6 Error focus (Q4).** Decided by the orchestrator in an unattended run (delegated by the engineer to the main agent). As Picture labels: a `tabindex="-1"` group around the upload area with `aria-invalid` and `aria-describedby` for a `FieldErrors` line; focus goes there. `MediaUpload` is not changed. The client check gives `REQUIRED` for no `mediaId`.
- **D7 Replace.** Decided by the orchestrator in an unattended run (delegated by the engineer to the main agent). As Picture labels: "Replace image" swaps in a `MediaUpload` (with `pageWidePaste`) and the quiet button "Keep the current image"; the old file stays in the library. With no image the control is shown at once.
- **D8 Image CSS (Q6, Q7).** Decided by the orchestrator in an unattended run (delegated by the engineer to the main agent). `max-inline-size: 100%` and `block-size: auto` (never upscaled; the issue's `width: 100%` would upscale), `loading="lazy"`, `decoding="async"`, the divider edge and `--radius`; the layout shift on load is accepted (the issue).
- **D9 Accessibility (Q8, Q9).** Decided by the orchestrator in an unattended run (delegated by the engineer to the main agent). `alt` is the payload's alt text or ""; `<figure>` with `<figcaption>`, caption and alt in the content `lang`; order image, caption, "Open full size" (native link in a new tab, hidden suffix "(opens in a new tab)", visible name only); the link is shown in every state; "Try again" remounts the `<img>`, keeps focus while pending, then focus moves to "Open full size" on success.
- **D10 Copy and outline (Q10).** Decided by the orchestrator in an unattended run (delegated by the engineer to the main agent). The copy table of design.md (messages end with a full stop); outline text: the caption's first non-blank line, else the alt text's, else empty (blank as `isBlank`), so the row shows the type name alone.
- **D11 Safari WebP (O-1, #476 comment point 2).** Decided by the orchestrator in an unattended run (delegated by the engineer to the main agent). Not changed (`web-media` unchanged); added by comment to #480 (comment 8013052628) as a follow-up point; live check LC2.
- **D12 Animated GIF (O-2).** A GIF loops; accepted, no control. Decided by the orchestrator in an unattended run (delegated by the engineer to the main agent).
- **D13 `FRONTEND_CAPABILITIES` (O-3).** `web-item-image` is added in `scripts/check-scenario-coverage.sh`. Decided by the orchestrator in an unattended run (delegated by the engineer to the main agent).
- **D14 `onBusy` (C1, #667 F4).** Decided by the orchestrator in an unattended run (delegated by the engineer to the main agent). The Editor never calls `onBusy` from a mount effect (only from the control's handlers); no `ItemForm` fix here; a test pins it (R1-S11).
- **D15 Reuse.** Decided by the orchestrator in an unattended run (delegated by the engineer to the main agent). `mediaUrl` and the placeholder logic of `PictureFrame` may move to a shared module under `frontend/src/items/` (no behaviour change of Picture labels) or be copied; the View needs its own own-ratio frame with a retry.
- **D16 Merge rule and run rules.** Decided by the orchestrator in an unattended run (delegated by the engineer to the main agent). tasks.md "Run rules": merge `origin/main` before the full run, machine load limits, and the PR #940 note.

### Critique round 1 (`frontend-spec-critic-1`), decided by the orchestrator in an unattended run

- F1 fixed as the critic proposed, decided by the orchestrator in an unattended run: "first tabbable control", with a `tabindex="-1"` wrapper stub in web-content-items R15-S9.
- F2 fixed as the critic proposed, decided by the orchestrator in an unattended run: the lazy `<img>` stays laid out and invisible (`opacity: 0`), never `display: none`; R3-S2 proves it in Chromium and WebKit with an image below the fold.
- F3 fixed as the critic proposed, decided by the orchestrator in an unattended run: every "browser test" scenario is a Playwright task in tasks.md.
- F4 fixed as the critic proposed, decided by the orchestrator in an unattended run: the `draftFocus` clause in the R15 paragraph and the R7 sentence "The entries are the registered types." restored.
- F5 fixed as the critic proposed, decided by the orchestrator in an unattended run: "up to the text column width" in `design-code.md` line 375 and design.md.
- F6 fixed as the critic proposed, decided by the orchestrator in an unattended run: the first non-blank line by `isBlank`, a U+00A0 case in R4-S5, the blank-values input of R4-S4 marked mocked.
- F7 fixed as the critic proposed, decided by the orchestrator in an unattended run: two crops added (shots 16 and 17) and the editor's loading state listed under "Not shot".

### Code phase, decided by the orchestrator in an unattended run

- **D22 Existing tests edited.** Under design.md "Existing tests this change edits": lists gain "Image", counts 15 to 16, picker indexes shift by one, picker viewport heights +80 px (53892192); also `gapFill/{Editor,View}.test.tsx` (picker button index 4 to 5) and `e2e/itemReorder.spec.ts` R4-S1 (Material count 4 to 5, ed435c46), not in the design list. No assertion dropped; a fresh `reviewer` checked the diff (`reviewer-1.md`, nothing weakened).
- **D23 Code details.** `ui/EditorPane.tsx` carries `data-editor-region` for the `draftFocus` lookup; the loaded image's edge is an inset outline, not a border, so the image keeps its exact size (R3-S3); `e2e/studentSetup.ts` accepts a payload computed from the teacher's page.
- **D24 Merge of main.** `origin/main` merged at 1ef7312d before the full run (no conflicts; main changed web-content-items R1, R3 and web-media R3, none modified here).
- **D25 Review round 1.** code-gate-reviewer-1 F1-F5 and visual-reviewer-1 F1-F6 fixed as proposed (2a780056, d71a40a0); for visual F4 "Replace image" and "Keep the current image" start at the field edge in Image only, Picture labels keeps its inset; shots 18 and 19 added to the shot list.
- **D26 Flaky tests seen.** `items/sort/Editor.test.tsx` R2-S11 failed once under load (comment on #969); `items.spec.ts` R2-S22 failed once under load and passed in the full run.

### Readings where the issue and the log are silent (not decisions; each is one line to change)

1. An open replacement that has given no new file (canceled or failed) does not block Save: the item keeps its stored image and the `PATCH` sends it (the issue only disables Save while an upload runs; Picture labels blocks it, this type does not).
2. "Upload an image." and "Upload the image again." leave when a new file arrives; the caption and alt text messages stay until the next Save (as Picture labels).
3. The success of an upload is announced "Image uploaded." and moves focus to "Replace image" only when focus was in the control or on `<body>` (as Picture labels).
4. A `draftFocus` Editor with no tabbable control leaves the focus on the Title field.
5. The editor's image has the same placeholder, failed message and "Try again" as the View, with no "Open full size".

## Research

Three angles, decided by the orchestrator in an unattended run. `researcher-1`: the state of main (registry, editor contract, `MediaUpload`, the read endpoint, the student rendering, open PR overlaps): one registry entry like `items/link` and `items/labelPictures`, no backend or `web-media` change; `GET /api/media/{id}` exists. `researcher-2`: the delta since the clarification began: the registry has 15 entries, the catalogue row `image` is in "Material", Picture labels hosts `MediaUpload` with a replace flow and a focus wrapper, and no open PR modifies `web-content-items` R2, R7, R12, R13 or R15. `frontend-researcher-1` (`.agents/reports/ui-item-image/frontend-researcher-1.md`): the whole UI of the type, its visual plan, shot list and live-check items; written against an older main, the decisions above override it where they differ.

## Why

The backend type `image` (#229), the upload control (#476), the catalogue (#545) and the draft flow (#578) are done, but no teacher can add an image item and no student sees one (#477).

## What Changes

- The registry entry `image` (sixteenth, appended last in `ITEM_TYPES`; group "Material" after Theory): `initialPayload` `null`, `draftPayload` without `mediaId`, `draftFocus: 'editor'`, `outlineText`, Editor, `project`, View; no answer.
- The Editor: the upload control (pick, drop, page-wide paste), the uploaded image, "Replace image", "Caption (optional)" and "Alt text (optional)", a client check for a missing image, the messages of a 400.
- The View ("How students see it", the lesson preview and the student page): the 4:3 placeholder, the image at its own ratio, caption, "Open full size", the failed state with a retry.
- The optional registry field `draftFocus` and its rule for a draft's starting focus.
- Strings in `en` and `ru`; the "Lesson" line of `design-code.md`; no new token.

## Capabilities

### New Capabilities

- `web-item-image`: R1 type, upload and fields; R2 errors; R3 student view with the full-size link; R4 preview and outline row.

### Modified Capabilities

- `web-content-items`: R2 (S2, S4, S14, S19, S20, S21: the entry and the count), R7 (the entry contract, S1, S8, new S18), R12 (S6, S9), R13 (S4) and R15 (S1, S3, S5, new S9).

`web-media`, `web-content-items` R1 and R3, `web-student-content`, `web-content-structure`, `web-client`, `web-item-dropdown`, `web-item-free-text` and `web-item-matching` are not modified (open PRs #958, #951, #936, #935 and #940 modify them).

## Impact

Frontend only, no backend, API, migration or dependency change.

- New: `frontend/src/items/image/` with its tests, `frontend/e2e/itemImage.spec.ts`.
- Changed: `items/registry.ts` (the optional `draftFocus` field and the entry), the draft opening in `pages/LessonPage.tsx` (the starting focus), the `en` and `ru` bundles, `.agents/design/design-code.md` (one line), `scripts/check-scenario-coverage.sh`.
- Existing tests that count or list the types change as in design.md "Existing tests this change edits". `ui/MediaUpload.tsx` is not edited (PR #940 edits it).

## Out of scope

- Any answer, "Send" or result; any backend or `web-media` change; choosing a file uploaded earlier; an image beside its exercises; several screenshots at once; a pause control for an animated GIF; re-encoding a large WebP in Safari (#480).
- The `ItemForm` StrictMode `mounted` fix (#667 F4), the `MediaUpload` entry in `design-code.md` (#816) and any `.agents/design/` edit but the "Lesson" line.
