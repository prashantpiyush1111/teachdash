# Proposal

## Clarifications

Unattended run. D1-D8 were decided by the main agent on the engineer's delegation. Source: `.agents/reports/ui-join-panel-error-step/clarify.md`.

1. D1. Q: How does the load error get the same height? Options: (A) the panel passes its existing reserve (the no-link text) whenever there is no link answer yet or none is loaded: loading, load error, retry pending; (B) a reserve that holds both texts; (C) a `min-block-size` on the error state. A: A. No CSS, token, `Panel` or `ErrorWithRetry` change. Reason: B needs a new prop that mirrors the banner CSS and protects against nothing that happens now; C cannot follow text wrapping.
2. D2. Q: Is the blank space under "Try again" acceptable (7px at 1280, 30px at 360 `en`)? Options: (A) yes, content stays top aligned; (B) change the alignment. A: A. Reason: it is the height the panel has before and after the error.
3. D3. Q: The issue names a 7px step; at 360 `en` it is 30px. Fix both? Options: (A) yes; (B) desktop only. A: A. Reason: one cause.
4. D4. Q: Where is the equal height specified and proven? Options: (A) a new scenario `web-teacher-students/R4-S18`, proven by e2e at 1280 and 360 in `en` and `ru`, which also presses "Try again" with a real click; (B) add a line to R4-S10. A: A, R4-S10 stays as it is. Reason: the height is its own checkable behaviour, and only a real browser can prove it.
5. D5. Q: The unit test "A failed load reserves no height" (R4-S15, commit 4155e0b7) asserts the old behaviour. Options: (A) invert its last assertion and move it to R4-S18, dropping no assertion; (B) keep it and fix the height another way. A: A. Reason: it pinned the present behaviour, not a written decision; the proposal of #563 sent the step to #899. Engineer must look. A fresh reviewer checks the test diff in the code phase.
6. D6. Q: How is web-client R31-S11 reworded? Options: (A) keep the title; the first THEN line says the message is in the box that is already there, and the last line loses "like this one,", which was no longer true; (B) also rename the scenario; (C) change nothing. A: A, behaviour unchanged; the test gains assertions for the box already there, and none is dropped or changed. Reason: since #888 the panel keeps one box in all its states; OpenSpec refuses a scenario rename inside a MODIFIED delta, and the issue quotes only the THEN line. Undo: reword it in a later change.
7. D7. Q: A load that ends in a link still grows the panel. Options: (A) out of scope; (B) reserve for it too. A: A. Reason: the height of a link is not known before the answer.
8. D8. Q: Does `design-code.md` need an edit? Options: (A) no; (B) yes. A: A. Reason: its "Data table" text on the reserve stays true.

## Why

On `/teacher/students` the join-link panel gets shorter when its first load fails (7px at 1280, 30px at 360 in `en`), so the table below moves (issue #899). One web-client scenario also still says the panel's box "appears".

## What Changes

- The join-link panel keeps the same height while loading, on a load error, during the retry and with no link.
- web-client R31-S11 is reworded: the message is a status in the box that is already there. No behaviour change.

## Out of scope

- Focus after a retry (#900).
- The panel's height when the load ends in a link.
- Changes to `ErrorWithRetry`, `Panel` or its CSS, tokens, `design-code.md`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-teacher-students`: R4 gets one sentence on the equal panel height and the new scenario R4-S18; R4-S1 to R4-S17 are unchanged.
- `web-client`: R31, wording of scenario R31-S11 only (its first and last THEN lines).

## Impact

- `frontend/src/pages/JoinLinkPanel.tsx`: one condition.
- Tests: `frontend/src/pages/StudentsJoinLink.test.tsx`, `frontend/e2e/studentsJoinLink.spec.ts`.
- No backend, API, dependency or database change.

## Research conclusions

One angle: the panel's heights and the fix (`frontend-researcher-1.md` under `.agents/reports/ui-join-panel-error-step/`). The step comes from the load error not using the panel's reserve. With the reserve kept, loading, load error, retry pending and no link are equal at every width measured (320-1280, `en` and `ru`, simulated in the browser). The error text never took more lines than the no-link text.
