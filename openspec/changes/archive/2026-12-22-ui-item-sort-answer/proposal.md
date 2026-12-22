# The student sends a sort answer and sees the result

## Clarifications

Unattended run. Source: the issue #538 and its comment, `.agents/reports/ui-item-sort-answer/clarify.md` and `.agents/reports/ui-item-sort-answer/frontend-researcher-1.md`. The engineer took no decision beyond the issue except: follow the twins (the dropdown, matching and word-box answer changes, and the shared result rows). The Russian copy is a draft the engineer has not read. `answer[i]` is a COLUMN, never a word.

### Engineer must look: deviations from the issue text

1. **Q1, which loose words are marked** (decided by the main agent on the engineer's delegation). Every loose word gets the danger border, ONE shared message "Put this word in a column." stands under the bank, and focus goes to the first. The issue says the first loose word gets the message. Reason: equal undo cost, and the twins and #537 mark every incomplete unit. Alternative: only the first. "This word" is inexact when several are marked.
2. **Q2, where a 400 at `answer[i]` is shown** (decided by the main agent on the engineer's delegation). At the column group (`role="group"`, `tabindex="-1"`, `aria-invalid`, danger border, message below), with "These words are not valid here. Reload the lesson and place the words again." The issue says "at the word". Reason: #537 decision 1; the backend names the column, not a word.

### Other decisions

3. **Q3, result rows** (decided by the main agent on the engineer's delegation): a flat list, one row per placed word in the answer's order, `line` layout, `ResultRows` unchanged. Reason: routine; a change to `stacked` is one prop.
4. **Message text** (following #537): the issue's literal, with a full stop as the twins' messages.
5. **Own 400 text** (following #537) only for `INVALID_FORMAT`, `INVALID_TYPE` and codes with no text; other codes show `fieldErrors.<code>`.
6. **Shared rows** (following #537): no change to `ResultRows` or `ResultRow`.
7. **Scroll** (following #537): a focus move after a pointer press never scrolls; one after a key press does as the browser does.
8. **Controlled View** (following the twin): no rows for a changed item, controls disabled while sending or held, editing stays open after a result. Reason: the frame's contract.
9. **No row for an unplaced word** (decided by the orchestrator): the backend gives it no mark.
10. **Pick kept while disabled** (decided by the orchestrator): easiest to undo.
11. **Clearing** (decided by the orchestrator, as the word box): a word's mark clears when it is placed, a column's when its list changes; no re-mark before the next Send.
12. **Removed column** (decided by the orchestrator): the existing title heuristic is kept in controlled mode. Reason: the View has no column identity; easiest to undo.
13. **`readSort` in `frontend/e2e/itemSort.spec.ts`** (run decision of the orchestrator; a change to an existing test helper that design.md "Tests" does not name): the helper finds the columns grid as the View's third child and the columns as the groups inside it. Reason: the column and its message share one grid cell (design.md decision 8), so a group's parent is no longer the grid. Locators only, no assertion changed.
14. **The View's own layout read is dropped** (run decision of the orchestrator): #835 landed on `main` during the code phase and removed the same workaround from matching and the word box, because the answer frame now does it. The sort View follows (design.md decision 9).

## Research

Two angles. A1 `researcher` (contract, frame, specs): body `{answer: [[word...]|null per stored column]}`; a 400 at `answer[i]` names column `i` (`INVALID_TYPE`, `INVALID_FORMAT`), at `answer` it is the frame's banner; `marks` and `acceptedAnswers` list the placed words only; no frame, registry, `ResultRows` or backend change; R1, R3 and R4 of web-item-sort must be modified; no open PR modifies the capability. A2 `frontend-researcher-1` (UI): everything follows the twins, with no new token, component or dependency; dark mode is out of scope.

## Why

The backend takes sort answers (`item-sort` R3), but a student sees a live View with no "Send" and no result. #538 adds both with the existing answer frame.

## What Changes

- The `sort` entry gets a controlled `View` over `string[][]`, a `check` (every word in a column) and an `AnswerResult` (a row per placed word). A student on the lesson page sees the answer form with "Send".
- New strings in `en` and `ru` under `items.sort` (design.md "Copy").
- Two scenario titles that become false are corrected (design.md "Scenario titles").

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-item-sort`: ADDED R5 (the student sends a sort answer) and R6 (the result and the stored answer); MODIFIED R1 (R1-S1), R3 (text, R3-S14) and R4 (text, R4-S5).

## Impact

Frontend only: `frontend/src/items/sort/`, the `en` and `ru` bundles, Vitest tests, a real-backend Playwright spec, edits to existing tests, screenshots. No backend, API, migration, dependency, token, registry, frame or `ResultRows` change. `web-item-sort` is already in `FRONTEND_CAPABILITIES`.

## Out of scope

- The backend and the answer API.
- web-student-content, the other item types, tokens, dependencies, dark mode.
- Fixing the lost focus scroll of the frame in WebKit (#835).
