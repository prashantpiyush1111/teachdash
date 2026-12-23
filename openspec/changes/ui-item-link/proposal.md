# Link item: editor and student view

## Clarifications

Unattended run (orchestrator mode). The issue's Decisions, Scope and Contract (#474) are the engineer's own. Each of D1 to D15 below is **decided by the main agent on the engineer's delegation** (unattended run); no other question was put to the engineer.

- **D1 The "opens in a new tab" text is visible, inside the `<a>`.** Decided by the main agent on the engineer's delegation. Options: visible inside the link; visually hidden as in Markdown links; visible outside the link. Reason: the issue says "visible" (Markdown links hide it, so only the string `content.opensInNewTab` is shared). Undo: wrap the span in the visually hidden class.
- **D2 The check runs on the Save press, before any request, with no blur check.** Decided by the main agent on the engineer's delegation. Options: Save only; also on blur. Reason: every sibling editor does so. Undo: add a blur check.
- **D3 An address `INVALID_FORMAT` has three messages chosen from the pressed text** (space or hidden character; no `http://` or `https://`; other), used for a backend 400 too. Decided by the main agent on the engineer's delegation. Options: one message; three. Reason: names the actual fault (a pasted trailing space is invisible). Undo: drop two keys and the chooser.
- **D4 The address is never trimmed or changed; the input is `type="text"`, `inputmode="url"`.** Decided by the main agent on the engineer's delegation. Options: never trim; trim on blur. Reason: no silent change (item-link R2-S8; `type="url"` strips spaces silently). Undo: add a trim on blur.
- **D5 The outline text is "Title (host)" in one string; without a usable host, the title only** (a blank title: D13). Decided by the main agent on the engineer's delegation. Options: one string; muted metadata on the right; two lines. Reason: no contract change, fits 360 px. It departs from design-code "Builder" ("metadata on the right", built for no type). Undo: add the metadata to the entry and `ItemRows`.
- **D6 The link and the muted host share one wrapping line, the note below.** Decided by the main agent on the engineer's delegation. Options: one line; host on its own line. Reason: the issue says "next to it". Undo: one CSS rule.
- **D7 The anchor exists only when the address passes the client check.** Else the title is plain text with no host; a blank title with a valid address shows the host as plain text; with nothing to show, the muted preview-empty line. Never an unsafe `href`. Decided by the main agent on the engineer's delegation. Options: as decided; link the raw string. Undo: the View's one condition.
- **D8 The copy of design.md "Copy"** ("Web address", "Link title", "Note (optional)", no counters). Decided by the main agent on the engineer's delegation. Reason: siblings show limits only in errors. Undo: copy only.
- **D9 A blank note is omitted from the payload; the typed text stays in the field.** Decided by the main agent on the engineer's delegation. Options: omit; send and get `REQUIRED` for an optional field. Undo: send it.
- **D10 (O1) The student view shows the title and host, not the full address;** "a long address wraps" means a long host or title. Decided by the main agent on the engineer's delegation. Reason: the issue lists what the view shows. Undo: add the address line.
- **D11 (O2) The MODIFIED deltas of `web-content-items` and `web-item-word-box` and the listed registry and picker tests of other types are in scope; no assertion is weakened,** only the lists and counts gain "Link". `linkEntry` is appended last in `ITEM_TYPES` (twelfth; since the merge of `main` thirteenth, D16). Decided by the main agent on the engineer's delegation. Undo: revert them with the entry.
- **D12 The host element has `dir="ltr"` and `translate="no"`; the host is the raw string rule of the issue,** not `URL().hostname`. Decided by the main agent on the engineer's delegation. Undo: drop the attributes.
- **D13 Outline text and `project` for incomplete values.** A blank or non-string title with a usable address gives the host alone as outline text (as the View does); neither gives "" (the row then shows its type name alone, the existing fallback of `ItemRows`). `project` returns `url` and `title` as strings ("" for a non-string) and `note` only when it is a non-blank string. Decided by the main agent on the engineer's delegation. Undo: change the two functions.
- **D14 The first Save's create body has no `title` key when the item title is empty** (R1-S3 is corrected to exactly `{"type", "payload"}`). Decided by the main agent on the engineer's delegation. Options: correct the delta to web-content-items R16; change the shared create request (breaks R16-S1). Reason: the delta contradicted R16; the `PATCH` of R1-S4 keeps title `null`. Undo: revert the THEN of R1-S3.
- **D15 In the Russian "too long" messages U+00A0 stands between the number and «символов».** Decided by the main agent on the engineer's delegation. Options: U+00A0; a plain space. Reason: web-client R15 and the sibling strings have it, and the shipped `ru.json` does. Undo: replace it with a space in the copy, the scenarios and `ru.json`.
- **D16 After the merge of `main` (asked for by the engineer on 2026-12-23) both types are registered; `linkEntry` stays last in `ITEM_TYPES`.** Video is the twelfth entry (index 11, as on `main`), Link the thirteenth (index 12); the picker group "Material" is Theory, Video, Link (catalogue order). Decided by the main agent on the engineer's delegation. Options: Link last; Link before Video in the registry. Reason: the second would change the video spec and tests. Undo: move `linkEntry` before the video entry and edit them.
- **D17 The `web-content-items` R2, R7, R12 and R13 deltas are copied again from `main` with only this change's words added; the picker heights that tests set grow again for the thirteenth entry; every assertion on Video stays as on `main`; no THEN is weakened.** Decided by the main agent on the engineer's delegation. Options: copy again; keep the old deltas. Reason: a MODIFIED delta replaces the whole requirement, so archiving the old ones would delete the video text. web-item-video/R1-S1 loses only the words "the last entry", which Link after it makes false; its position (twelfth, index 11) stays. The engineer decided that the merge brings no full e2e run and no retaken shots; on 2026-12-23 he chose one short re-review round per role for the merge. Undo: revert with the entry.
- **D18 The existing test web-client/R49-S3 (`StudentCoursePage.test.tsx`), of another capability, now waits for the `student/courses` request: it failed the PR's CI by a race** (the heading can be found before the effect that sends the request has run). The existing test web-item-video/R2-S5 (`items/video/Editor.test.tsx`) likewise now waits for the focus: the PR's CI failed by the same kind of race (the message can be in the DOM before the effect that moves the focus has run). Decided by the orchestrator in the unattended run. Options: wait for the request in the test; rerun the CI job and leave it to #911. Reason: `scripts/flow/flake` covers only the backend `Test` step, and for any other step the workflow says to fix the cause; no assertion is weakened. Undo: revert the test.

