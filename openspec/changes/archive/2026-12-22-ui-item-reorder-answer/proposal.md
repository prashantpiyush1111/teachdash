# The student sends a reorder answer and sees the result

## Clarifications

Unattended run (orchestrator mode): the engineer delegated every gate and question of #537 to the main agent. He added no decision beyond the issue, except the instruction to follow the twins (archives `2026-12-22-ui-item-dropdown-answer` and `2026-12-22-ui-item-matching-answer`) and the shared result rows (`2026-12-22-ui-answer-result-rows`). "Decided by the main agent on the engineer's delegation" marks the answers to the questions Q1 to Q6 (rule: easiest to undo, on equal cost the twins or the recommendation); "run decision, orchestrator" marks the rest. "Stop-list kind" marks a departure from the issue's wording. Sources: the issue #537 with its two comments, `.agents/reports/ui-item-reorder-answer/clarify.md` and `.agents/reports/ui-item-reorder-answer/frontend-researcher-1.md`. The Russian copy is a draft the engineer has not read.

### Engineer must look

- **D1 (Q1) The entry's answer box carries the mark, the message and the focus.** Options: (a) the answer box of the entry is a `role="group"` with `tabindex="-1"`, and when marked it has `aria-invalid="true"`, `aria-describedby` to its message and the strong danger border (no size change), the message below; the frame's existing focus on the first `[aria-invalid="true"]` lands on it; (b) the first unit of the bank, else of the line, carries the attributes. Choice: (a). Reason: one rule for every bank state (full, partly emptied, empty), and Enter after a failed Send cannot place a unit by accident. ARIA 1.2 deprecates `aria-invalid` on this role, as with matching M1; live check LC7. Undo: one render block. Decided by the main agent on the engineer's delegation.
- **D5 (Q5) The row label is always "Exercise n" (also with one entry).** Options: (a) no label with one entry, since the View shows no caption then; `label` becomes optional in the shared `ResultRow`; (b) always the label. Choice: (b). Reason: easiest to undo, no shared change. Undo: one condition and the optional prop. Decided by the main agent on the engineer's delegation.
- **D6 (Q6) Focus after a pointer press never scrolls (stop-list kind: departs from the issue comment's "when the target is already in view").** Options: (a) `preventScroll` after every pointer press (`event.detail > 0`), never after a key press, as web-item-sort R3-S14 and the word box; (b) measure the target and pass `preventScroll` only when it is in view. Choice: (a). Reason: one rule, no measuring, the same as two siblings. An off-screen target stays off screen after a tap. Undo: one condition. Decided by the main agent on the engineer's delegation.
- **D7 Every incomplete entry is marked, focus on the first (stop-list kind: departs from the issue's wording).** Options: (a) every incomplete entry is marked with its message and the first takes focus, as #531 D3 and matching L3; (b) only the first. Choice: (a). A message clears when that entry's line changes (#531 D5, matching L4). Marks stand only in the result rows, not on the View's buttons (matching Q2). "Right answer:" is shown only for a wrong entry; `acceptedAnswers[i]` is one ordered list of units, with no "or" join. Reason: the twins. Undo: a one-line filter in `check`. Run decision, orchestrator.

### Routine

- **D2 (Q2) One message for every mode.** Options: (a) by mode, "Place all the words." / "sentences." / "letters." (ru «Расставьте все слова.» / «предложения» / «буквы»); (b) one string "Place all the parts." («Расставьте все части.»). Choice: (b). Reason: it is the issue's own text and the easiest to undo. Alternative (a) stays open for the engineer. Undo: three keys instead of one. Decided by the main agent on the engineer's delegation.
- **D3 (Q3) The 400 text.** Options: (a) own text also for `TOO_SHORT` and `TOO_LONG`; (b) as the twins: a 400 at `answer[i]` with `INVALID_FORMAT`, `INVALID_TYPE` or a code with no `fieldErrors` text reads "This order is not valid. Reload the lesson and place the parts in order again." (ru «Этот порядок недопустим. Загрузите урок заново и снова расставьте части по порядку.»), other codes show the `fieldErrors.<code>` text. Choice: (b). Undo: one condition. Decided by the main agent on the engineer's delegation. The noun ("the parts", «части») came from critique finding F7 (run decision, orchestrator).
- **D4 (Q4) Sentences in the rows.** Options: (a) a numbered list, with `ResultRows` changing its wrapper; (b) one line per sentence, no numbers, under "Your answer:" and "Right answer:", local to this type; (c) joined by spaces. Choice: (b). Reason: the shared `ResultRows` stays unchanged (the open PRs #847 and #848 use it) and the orders can still be compared. `sent` is rendered inside a `<p>`, so only phrasing content goes into it. Words are joined by spaces and letters with no separator, by the View's own join rule. Undo: one render function. Decided by the main agent on the engineer's delegation.
- **D8 The value.** Options: `string[][]` of placed texts, or slot indexes. Choice: `string[][]`, per entry the placed texts in line order, `[]` or a partial list allowed, sent with the default body `{answer: value}` (no `answerBody`), reported on mount only when the stored value does not already fit (twins L9). A `null` entry of a stored answer is `[]`. Reason: it is the backend contract (item-reorder R4). Undo: inside the entry. Run decision, orchestrator.
- **D9 Slots stay local to the View.** Options: derive slots from the texts on each render, or keep them. Choice: kept while their texts equal `answer[i]`, else derived greedily (each text takes the lowest free slot with that text, unmatched texts dropped); refit when an entry's units change. Reason: equal units then never swap (R3-S7 holds in controlled mode). Undo: inside the View. Run decision, orchestrator.
- **D10 `check` compares multisets.** Options: check the length only, or the texts. Choice: an entry is marked unless its value equals its units as a multiset (matching OR1), so a body the backend refuses is never sent. Undo: narrow `check`. Run decision, orchestrator.
- **D11 MODIFIED requirements.** Options: modify, or leave statements that contradict the code. Choice: modify R1 (R1-S1), R3 (text, R3-S14: the controlled props are ignored only without `onAnswer`; the scroll rule of D6 as R3-S17) and R4 (text, R4-S5). The titles of R3-S14 and R4-S5 are corrected in both the main spec and the delta after the code-gate review (code-gate-reviewer F1), IDs kept, as word-box W6; undo: revert the title lines. R2 is untouched. ADDED: R5 (sending) and R6 (result and stored answer) only. Undo: drop the deltas. Run decision, orchestrator.
- **D12 The View has no layout read of its own.** It was first copied from matching (OR5), and dropped when #835 landed on `main` during the code phase and removed the same workaround from matching and the word box. No change to `AnswerFrame`, the registry, `ResultRows`, the backend, tokens, dependencies or web-student-content. Undo: put the effect back. Run decision, orchestrator.
- **D13 A changed item.** With `itemChanged` the frame on `main` draws no `AnswerResult` (web-student-content R5, ui-answer-result-rows decision 17): the note, the item result line and no rows, and the View holds the units that still exist. The teacher's results page shows the rows through `AnswerResultItem` with no page change, so the rows accept client-projected content and `null` entries. Options: none, this is the behaviour of `main`. Run decision, orchestrator.
- **D14 "At least 2 distinct units"** (issue comment 1) is already in R1-S2 and R4-S2; nothing changes. Run decision, orchestrator.
- **D15 Existing tests that change** are named in design.md "Tests": `items/reorder/entry.test.tsx` R1-S1 and R3-S14, `items/reorder/StudentPage.test.tsx` R4-S5, `frontend/e2e/itemReorder.spec.ts` R4-S5. No assertion is weakened beyond what the MODIFIED text changes. Run decision, orchestrator.
- **D16 A very large item** (near 200 units of 500 characters) gives an answer above the 64 KiB body limit and gets 413. This is the backend's limit, outside this change; follow-up issue #849 (filed after a search found no open issue that covers it). Run decision, orchestrator.

## Research

- A1 `researcher`: the backend contract, the frame, the twins' code, the MODIFIED needs and the overlap with the open PRs #847 and #848. Conclusion: body `{answer: [[unit text] | null per entry]}` in stored order; a `null` entry is accepted and wrong, a partial or empty list is 400; codes at `answer` and `answer[i]`, never `answer[i][j]`; the result is `correct` or `wrong`; `marks` one per entry and `acceptedAnswers[i]` the ordered list of units. No frame, registry or backend change is needed. The open PRs do not touch `web-item-reorder` (only textual conflicts in the `en` and `ru` bundles).
- A2 `frontend-researcher-1`: the UI of the answer states. Conclusion: it follows the twins with no new token or dependency; `.unit` needs a disabled rule; a unit bank has no single control per entry, hence D1. Its questions Q1 to Q6 are D1 to D6.

## Why

The reorder View shows the exercises on the student page (web-item-reorder R4-S5), but a student cannot send an order or see a result, although the backend answers and checks this type (item-reorder R4). This change gives reorder the same answer flow as dropdown and matching.

## What Changes

- The `reorder` entry gets a controlled `View` over `string[][]`, a `check` (every entry holds all of its units) and an `AnswerResult` (one shared result row per entry). A student on the lesson page sees the answer form with "Send".
- A focus move after a pointer press no longer scrolls the page.
- Strings in `en` and `ru` (design.md "Copy"); four existing tests are edited as design.md "Tests" says.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-item-reorder`: ADDED R5 (the student sends a reorder answer) and R6 (the result and the stored answer); MODIFIED R1 (R1-S1), R3 (text, R3-S14, new R3-S17) and R4 (text, R4-S5).

## Impact

Frontend only: `frontend/src/items/reorder/entry.tsx` and its CSS module, the `en` and `ru` bundles, Vitest tests, Playwright specs and screenshots. No backend, API, migration, dependency, token or script change (`web-item-reorder` is already in `FRONTEND_CAPABILITIES`). It uses the frame's `check` hook (web-student-content R4-S18) and `ui/ResultRows` and `ui/UnitMessages` as they are on `main` (PR #845).

## Out of scope

- `AnswerFrame`, the registry, `ResultRows`, `UnitMessages`, web-student-content and the backend.
- The frame's layout read before its focus (#835, done in PR #857).
- The 64 KiB answer limit for a very large item (D16, #849).
- The editor, the previews and the lesson preview page beyond the focus rule of D6.
