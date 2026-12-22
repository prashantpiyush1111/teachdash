## Clarifications

This is an unattended run. Each decision below was decided by the main agent on the engineer's delegation.

1. **D1, shape of the fix.** `AnswerFrame` reads the layout once in its restore effect, right after `if (restore === 0) return`. No `scrollIntoView`. Reason: it would put the unit flush at the edge of the window. Undo: one line.
2. **D2, which workarounds go.** Both: matching and word box (`frontend/src/items/wordBox/entry.tsx`, added on `main` by #539 and not named by #835). Reason: the frame's read makes both copies redundant. Undo: restore the two child effects.
3. **D3, the open PRs #847 and #850.** Each carries one more copy of the workaround. They are not touched, as they are the other developer's; the copies are harmless next to the fix. A note on #835 is posted in the code phase (task 2.2). Undo: nothing to undo.
4. **D4, spec.** One MODIFIED requirement, web-student-content R4, with one added clause in R4-S10 (the focused first invalid input is scrolled into view and not hidden by the tab bar) and its counterpart in R4-S18 (the same for the control focused after a client check). No new requirement or scenario. Reason: `skip_specs` is not allowed for a change of `frontend/src`. Undo: remove the two clauses.
5. **D5, UI design.** None, and no screenshots. Reason: no markup, style, copy or component changes. Undo: nothing to undo.
6. **D6, Linux loop.** It runs in the Playwright Docker image and its results go into the PR Proofs block. No committed script and no dependency. Reason: a one-off repeated run shows more than a test in the suite would. It passes only with no failure at an assertion about the focused marked unit; only matching R5-S8 is shown to detect the bug; D6 is listed in the PR block "Decisions to check" (design.md decision 4). Undo: add a committed loop later.
7. **D7, race in the R5-S8 tests.** Matching's R5-S8 calls `button.focus()` and reads the box of "Send" once, before the scroll lands (1 of 480 runs on unmodified `main`). The test waits with `expect.poll(() => notHidden(button)).toBe(true)` before reading the box; the dropdown R5-S8 gets the same poll, and the word-box R5-S8 already has it. No assertion is removed or weakened. Reason: it is the same WebKit deferral, in the test's own focus call. Undo: revert the test lines.

Research, one angle (`frontend-researcher`): a fix in `AnswerFrame` is right. One layout read at the top of the restore effect, before both `focus()` calls, is enough. The word-box copy of the workaround goes too (#835 names only matching). The open PRs #847 and #850 each add one more copy, harmless with the fix.

## Why

WebKit on Linux sometimes drops the scroll of the answer frame's focus on the first marked unit (#835). The student then sees no error: in the reported case the focused item stayed about 3300 px above the window. Matching and word box each work around it in their own entry; the other answer types have no protection.

## What Changes

- `AnswerFrame` reads the layout before it moves focus after a send, so the focused first invalid input is scrolled into view for every answer type.
- The two per-entry workarounds (matching, word box) are removed.
- web-student-content R4-S10 and R4-S18 say that the focused input is scrolled into view and not hidden by the tab bar.
- The R5-S8 phone tests wait for the scroll of "Send" before they read its box.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-student-content`: R4 (scenarios R4-S10 and R4-S18).

## Impact

- `frontend/src/ui/AnswerFrame.tsx`, `frontend/src/items/matching/entry.tsx`, `frontend/src/items/wordBox/entry.tsx`.
- Tests: `frontend/src/pages/StudentLessonPage.test.tsx`, `frontend/e2e/studentLesson.spec.ts`, `itemMatchingAnswer.spec.ts`, `itemDropdownAnswer.spec.ts`.
- No backend, API, database, dependency or rendered change.

## Out of scope

- The other focus calls of the lesson page (the "Try again" retry, the h1) and `ui/EditorPane.tsx`.
- The flaky tests of #817.
- The entries changed by the open PRs #847 and #850.