## Research

One angle, agreed by the main agent on the engineer's delegation: `frontend-researcher-1` (`.agents/reports/ui-item-link/frontend-researcher-1.md`) on how the entry, editor, View, outline and errors are built in sibling types, the client check against item-link R2, the host display, the student page of an answerless type, the visual plan, shot list and live check. Conclusion: one draft registry entry (numeric for the draft and the Save check, theory for no answer, free-text for choosing a message from the pressed text); the student page and preview already handle answerless types; the check mirrors the backend without `new URL()`; the picker and registry lists and tests of other types change.

## Why

The backend type `link` (#226) is done and the catalogue (#545) names it, but no teacher can add a link item (#474).

## What Changes

- The registry entry `link` (thirteenth, group "Material" after Video): names and icon from the catalogue, `initialPayload` `null`, `draftPayload` `{url: "", title: ""}`, `outlineText`, `Editor`, `project`, `View`; no answer.
- The Editor: "Web address", "Link title", "Note (optional)", sent exactly as typed, a blank note omitted.
- A client check on Save by the address, blank and length rules of item-link R2 (NUL and lone surrogates in the title or note are left to the backend and shown in the banner), and the messages of a 400 at their fields.
- The View (student page, preview box, lesson preview page): a new-tab link with a visible hint, the host from the stored string, the note; an anchor only for an address that passes the check. The outline row "title (host)".
- Strings in `en` and `ru`.

## Capabilities

### New Capabilities

- `web-item-link`: R1 the editor (entry, draft, fields, payload, blank note); R2 the check, messages, 400 mapping, focus and fallback banner; R3 the student view, preview and outline row.

### Modified Capabilities

- `web-content-items`: R2 (S2, S4, S19, S20, S21), R7 (S1), R12 (S6, S9) and R13 (S4) list or count the registered types.
- `web-item-word-box`: R1 (R1-S5) and R4 (R4-S1): their GIVEN states the picker does not scroll inside at a viewport height of 840 CSS px, which the added entries (Video, Link) make false; R4-S1 takes a height set by the test, high enough that no assertion depends on it, R1-S5 drops the claim.
- `web-item-sort`: R1 (R1-S5): the same claim at 1280 x 800, dropped from the GIVEN.
- `web-item-video`: R1 (R1-S1): "the last entry" is dropped, the twelfth position stays (D17).

## Impact

Frontend only: new `frontend/src/items/link/`, `items/registry.ts`, the `en` and `ru` bundles, the existing tests that list or count picker entries (design.md), a new `frontend/e2e/itemLink.spec.ts`, and `scripts/check-scenario-coverage.sh`. No backend, API, migration, dependency or token change.

## Out of scope

- Any backend change (item-link, #226, is done); the backend never fetches the URL.
- Embedded games (#547 ui-item-embed) and the video type: a link item only links.
- An answer, "Send" or a result: the type has none.
- Draft creation and discard (#578, done).
- Right-hand metadata in the outline row (D5); a warning about look-alike (homograph) hosts.
- Edits to `.agents/design/`.
