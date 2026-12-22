# The student sends a matching answer and sees the result

## Clarifications

Unattended run (orchestrator mode): the engineer delegated every gate and question of #532 to the main agent. Every decision below is "decided by the main agent on the engineer's delegation". "Stop-list kind" marks a departure from the issue's wording or a contract change. The ids Q1 and Q2 are the spec critic's questions (`.agents/reports/ui-item-matching-answer/frontend-spec-critic-1.md`), OR1 to OR4 are run decisions of the orchestrator. Sources: the issue #532, `.agents/reports/ui-item-matching-answer/clarify.md` (the questions, the research A1 and the answers; the ids M1 to M6 and L1 to L13 are its) and `.agents/reports/ui-item-matching-answer/frontend-researcher-1.md`. The change follows its sibling #531 (`ui-item-dropdown-answer`, PR #824; its decisions are cited as "#531 D<n>"). The Russian copy in this change is a draft the engineer has not read.

**Dependency.** PR #824 (#531) is merged (bc526ec9) and was merged into this branch in fcfa1c11 (a plain merge, no rebase or force-push; PR #818 came with it). This change uses the answer frame's optional `check(value, content)` hook (`frontend/src/ui/AnswerFrame.tsx`, `frontend/src/items/registry.ts`) exactly as web-student-content R4-S18 defines it on `main`; it adds no scenario and no text to web-student-content.

### Engineer must look

