# Picture labels item: editor and interactive view

## Clarifications

Unattended run (orchestrator mode). The issue's Scope, Contract and Decisions (#473) are the engineer's own; apart from point 26 no other question was put to the engineer. Points 1 to 25 are **decided by the main agent on the engineer's delegation** (unattended run); point 26 is the engineer's own decision. D-numbers are those of the decision log; where one differs from the research report, the decision wins (D1, D4, D5, D13).

1. **D1 Upload control per row.** Decided by the main agent on the engineer's delegation. MediaUpload is not changed. A row without a file shows the control. A row with a file shows the thumbnail and a quiet button "Replace picture"; pressing it shows the control and a quiet button "Keep the current picture", which closes it (aborting a running upload). A successful upload closes the control; the Editor announces "Picture n uploaded." and, if focus was in the control or on `<body>`, moves it to "Replace picture". Reason: 12 repeated hint and library blocks (and 12 limits requests) in a filled list; and D5 needs a way out of a failed replacement. Undo: show the control always.
2. **D2 Row layout.** Decided by the main agent on the engineer's delegation. Thumbnail 4:3 `contain` beside Label and Alt text, the control below; stacked at 360 px.
3. **D3 Draft start.** Decided by the main agent on the engineer's delegation. `draftPayload` stays `{mode: "type", pictures: []}` (issue); the editor shows 2 empty rows for an empty list; opening them is no change of the item.
4. **D4 Extra labels and the type mode.** Decided by the main agent on the engineer's delegation. While extra labels exist, the Mode group says beforehand that the typing mode removes them ("after saying so" in the issue); the switch removes them from the payload at once, with a visible note and an announcement; switching back in the same open editor restores them. Reason: a radio group changes on an arrow key, so no dialog, and an accidental switch loses nothing. Undo: drop the restore.
5. **D5 Running and failed uploads.** Decided by the main agent on the engineer's delegation. A running upload disables Save through `onBusy`, the control's progress is the message at the picture. A row with no file: "Upload a picture." at Save. A replacement that ended without a new file (failed or canceled) and is still open blocks Save with "The new picture was not uploaded. Upload it or keep the current one." until an upload succeeds or "Keep the current picture" is pressed. This keeps the issue's rule (a failed upload blocks Save) literally; "failed replacement lets Save work" would depart from it. Cancel counts as failed because the control reports only busy and success. Undo: drop the check.
6. **D6 Extra labels control.** Decided by the main agent on the engineer's delegation. Rows of one input and a remove icon button, a quiet "Add extra label", a counter.
7. **D7 Alt text in the view.** Decided by the main agent on the engineer's delegation. Alt is only the image's `alt`; without it the name is "Picture n", never the label.
8. **D8 Pick mode.** Decided by the main agent on the engineer's delegation. `ui/Select` per picture, a re-selectable first option "Choose", the same label may be picked for several pictures; option values are indexes.
9. **D9 Drag mode.** Decided by the main agent on the engineer's delegation. A label is used once; one button per picture ("Put here", or the placed label); pressing a filled one returns the label and keeps a picked one.
10. **D10** "Start again" in drag mode, as in Sorting into columns and Ordering. Decided by the main agent on the engineer's delegation.
11. **D11** A failed image keeps the frame with the icon and "The picture could not be loaded.", no retry. Decided by the main agent on the engineer's delegation.
12. **D12** The outline row reads "n pictures: first label" (Russian plural forms); without a label "n pictures". Decided by the main agent on the engineer's delegation.
13. **D13 Copy.** Decided by the main agent on the engineer's delegation. The research report's copy table, with these changes: the drag mode is named "Put labels on pictures" / «Разложить подписи по картинкам» (nothing is dragged); new texts for points 1, 4 and 5 (neutral tone, `en` and `ru`).
14. **Q1** Students get the interactive view without "Send" until #540, as earlier types did. Accepted. Decided by the main agent on the engineer's delegation.
15. **Q2** No "How students see it" before the first Save of a new item (the existing draft rule). Accepted. Decided by the main agent on the engineer's delegation.
16. **Q3** Leaving the item during an upload aborts it without a question (the existing rule). Accepted. Decided by the main agent on the engineer's delegation.
17. **Q4** Repeats are compared exactly as the server does ("Cat" and "cat" both pass). No backend issue. Decided by the main agent on the engineer's delegation.
18. MODIFIED deltas of `web-content-items` (and any other spec whose scenarios list the picker entries) and the listed registry, picker and e2e tests of other types are in scope: only lists and counts gain the new entry; no assertion is weakened. Decided by the main agent on the engineer's delegation.
19. One new token `--thumbnail-width` (10rem): no existing token names a thumbnail width. Decided by the main agent on the engineer's delegation.
20. All points the research report marks "decided by sources" and "Behaviour to pin" are confirmed; a removed or replaced row must clear its own busy mark. Decided by the main agent on the engineer's delegation.
21. A picture's file message ("Upload a picture.", "Upload this picture again.", "The new picture was not uploaded...") goes away when that picture gets a new file or "Keep the current picture" is pressed; it does not stay until the next Save, because it would ask for what was just done. Text field messages keep the matching convention. Decided by the main agent on the engineer's delegation.
22. Accepted as drafted: focus on "Replace picture" and "Keep the current picture", the thumbnail's name, kept extra labels dropped on "Discard" and "Load saved version", blank extra rows counting for the notice, the `removeFor` keys, and the token row in `design-code.md` (`tokens.test.ts` needs it). Decided by the main agent on the engineer's delegation.
23. **Critique F2.** The Editor is keyed by the pane's existing `resets` counter (as the preview already is), so every confirmed Discard and "Load saved version" remounts it: rows, open replacements, uploads and kept extra labels start again, and `ItemForm`'s busy mark and messages clear. This touches the shared `ui/EditorPane.tsx`; the behaviour of other editors is unchanged for the teacher, their Discard tests are run again and not changed. Undo: drop the key. Decided by the main agent on the engineer's delegation.
24. **Critique F8.** No change of the shared `useRowFocus.ts`. Decided by the main agent on the engineer's delegation.
25. **Critique F3.** Decision 21 is applied; text field messages stay until the next Save. Decided by the main agent on the engineer's delegation.
26. **PR #925 modifies the same requirements.** Decided by the engineer (2026-12-23), written by the engineer. PR #925 (`ui-item-embed`, #547) MODIFIES the same `web-content-items` R2, R7, R12 and R13 as this change; a MODIFIED delta replaces the whole requirement at archive, so archiving this one as it is after #925 would drop the Embed entries. Therefore:
    - The slices of PR #932 go on now. No code gate request and no archive while PR #925 is open.
    - When #925 is merged: merge `origin/main` into the branch with a plain merge commit (never a rebase, never a force-push). Then, through the spec-writer, copy R2, R7, R12 and R13 again from main's `openspec/specs/web-content-items/spec.md` and add only the Picture labels entries; new scenario IDs continue after the last `S<n>` on main. The same check applies to every other MODIFIED requirement (`web-item-sort` R4, `web-item-word-box` R4): if main changed it since it was copied, copy it again and re-apply the edit.
    - Code and tests follow the merged lists: registry, catalogue, i18n, `FRONTEND_CAPABILITIES` and every test that names the full list of types hold both Embed and Picture labels. Keep both sides; drop no assertion.
    - This is the spec gate requested again: `frontend-spec-critic` on the new deltas, gate request "spec", GATE spec; go on only after it is approved. Then the full run, the shots, the PR-level reviews and the code gate as usual, on the merged head.
    - If #932 is ready before #925 is merged: finish everything up to the code gate request, then the issue is parked with the reason "waits for PR #925 (same requirements)" and the engineer is told.
    - From now on, before a proposal, compare the requirements a change will MODIFY with the deltas of every open PR; an overlap means the issue is skipped until that PR is merged; shared lines in code files are not an overlap.
    - Logged in Clarifications and in the PR block "Decisions to check", "Engineer must look".
