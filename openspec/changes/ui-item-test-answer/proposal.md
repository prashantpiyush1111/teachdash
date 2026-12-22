# The student sends a test answer and sees the result

## Clarifications

Unattended run (orchestrator mode): the engineer delegated every gate and question of #533 to the main agent. Every decision below is "decided by the main agent on the engineer's delegation". Sources: the issue #533, `.agents/reports/ui-item-test-answer/clarify.md` (the research A1 and A2 and the decisions T1 to T13, whose ids are used here) and `.agents/reports/ui-item-test-answer/frontend-researcher-1.md` (the UI research; its question ids Q1 to Q9 are answered by the decisions below). The change follows its siblings #531 (`ui-item-dropdown-answer`, "#531 D<n>") and #532 (`ui-item-matching-answer`), both merged. The Russian copy in this change is a draft the engineer has not read.

**Depends on #825 (PR #845).** PR #845 (`ui-answer-result-rows`, open) moves the result rows and the unit messages into `frontend/src/ui/ResultRows.tsx`, `frontend/src/ui/UnitMessages.tsx` and `frontend/src/items/resultUnits.ts`, and makes the frame draw no `AnswerResult` for a changed item. This change is written to that contract. The code phase starts only after PR #845 is merged into `main` and `main` is merged into this branch with a plain merge (no rebase, no force-push); if #845 is not merged by then, the code orchestrator waits or returns BLOCKED.

### Engineer must look