- **L3 Every unpaired left item is marked, not only the first (stop-list kind: departs from the issue's "the first unpaired item gets 'Pair this item' and focus").** Options: (a) every unpaired left item is marked and has its message, and focus goes to the first (the frame's existing unit focus); (b) only the first. Choice: (a), as #531 D3. Reason: it avoids repairing one item at a time and matches how the frame marks a 400 at several units (web-student-content R4-S10). Undo: a one-line filter in `check`.
- **Q2 The wrong pairs are marked in the result rows only, not on the View's buttons (stop-list kind: a narrow reading of the issue's "the wrong pairs are marked").** Options: (a) marks in the result rows only (the row's icon and hidden word, and "Right answer" for a wrong one); (b) also mark the wrong left buttons after a result (the View would need the result as an input). Choice: (a). Reason: a mark on a button stays on a pair the student then changes, and it repeats what the rows say (design-code: the result is never shown three times). Undo: additive (the View gets a result input later; the rows stay).
- **M1 How an unpaired left button is marked (ARIA note).** The frame focuses the first `[aria-invalid="true"]` (R4-S18), and the left items are native `<button type="button">`. Choice: (a) `aria-invalid="true"`, `aria-describedby` to its message and the strong danger border (`--border-width-strong`) on the native button; no frame change. ARIA 1.2 deprecates `aria-invalid` on role `button` (a conformance-checker finding, not a runtime failure; `aria-describedby` is allowed and carries the message). Rejected (b): change the frame's focus selector (a second selector such as `[data-invalid]`), which would be a MODIFIED web-student-content R4 again, and the brief of this run uses R4-S18 as it stands. The message must be reachable through `aria-describedby` even if a screen reader ignores `aria-invalid`, and the state is never colour alone: the border weight plus the message text with its alert icon. Live check LC7: VoiceOver and NVDA announce the invalid state, or at least the described message, on focus. Undo: drop the attribute and ask for a frame selector.
- **M2 The message stands under its own left item, with no number (departs from #531 D4).** "Pair this item." (Russian «Выберите пару для этого элемента.») inside the item's list entry. #531 D4 put "Gap n: ..." in one block under the content; here the badges on the buttons are pair numbers, so an "Item n" prefix would clash with "pair n", and a message at its item needs no number. A 400 at `answer[i]` with INVALID_FORMAT, INVALID_TYPE or a code with no `fieldErrors` text reads "This match is not valid. Reload the lesson and pair this item again." (Russian «Эта пара недопустима. Загрузите урок заново и снова выберите пару.»); other codes show the `fieldErrors.<code>` text alone. Undo: one render block and the keys.
- **L1 MODIFIED requirements (as #531 D1).** web-item-matching R1 (only the R1-S1 line "the entry has no `AnswerResult` and no `answerBody`" becomes: it has an `AnswerResult` and a `check`, no `answerBody`) and R4 (the text "Until the answer issue (#532) ... no Send button" and R4-S6, which keeps its id and old title and is rewritten so that a student on the lesson page gets the answer form with Send; the preview boxes and the lesson preview page stay local, R4-S5 is unchanged). R4-S6 keeps its old title because `openspec validate` matches a scenario by its full name. Options: modify, or leave the two statements contradicting the code. Choice: modify. Undo: drop the two deltas.
- **L6 No `itemChanged` prop, and the rows of a changed item (with the critic's Q1).** `AnswerResultProps` gets none (as #531 D7). With `itemChanged` the marks and `acceptedAnswers` come from the snapshot while the left texts and pairs come from the current content, so a row can show a mark made for another pair; only the neutral note above the item line warns. Options: (a) rows when the arrays line up, plus the note, the edge reported in the PR; (b) with `itemChanged` the note and the item line only, no rows; (c) the rows with "Your match" only. Choice: (a). (b) and (c) are not taken: they change the `AnswerResultProps` contract of #824. Undo: add the prop later; follow-up issue #827. The edge is written in design.md Risks R-a.

### Routine

- **M3 Pair numbers after a reload.** The stored pairs are drawn with numbers in left order, dense: the k-th paired left item is pair k, on both items of the pair. The answer carries no creation order, so any other order is invented; with every item paired it is left index + 1. Pairs made later take the lowest free number (web-item-matching R3-S4, unchanged).
- **M4 The result rows.** `<ol aria-label="Result per pair">` («Результат по парам») with one row per left item: the mark icon plus a visually hidden word, the left text in bold, "Your match: <text>" («Ваша пара: ...») or "Not paired" («Без пары») for a null unit, and only for a wrong unit a muted "Right answer: <right>" («Правильный ответ: ...», the wording of #531 D8). The View's buttons get no marks (the student edits pairs after a result, and a mark on a button would stay on a pair that no longer exists).
- **M5 A pending pick at Send and while busy.** It is left as it is (it is not part of the answer, so `check` and the body ignore it). A Send that passes `check` has no pending pick (a matching item has as many right items as left items, so with every left item paired every right item is paired); a pick exists at a Send only when `check` fails, and with `disabled` only in a component test of the View. Every item button is natively disabled while busy or held and keeps its badge (an unpaired one its `aria-pressed`; a paired item has no `aria-pressed`); a left button both pending and marked keeps the accent-subtle fill and gets the danger border.
- **M6 `itemChanged`.** The View drops a stored pair whose right text or left index no longer exists in the current content (the left item shows unpaired, no message until Send). The rows follow #531 D7: they render only when `answer`, `marks` and `acceptedAnswers` line up with the current left count, else the item line alone.
- **L2 The check hook.** Used exactly as web-student-content R4-S18 on `main` defines it; no frame change and no web-student-content delta.
- **L4 A message clears with the pair.** An item's message and invalid state clear as soon as that item's pair changes (View-local, as #531 D5); making an item pending does not clear it. The next Send checks everything again.
- **L5 Own 400 text.** The text of M2 (as #531 D6). A 400 at `answer` (REQUIRED, INVALID_TYPE, TOO_SHORT, TOO_LONG) is the frame's item-changed banner with "Reload" (web-student-content R4-S11, R4-S16).
- **L7 "Right answer:" wording** as #531 D8.
- **L8 Result and message CSS is copied** into `frontend/src/items/matching/entry.module.css` with the same token values until issue #825 extracts shared rows (#825 was commented for matching on 2026-12-22).
- **L9 The rest of the entry.** The answer type is `(string | null)[]` (the right text of each left item by left index, `null` for unpaired), sent with the default body `{answer: value}`, no `answerBody`. The View is controlled (`answer`, `onAnswer`, `disabled`, `errors`) and reports the fitted null-filled array on mount and on a change of the left count, only when the stored answer does not already fit (as the dropdown on `main` does, so a first Send never posts `{answer: undefined}`); without `onAnswer` it keeps its own state (R3 unchanged).
- **L10 No key handler.** The items are native `type="button"`, so Enter does not submit the form.
- **L11 Live regions.** Both stay (the View's on presses, the frame's after the re-read); the View writes nothing when its pairs change from outside (reload, vanished items, the `answer` echo).
- **L12 Result rows** are stacked lines at every width, wrapping anywhere, never clamped.
- **OR1 `check` also marks a stale value (run decision, orchestrator).** `check` marks a unit whose value is `null`, is not a text of `content.right`, or repeats an earlier unit's text (the later unit), with the same "Pair this item." message. Reason: easiest to undo, and it never posts a body that the backend refuses at `answer[i]`. Undo: narrow `check` to `null`.
- **OR2 and OR4 Space after a message (run decisions, orchestrator; OR4 is the total distance below).** `--space-group` is the total distance from the bottom of a message to the top of the next item in its list (it replaces the list's `--space-inline` gap for that item and is not added to it, so a computed-style test asserts that one value); the message stays `--space-inline` below its button. Reason: groups the message with its button without touching the focus ring, and gives one testable value. Undo: one CSS rule. To be verified in the shot.
- **OR3 Result rows are `--space-group` apart (run decision, orchestrator).** The lines inside a row stay tight (at most `--space-adjacent`). Reason: a three-line row needs a clear boundary. Undo: one rule (issue #825 will unify the rows of the types).
- **F15 The teacher's results page (routine).** R6-S8, LC13 and shot 9 stay: the rows are an `AnswerResult` contract that the page consumes, and proof is cheap (as #531 did).
- **OR5 Layout read before the frame's focus (run decision, orchestrator, code phase).** On Linux WebKit the frame's focus on the first marked item, made in the commit that draws the messages, sometimes kept the item out of view (R5-S8 failed in CI run 51000110854). The View reads its root's `offsetHeight` in a layout effect keyed on `errors`, which runs before the frame's, so the focus scrolls. Options: (a) this workaround in the entry; (b) a fix in `AnswerFrame`, which must not change here. Choice: (a). Undo: drop the effect once issue #835 fixes the frame.
- **L13 The rest.** The itemChanged note keeps the bundle text "The teacher changed this item after your answer."; the teacher's results page shows the rows through `AnswerResultItem` with no page change (`lang` may be `''`); the issue's "NOT BUILT" note is stale (the backend #543 is built); the Russian copy is a draft the engineer has not read.

## Research

A1 `researcher`: the matching View on main, the backend contract (item-matching R3, answers R2, R8, R9), the #531 branch (hook, errors, `AnswerResult`) for reuse, `aria-invalid` on buttons and the MODIFIED needs. A2 `frontend-researcher-1`: the UI of the answer states with no new token, radius, shadow or dependency. Backend contract: body `{answer: [right text | null per left item]}` in the left order of the student view; `null` is accepted and marked wrong; a repeated right text is 400 INVALID_FORMAT at the later `answer[i]`, an unknown text INVALID_FORMAT and a non-string INVALID_TYPE at `answer[i]`; at `answer` REQUIRED, INVALID_TYPE, TOO_SHORT, TOO_LONG. The result is `correct` or `wrong`, never unchecked; `marks` one per left item, `acceptedAnswers` `[[its right]]` for every unit; with `itemChanged` both come from the snapshot. PRs #824 and #818 are merged into `main` and into this branch; none modifies `web-item-matching`.

## Why

#543 made matching answerable on the backend and #465 built the student's View (two lists of buttons), but a student sees live lists with no Send and no result. #531 is the first sibling to use the answer frame's `check`; this issue gives matching the same flow.

## What Changes

- The `matching` entry gets a controlled `View` over `(string | null)[]`, an `AnswerResult` (a row for every left item: icon, the left text, "Your match" and, for a wrong one, "Right answer") and a `check` (every left item paired). A student on the lesson page now sees the answer form with "Send".
- Strings in `en` and `ru` (design.md "Copy"); the existing entry test and the student-page test are edited as design.md "Tests" says.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-item-matching`: ADDED R5 (the student sends a matching answer: the controlled View, the check, the marks and messages per left item, the 400 per item, busy) and R6 (the result and the stored answer: the rows, the reload, the pair numbers, itemChanged, the teacher's results page); MODIFIED R1 (R1-S1 line) and R4 (text and R4-S6).

## Impact

Frontend only: `frontend/src/items/matching/entry.tsx` and its CSS module, the `en` and `ru` bundles, Vitest tests, a real-backend Playwright spec, and screenshots. No backend, API, migration, dependency, token or script change (`web-item-matching` is already in `FRONTEND_CAPABILITIES`). The frame (`AnswerFrame`), the registry type and web-student-content come from `main` (PR #824) and are not touched.

## Out of scope

- The answer frame, the registry's `check` hook and web-student-content (PR #824, #531, on `main`).
- The backend (#543 is built) and any change to the answer API.
- Extracting shared result rows and unit messages into `src/ui/` (#825).
- An `itemChanged` prop of `AnswerResultProps` and old pair texts (L6, issue #827).
- Attempts (#596), live drafts (#590), a reload dropping the in-flight send of another frame (#699), the open-answer follow-up #701, and the other types (#533 to #539).
- Edits to `.agents/design/` and to the gap-fill and dropdown code or tests.