27. **PR #925 merged (2026-12-23).** The steps of point 26 are carried out after slice group 1 (tasks 1.1 to 1.4), not after group 4, so that the existing tests are edited once, on the merged lists. Decided by the main agent on the engineer's delegation.
28. **`web-client` R24.** It gets a MODIFIED delta for the token count (95 becomes 96, `--thumbnail-width`), found by the implementer of group 1. Decided by the main agent on the engineer's delegation.
29. **Full e2e run and `web-content-items/R2-S22` (2026-12-24).** The full run on 583f26a5 passed except R2-S22 on `desktop-chromium`. Options: fix the shared picker here, or leave it to #937, which already lists the test. Chosen: #937. The cause is a bug on `main` (the picker is not placed again when the window crosses 80rem while it is open); repeated 30 times it failed 29 times on `main` and 27 times on this branch. The cause and a tried fix are in a comment on #937. Decided by the orchestrator in the unattended run.
30. **The type picker did not scroll inside (code gate review round 1, F1, high; 2026-12-24).** In a window about 990 px high or lower the last entries of the desktop picker, "Picture labels" among them, could not be reached with the mouse. The bug is on `main` too and breaks `web-content-items` R2-S4. Options: leave it to an issue, or fix it here. Chosen: here, because it hides the type this change adds. `ui/ItemPicker.tsx` ignores the panel's own scroll and keeps its position on a resize; a browser test with the ID R2-S4 is added and the spec text is unchanged. PR #940 (#937) keeps the fix of R2-S22 in the same effect. The rates in point 29 were measured before this fix: after it R2-S22 failed once in 10 repeats, but its cause is not fixed here. Decided by the orchestrator in the unattended run.

