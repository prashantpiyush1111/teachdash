# Proposal

## Clarifications

Unattended run. Decided by the main agent on the engineer's delegation, unless marked "decided by the change-orchestrator". Source: `.agents/reports/ui-lesson-page-leftovers/clarify.md`. Later decisions (15 to 17) replace the earlier entries where they differ.

1. One PR with the points K, B1, B4, B2, C1+H, N, E, F, F4, D of the research. No new requirement: edited requirements with added or edited scenarios. If the critic shows it is too large to review, E, F, F4, D go to a second PR.
2. Should the "no parts" text show beside the list error? No, it is hidden while the list error shows.
3. What does the item delete dialog show on a failure? The code's translation, like the lesson and part dialogs. This changes web-content-items R3-S20 and its tests.
4. How is a rename finished in the phone editor view reported? In the hidden status region only, nothing visible.
5. Wrapped tree part links get `--space-adjacent` block padding (existing token; the minimum height stays `--row-action-size`).
6. The focus ring and accent bar of the current part stay as they are (F3 of PR #658: no change).
7. Focus: never take it from a control the person chose, never leave it on the body.
8. A part found gone by a rename, with an edited item open, uses the existing gone state with "Close item".
9. M (stale preview title) is not in this change (see 15).
10. No edit of `.agents/design/`: the exact wording is a comment on #816.
11. B3 and C2 are dropped with a reason; the D32 comment is already fixed (905caa91).
12. (decided by the change-orchestrator) B2's scenario does not go into web-content-items R2, because open PR #932 modifies R2 and R7. It goes into web-content-structure R12, as the number after N's.
13. (decided by the change-orchestrator) Pressing the head's "Rename" and then "Cancel" drops a shown part status, as the part buttons do: dropped, no scenario says otherwise.
14. (decided by the change-orchestrator) Group A is a comment on #947, not a new issue: #947 replaces the reveal rule that causes it.
15. M is its own issue, #957 (it reverses decision 7 of the archived `ui-lesson-preview` design). The comment on #900 points there.
16. (choice by the change-orchestrator) New point R: the three "Try again" handlers of the lesson page decide about focus at the press and move it at the answer, also when the teacher moved focus meanwhile. Done in this change: the move happens only if focus was not moved, read at the answer with the shared `ui/focusUnmoved.ts`, as the Students, Courses and Course pages do. B1 and B4 use the same helper where the rule is the same.
17. (decided by the change-orchestrator) The focus move to "Send" after a details retry in `ui/AnswerFrame.tsx` is a comment on #700; PR #936 changes that file.
18. (decided by the change-orchestrator) All findings of spec critic round 1 are fixed as proposed, with these choices: no leave guard while the not-found state shows (the typed text is already gone); the parts list's "Try again" is ignored both while the item guard is held and while the page reads the parts list after an items 404; a lesson rename answered while the phone editor view is shown is announced in the hidden status region only and sets no visible status, "shown" being read when the answer arrives; web-content-structure R14 is modified in wording only.
19. (decided by the change-orchestrator) One PR, no split.
20. (decided by the change-orchestrator) web-content-structure R11-S15 has a run for a disabled focused element, which counts as not moved (design decision 2).
21. (decided by the change-orchestrator) The three existing assertions of point D changed exactly as design.md lists. The scenario web-content-items/R3-S20 states the new text and no assertion is dropped; a fresh reviewer checks that test diff.
22. (decided by the change-orchestrator) Code review round 1: the focus and dialog gaps in the retries, the ignored list retry and `load()` are fixed here, with new runs of R12-S11, R12-S12 and R20-S30. Moved out: a late create or save answer after not-found (#962), editor focus when the window crosses 64rem (#963, also on main), space around a wrapped lesson name (comment on #946).

### Where every point of #568 ends

The PR closes #568.

- Body items 1-7: merged in PR #854. Left from item 7: one `design-code.md` line, a comment on #816 (the engineer makes design-code edits).
- A (4 points): comment on #947.
- B first (B1), second (B2), fourth (B4): here. B third (B3, F19): dropped, not a defect: the reload's own error is shown and no scenario asks to clear the older message. B fifth (B5): #955.
- 2026-12-13 #137: `showGone` (C1): here. `openItemGone` busy (C2): dropped, unreachable (the dialog opens only while no request runs and the modal blocks the page).
- 2026-12-13 delete dialog text (D): here.
- PR #658: B5 (E), B3 second half (F), F4: here. F3: no change (6). F2 (H): here. Rename then Cancel: dropped (13).
- PR #667: bug hunt F2 a (I): #954. Code gate F3 (J): #953. Code gate F4 (K): here.
- PR #687 F6 (D30/D32): already fixed by 905caa91.
- PR #725 F1 (M): #957, with a comment on #900 pointing there.
- PR #924 F3 (N): here.
- PR #936 F3 (O): #956.

R (retry focus) is not a point of #568; it is added by decision 16.

## Why

Issue #568 collects leftovers of the course and lesson page changes. On the lesson page some of them lose typed text, take focus from a control the teacher chose or leave it on `<body>`, or leave a dialog or a wrong text behind after a failed or late request.

## What Changes

- K: a part rename answered 404 keeps the unsaved title and text of the open item in the gone state.
- B1, R: a part move, a part found gone and the three "Try again" buttons no longer take focus from a control the teacher moved to.
- B4: a part found gone on its first items load leaves focus on a part head, not on `<body>`.
- B2: the parts list's "Try again" is ignored while an item request runs or the parts list is read after an items 404.
- C1, H: the lesson not-found state closes the item dialogs and the lesson dialogs, ignores a late item delete answer and holds no leave guard.
- N: no "no parts" text beside the parts list load error.
- E: choosing or creating an item from 64rem keeps the titles of the history entry.
- F: a lesson rename finished in the phone editor view is announced.
- F4: a wrapped part name in the tree has space above and below.
- D: the item delete dialog shows the translated text of the error's code.

## Out of scope

- The points that end elsewhere (list above).
- Edits of `.agents/design/`.
- New copy, i18n keys, tokens or components.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-content-structure`: R9, R11, R12, R14, R19, R20. New scenarios R9-S43, R11-S15, R12-S10, R12-S11, R12-S12, R19-S20, R20-S30, R20-S31; edited R9-S5, R11-S5, R11-S10, R20-S27. R11's text is shortened under 500 characters (no behaviour change) and R11 and R12 gain the focus sentence; R12 also the load-alert sentence. R14 changes in wording only: R14-S2 no longer calls the delete banner "generic".
- `web-content-items`: R1, R3. New scenario R1-S42; edited R1-S6, R1-S38, R3-S12, R3-S20, R3-S22.

## Impact

- `frontend/src/pages/LessonPage.tsx`, `frontend/src/pages/ItemDialogs.tsx`, `frontend/src/ui/LessonTree.module.css`.
- Tests: `LessonPage.test.tsx`, `LessonPageActions.test.tsx`, `ItemDialogs.test.tsx`, `frontend/e2e/lessonMarks.spec.ts`, and one assertion of `frontend/e2e/items.spec.ts` (R3-S20).
- No backend, API, dependency or database change.
- Overlap: PR #940 (`items.spec.ts`, `ItemPicker`), #932 (web-content-items R2 and R7; also `items` i18n and editor files), #935 (rail, menu, web-client), #936 (student lesson page): no shared requirement. The only shared file is `items.spec.ts` (one assertion).

## Research conclusions

One angle: the state, root cause and smallest fix of each point of #568 (`frontend-researcher-1.md` under `.agents/reports/ui-lesson-page-leftovers/`). Read from code and specs, nothing reproduced in a browser. The points of this change are present; the fixes are small and local to the lesson page. R was added later (decision 16).