- **T1 The #845 contract, not a third copy of the row CSS (departs from the twins, which copied the CSS).** Options: (A) write to #845's contract and start the code phase after #845 is merged into `main` and into this branch; (B) merge #845's unmerged branch now; (C) copy the row and message CSS into `items/test/entry.module.css` a third time. Choice: (A). Reason: no third copy, and no dependence on an unmerged branch that may still change. Undo: (C) is additive. With `itemChanged` the frame shows its note and draws no rows (T12).
- **T2 The picks stay index-based; no stable ids (deviates from the issue comment of 2026-12-16, bug hunt of PR #748, F3).** Options: (a) the controlled student mode is index-based (`answer` is the only state, the student's content is read-only, marks pair by index) and the uncontrolled preview keeps its index-keyed picks (web-item-test R3-S8, R4-S1); (b) key the preview picks by text; (c) ids in `project` and an Editor change. Choice: (a). Reason: neither the payload nor the student projection carries ids, (b) is fragile with repeated texts and breaks R3-S8, (c) widens the change into the editor. The preview pick shift stays as the agreed uncontrolled contract. Undo: additive (ids later). Follow-up: the point is commented on issue #753 (the question-list shell, which owns the editor's local ids): https://github.com/teachdash-org/teachdash/issues/753#issuecomment-7951098287.
- **T3 No "Clear choice" button (scope; the researcher recommended one).** A native radio cannot be unchecked, and a single-choice question may have no correct option (the backend refuses only more than one). Options: (a) a "Clear choice" button per radio question; (b) none. Choice: (b): the issue asks for none and it is the smaller change. A student who picked an option of a no-correct single-choice question cannot reach the right answer until a reload (design.md Risks). Undo: additive.
- **T4 MODIFIED requirements (as #531 D1).** web-item-test R1 (only the R1-S1 line: the entry has an `AnswerResult`, no `answerBody`, no `check`), R3 (the R3-S8 last AND: "the controlled props are ignored until #533" becomes the controlled mode of R5; the requirement text gains "with it, it is controlled"; the scenario title is kept because `openspec validate` matches a scenario by name) and R4 (the text "Until the answer issue (#533) ... no Send button" and R4-S6, which keeps its id and old title and is rewritten so that a student on the lesson page gets the answer form with one "Send"; the preview boxes and the lesson preview page stay local, R4-S5 is unchanged). Options: modify, or leave the statements contradicting the code. Choice: modify. Existing tests that change (run decisions of the code phase, checked by a fresh test-diff `reviewer`): `frontend/src/items/test/entry.test.tsx` (R1-S1 and the ignored-props test) and `frontend/src/items/test/StudentPage.test.tsx` (R4-S6). Undo: drop the deltas.

### Routine

- **T5 No `check` hook.** Send is always possible: the View cannot form a body the backend refuses. The View reports `[]`, never null, for an unanswered question (null is always wrong, `[]` is right for a question with no correct option). On mount, and when the question count changes, it reports the fitted value (`[[], ...]`, out-of-range indexes and extra single-choice picks dropped) only when `answer` does not already fit (the dropdown's `fitted` pattern), so the first Send never posts `{answer: undefined}`.
- **T6 Body.** The default body `{answer: value}` with no `answerBody`; the value is `number[][]` by question index, the picks of a question in ascending option order (sorted on report). The indexes are those of the stored option order, which the student's content keeps.
- **T7 A 400 at `answer[i]`.** `aria-invalid="true"`, `tabindex="-1"` and `aria-describedby` (hint and message) on the question's `<fieldset>`, so the frame's focus on the first `[aria-invalid="true"]` lands on the group; the message stands under the options through `UnitMessages`. INVALID_TYPE, INVALID_FORMAT and a code with no `fieldErrors` text read "This answer is not valid. Reload the lesson and answer this question again." (ru draft); other codes show their `fieldErrors` text. A 400 at `answer` is the frame's item-changed banner (web-student-content). ARIA note: `aria-invalid` on a `group` is outside ARIA 1.2's supported roles (as #532 M1 for buttons); the message is reachable through `aria-describedby`; live check with VoiceOver and NVDA. A message clears when that question's picks change (View-local, as #531 D5).
- **T8 How a marked question looks.** The message (alert icon, danger text) and the focus ring on the fieldset, no danger border on the option rows (a fieldset has no edge, and a border would clash with the checked look). A departure from the "border" wording of `design-code.md#States`, never colour alone.
- **T9 The result rows.** `ResultRows layout="stacked"`, one `ResultRow` per question, label = the question text with no number; "Your answer: <options joined with `Intl.ListFormat` conjunction>" or "No answer"; for a wrong question "Right answer: <correct options joined>", or "Right answer: no option" («Правильный ответ: ни один вариант») for a wrong question with no correct option. A small local helper joins the list (content language, UI language on a `RangeError`).
- **T10 Enter.** Enter on a radio or a checkbox submits the form natively (confirmed in Chromium and WebKit): accepted, no key handler.
- **T11 Copy and disabled.** Keys in `en` and `ru` (design.md "Copy"); busy and held use `<fieldset disabled>`, `ui/Choice` untouched.
- **T12 `itemChanged`.** The frame's note shows and, with #845, the frame draws no rows; the View drops stored indexes that no longer exist. The teacher's results page shows the rows through `AnswerResultItem` with no page change.
- **T13 The issue's "NOT BUILT" note is stale:** the backend of #541 is built (`TestItemType` is answerable and auto-checked).

## Research

A1 `researcher`: the backend contract of #541 on `main`, the test entry and View, the frame hook, stable ids, the MODIFIED needs and the tests that change. Backend: body `{answer: [[option index] per question]}` into the stored option order (the student projection keeps it, no shuffle, and drops only `correct`); 400 at `answer` (REQUIRED, INVALID_TYPE, TOO_SHORT, TOO_LONG) and at `answer[i]` (INVALID_TYPE, INVALID_FORMAT for an out-of-range or repeated index or two picks of a single-choice question); no `answer[i][j]` path; the result is `correct` or `wrong`; `marks` per question, `acceptedAnswers` the texts of the correct options (`[]` for a question with no correct option); with `itemChanged` both come from the snapshot. A2 `frontend-researcher-1`: the UI of the answer states and the fit to #845, with no new token, radius, shadow or dependency.

## Why

#541 made the test type answerable on the backend and #466 built the student's View (fieldsets of native radios and checkboxes), but a student sees live questions with no Send and no result. #531 and #532 gave the dropdown and matching types the answer flow; this issue gives the test type the same.

## What Changes

- The `test` entry gets a controlled `View` over `number[][]` and an `AnswerResult` (a row per question: icon, the question, "Your answer" and, for a wrong one, "Right answer"). A student on the lesson page now sees the answer form with "Send".
- The rows and messages are drawn with `ui/ResultRows` and `ui/UnitMessages` of PR #845; the entry adds no CSS for them.
- Strings in `en` and `ru` (design.md "Copy"); the existing entry test and student-page test are edited as design.md "Tests" says.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-item-test`: ADDED R5 (the student sends a test answer: the controlled View, the fitted report, no check, busy and held, the 400 per question, the keys) and R6 (the result and the stored answer: the rows, "No answer", the no-correct-option wording, the reload, itemChanged, the teacher's results page); MODIFIED R1 (R1-S1 line), R3 (R3-S8 last AND and the requirement text) and R4 (text and R4-S6).

## Impact

Frontend only: `frontend/src/items/test/entry.tsx` and its CSS module (the fieldset disabled look and the marked fieldset), the `en` and `ru` bundles, Vitest tests, a real-backend Playwright spec, and screenshots. No backend, API, migration, dependency, token or script change (`web-item-test` is already in `FRONTEND_CAPABILITIES`). The frame, the registry type, `ui/ResultRows`, `ui/UnitMessages`, `items/resultUnits.ts` and web-student-content come from PR #845 and are not touched.

## Out of scope

- PR #845 and the shared rows and messages (#825); the frame (`AnswerFrame`) and web-student-content.
- Stable ids for the editor preview picks (T2): commented on #753.
- A "Clear choice" button (T3), and an `itemChanged` prop of `AnswerResultProps`.
- The backend (#541 is built) and any change to the answer API.
- Attempts, live drafts, and the other types.
- Edits to `.agents/design/` and to the gap-fill, dropdown and matching code or tests.