## Research

One angle, agreed by the main agent on the engineer's delegation: `frontend-researcher-1` (`.agents/reports/ui-item-label-pictures/frontend-researcher-1.md`) on the whole UI of the type. Conclusion: one draft registry entry with a new Editor and View over `RowList`, `MediaUpload`, `Select`, the sort select-then-place pattern and the matching check pattern; no backend or `MediaUpload` change. Five things the issue does not say are pinned by the specs: rows dropped during an upload clear the busy mark, the upload control reports no failure, a blank `alt` is a 400, a new item has no preview before its first Save, and the view reaches the student page once the type is registered.

## Why

The backend type `label-pictures` (#231) and the upload control (#476) are done and the catalogue (#545) names the type, but no teacher can add such an item (#473).

## What Changes

- The registry entry `label-pictures` (fifteenth, after Embed in the registry; group "Order and match" after Sorting into columns): `initialPayload` `null`, `draftPayload` `{mode: "type", pictures: []}`, outline text, Editor, `project`, View; no answer.
- The Editor: mode radios, 2 to 12 picture rows (thumbnail, upload or replace, label, alt text), up to 5 extra labels in the pick and drag modes, a client check on Save, the messages of a 400.
- The View ("How students see it", lesson preview, student page) in the type, pick and drag modes, with local state only.
- Strings in `en` and `ru`; one token `--thumbnail-width`.

## Capabilities

### New Capabilities

- `web-item-label-pictures`: R1 type, draft, picture rows, outline row; R2 modes, extra labels, uploads and Save; R3 the view of the type and pick modes; R4 the view of the drag mode.

### Modified Capabilities

- `web-content-items`: R2 (S2, S4, S9, S19, S20, S21), R7 (S1), R12 (S6, S9) and R13 (S4) list or count the registered types.
- `web-item-sort`: R4 (R4-S1): the last picker entry is no longer "Sorting into columns".
- `web-item-word-box`: R4 (R4-S1): the same, and the list of later entries.
- `web-client`: R24 (R24-S1): the token list has 96 names, with `--thumbnail-width`.

`web-media` is unchanged.

## Impact

Frontend only, no backend, API, migration or dependency change.

- New: `frontend/src/items/labelPictures/` with its tests, `frontend/e2e/itemLabelPictures.spec.ts`.
- Changed: `items/registry.ts`, `ui/EditorPane.tsx` (design.md decisions 2 and 3), the `en` and `ru` bundles, `styles/tokens.css`, the token row in `.agents/design/design-code.md`, `scripts/check-scenario-coverage.sh`.
- Existing test files that change (design.md "Existing tests this change edits"): `ui/ItemPicker.test.tsx`, `items/registry.test.tsx`, `items/testOnlySetup.test.ts`, `items/{free-text,true-false,reorder,sort,wordBox}/registered.test.tsx`, `items/video/entry.test.tsx`, `items/link/entry.test.tsx`, `items/embed/entry.test.tsx`, `pages/ItemEditor.test.tsx`, `ruPages.test.tsx`, `styles/tokens.test.ts`, `e2e/items.spec.ts`, `e2e/russianFit.spec.ts`, `e2e/itemWordBox.spec.ts`, `e2e/itemSort.spec.ts`.

## Out of scope

- Any answer, "Send" or result (#540 ui-item-label-pictures-answer) and the answer check (#544).
- Any backend or `web-media` change; a media library or reuse of an uploaded file.
- Pointer drag and drop, and any drag-and-drop library.
- Draft creation and discard (#578, done).
