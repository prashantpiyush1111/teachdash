# The student sends a test answer and sees the result

## Clarifications

Unattended run (orchestrator mode): the engineer delegated every gate and question of #533 to the main agent. Every decision below is "decided by the main agent on the engineer's delegation". Sources: the issue #533, `.agents/reports/ui-item-test-answer/clarify.md` (the research A1 and A2 and the decisions T1 to T13, whose ids are used here) and `.agents/reports/ui-item-test-answer/frontend-researcher-1.md` (the UI research; its question ids Q1 to Q9 are answered by the decisions below). The change follows its siblings #531 (`ui-item-dropdown-answer`, "#531 D<n>") and #532 (`ui-item-matching-answer`), both merged. The Russian copy in this change is a draft the engineer has not read.

**Depends on #825 (PR #845).** PR #845 (`ui-answer-result-rows`, open) moves the result rows and the unit messages into `frontend/src/ui/ResultRows.tsx`, `frontend/src/ui/UnitMessages.tsx` and `frontend/src/items/resultUnits.ts`, and makes the frame draw no `AnswerResult` for a changed item. This change is written to that contract. The code phase starts only after PR #845 is merged into `main` and `main` is merged into this branch with a plain merge (no rebase, no force-push); if #845 is not merged by then, the code orchestrator waits or returns BLOCKED.

### Engineer must look

- **T1 The #845 contract, not a third copy of the row CSS (departs from the twins, which copied the CSS).** Options: (A) write to #845's contract and start the code phase after #845 is merged into `main` and into this branch; (B) merge #845's unmerged branch now; (C) copy the row and message CSS into `items/test/entry.module.css` a third time. Choice: (A). Reason: no third copy, and no dependence on an unmerged branch that may still change. Undo: (C) is additive. With `itemChanged` the frame shows its note and draws no rows (T12).
- **T2 The picks stay index-based; no stable ids (deviates from the issue comment of 2026-12-16, bug hunt of PR #748, F3).** Options: (a) the controlled student mode is index-based (`answer` is the only state, the student's content is read-only, marks pair by index) and the uncontrolled preview keeps its index-keyed picks (web-item-test R3-S8, R4-S1); (b) key the preview picks by text; (c) ids in `project` and an Editor change. Choice: (a). Reason: neither the payload nor the student projection carries ids, (b) is fragile with repeated texts and breaks R3-S8, (c) widens the change into the editor. The preview pick shift stays as the agreed uncontrolled contract. Undo: additive (ids later). Follow-up: the point is commented on issue #753 (the question-list shell, which owns the editor's local ids): https://github.com/teachdash-org/teachdash/issues/753#issuecomment-7951098287.
- **T3 A "Clear choice" button per single-choice question, in the answer form only (revised after spec critique round 1, F1 and Q1; the issue asks for none).** A native radio cannot be unchecked, a single-choice question may have no correct option (the backend refuses only more than one), and a sent pick is stored and restored on a reload, so a student who sent a pick of such a question could never be right. Options: (a) a muted word button "Clear choice" («Сбросить выбор») per single-choice question, only in the answer form (the View has `onAnswer`), natively `disabled` while nothing is picked and while busy or held; a press reports `[]` for that question and moves focus to its first radio; the preview modes stay unchanged; (b) none, accept the dead end. Choice: (a), a gap of the code this PR adds, fixed in the PR. Undo: remove the button. Scenario: web-item-test R5-S10; the shot `clear-choice.png` and the live-check items are in design.md.
- **T8 How a marked question looks (departs from `design-code.md#States`; moved here after F6).** The message (alert icon, danger text) under the options and focus on the fieldset, no danger border on the option rows (a fieldset has no edge, and a border would clash with the checked look); the departure from the "an input gets a danger border" wording of `design-code.md#States` is the engineer's to see, as #532 M1 was for a button. Never colour alone. The focus ring is not a cue and is not asserted: `:focus-visible` shows no ring on a script focus after a mouse press (F3). Undo: add a border later.
- **T4 MODIFIED requirements (as #531 D1).** web-item-test R1 (only the R1-S1 line: the entry has an `AnswerResult`, no `answerBody`, no `check`), R3 (the R3-S8 last AND: "the controlled props are ignored until #533" becomes the controlled mode of R5; the requirement text gains "with it, it is controlled"; the scenario title is kept because `openspec validate` matches a scenario by name) and R4 (the text "Until the answer issue (#533) ... no Send button" and R4-S6, which keeps its id and old title and is rewritten so that a student on the lesson page gets the answer form with one "Send"; the preview boxes and the lesson preview page stay local, R4-S5 is unchanged). Options: modify, or leave the statements contradicting the code. Choice: modify. Existing tests that change (run decisions of the code phase, checked by a fresh test-diff `reviewer`): `frontend/src/items/test/entry.test.tsx` (R1-S1 and the ignored-props test) and `frontend/src/items/test/StudentPage.test.tsx` (R4-S6). Undo: drop the deltas.

### Routine

- **T5 No `check` hook.** Send is always possible: the View cannot form a body the backend refuses. The View reports `[]`, never null, for an unanswered question (null is always wrong, `[]` is right for a question with no correct option). On mount, and when the question count changes, it reports the fitted value (`[[], ...]`, out-of-range indexes and extra single-choice picks dropped) only when `answer` does not already fit (the dropdown's `fitted` pattern), so the first Send never posts `{answer: undefined}`.
- **T6 Body.** The default body `{answer: value}` with no `answerBody`; the value is `number[][]` by question index, the picks of a question in ascending option order (sorted on report). The indexes are those of the stored option order, which the student's content keeps.
- **T7 A 400 at `answer[i]`.** `aria-invalid="true"`, `tabindex="-1"` and `aria-describedby` (hint and message) on the question's `<fieldset>`, so the frame's focus on the first `[aria-invalid="true"]` lands on the group; the message stands under the options through `UnitMessages`. Every code at `answer[i]` reads "This answer is not valid. Reload the lesson and answer this question again." (ru draft); the backend gives only INVALID_TYPE and INVALID_FORMAT there, so there is no per-code branch (F4). A 400 at `answer` is the frame's item-changed banner (web-student-content). ARIA note: `aria-invalid` on a `group` is outside ARIA 1.2's supported roles (as #532 M1 for buttons); the message is reachable through `aria-describedby`; live check with VoiceOver and NVDA. A message clears when that question's picks change (View-local, as #531 D5).
- **T9 The result rows.** `ResultRows layout="stacked"`, one `ResultRow` per question, label = the question text with no number; "Your answer: <options joined with `Intl.ListFormat` conjunction>" or "No answer"; for a wrong question "Right answer: <correct options joined>", or "Right answer: no option" («Правильный ответ: ни один вариант») for a wrong question with no correct option. A small local helper joins the list (content language, UI language on a `RangeError`).
- **T10 Enter.** Enter on a radio or a checkbox submits the form natively (confirmed in Chromium and WebKit): accepted, no key handler.
- **T11 Copy and disabled.** Keys in `en` and `ru` (design.md "Copy"); busy and held use `<fieldset disabled>`, `ui/Choice` untouched.
- **T12 `itemChanged`.** The frame's note shows and, with #845, the frame draws no rows; the View drops stored indexes that no longer exist. The teacher's results page shows the rows through `AnswerResultItem` with no page change.
- **T13 The issue's "NOT BUILT" note is stale:** the backend of #541 is built (`TestItemType` is answerable and auto-checked).

### Spec critique round 1 (`frontend-spec-critic-1.md`, F1 to F8 and Q1)

Each decided by the main agent on the engineer's delegation.

- **F1 / Q1:** T3 is revised (above): the "Clear choice" button, answer form only.
- **F2:** R5-S5 is the real-backend run (one question marked: the teacher switches "Several" off in question 2 only) and R5-S6 is the component run of two marked questions; R5-S9 names how a 400 at several questions is produced (the teacher switches "Several" off in questions 2, 3 and 25 after the load).
- **F3:** the focus ring is not a cue: the scenarios assert that focus is on the marked fieldset and the message, and no ring (design.md "States", shot 3 taken with a mouse press).
- **F4:** every code at `answer[i]` gives the not-valid text (T7); the synthetic TOO_LONG case and the "other codes" branch are dropped.
- **F5:** a question with no valid pick left (every index gone, or a non-integer) reads "No answer" (design.md decision 6, R6-S3).
- **F6:** T8 moved to "Engineer must look".
- **F7:** the rename of web-item-test R4-S6 is not possible: `openspec validate --strict` refuses a MODIFIED scenario whose title differs from main ("omits scenario(s) the current spec still has"), so R4-S6 keeps its old title and its body says the new thing (as the dropdown and matching twins did). The stale "Until #5.." titles of the other specs, web-item-dropdown and web-item-matching included, are a comment on #825: https://github.com/teachdash-org/teachdash/issues/825#issuecomment-7951379267.
- **F8:** tasks.md 0.1 also checks that `AnswerFrame.tsx` draws `AnswerResult` only when `!shown.itemChanged`; else the code orchestrator returns BLOCKED.

### Code phase run decisions (decided by the orchestrator on the engineer's unattended delegation; checked by the test-diff `reviewer` of task 5.3)

- **D1 (Engineer must look, a changed existing test):** `entry.test.tsx` "[web-item-test/R3-S8] Picks are local..." runs its ignored-props block without `onAnswer` (the local mode of the MODIFIED R3-S8), with an `answer` of type `number[][]`; every assertion kept, "no fieldset disabled" and "no button" added; a new controlled block asserts the picks shown are `answer`, `disabled` disables the fieldsets and a press calls `onAnswer` with the whole array.
- **D2 (Engineer must look, a changed existing test):** `entry.test.tsx` R1-S1 asserts `AnswerResult` is a function, no `answerBody` and no `check` (the MODIFIED R1-S1).
- **D3 (Engineer must look, a changed existing test):** `StudentPage.test.tsx` R4-S6, title kept (F7): the "no Send button" assertion is replaced by one form holding all fieldsets and exactly one "Send" inside it; the no-request assertions are kept. `ui/AnswerResultItem.test.tsx` gets `testEntry` in its local registry for the new R6-S9 test; no existing assertion changed.
- **D4 (Routine):** a WebKit layout read on `errors` in the test `View` (as matching has), found by R5-S9 on phone-safari: without it the focused marked fieldset was not scrolled into view.
- **D5 (Routine):** visual-reviewer-1 F2 (the inset message text 5 px left of the option text, in `ui/UnitMessages`, which this PR must not change) is follow-up issue #855.
- **D6 (Engineer must look, an approved scenario reworded):** code-gate-reviewer-1 F7 and F8: web-item-test R5-S1 is reworded to the approved design rule (the View reports the fitted array on mount and on a question-count change, only when `answer` does not already fit), and design.md decision 7, visual plan 8, LC10 and the R6-S9 GIVEN say the teacher's results page passes the course language and has no content language only when the course read failed. No behaviour change.

## Research

A1 `researcher`: the backend contract of #541 on `main`, the test entry and View, the frame hook, stable ids, the MODIFIED needs and the tests that change. Backend: body `{answer: [[option index] per question]}` into the stored option order (the student projection keeps it, no shuffle, and drops only `correct`); 400 at `answer` (REQUIRED, INVALID_TYPE, TOO_SHORT, TOO_LONG) and at `answer[i]` (INVALID_TYPE, INVALID_FORMAT for an out-of-range or repeated index or two picks of a single-choice question); no `answer[i][j]` path; the result is `correct` or `wrong`; `marks` per question, `acceptedAnswers` the texts of the correct options (`[]` for a question with no correct option); with `itemChanged` both come from the snapshot. A2 `frontend-researcher-1`: the UI of the answer states and the fit to #845, with no new token, radius, shadow or dependency.

## Why

#541 made the test type answerable on the backend and #466 built the student's View (fieldsets of native radios and checkboxes), but a student sees live questions with no Send and no result. #531 and #532 gave the dropdown and matching types the answer flow; this issue gives the test type the same.

## What Changes

- The `test` entry gets a controlled `View` over `number[][]` and an `AnswerResult` (a row per question: icon, the question, "Your answer" and, for a wrong one, "Right answer") and a "Clear choice" button under each single-choice question of the answer form. A student on the lesson page now sees the answer form with "Send".
- The rows and messages are drawn with `ui/ResultRows` and `ui/UnitMessages` of PR #845; the entry adds no CSS for them.
- Strings in `en` and `ru` (design.md "Copy"); the existing entry test and student-page test are edited as design.md "Tests" says.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-item-test`: ADDED R5 (the student sends a test answer: the controlled View, the fitted report, no check, busy and held, "Clear choice", the 400 per question, the keys) and R6 (the result and the stored answer: the rows, "No answer", the no-correct-option wording, the reload, itemChanged, the teacher's results page); MODIFIED R1 (R1-S1 line), R3 (R3-S8 last AND and the requirement text) and R4 (text and R4-S6).

## Impact

Frontend only: `frontend/src/items/test/entry.tsx` and its CSS module (the fieldset disabled look, the marked fieldset and "Clear choice"), the `en` and `ru` bundles, Vitest tests, a real-backend Playwright spec, and screenshots. No backend, API, migration, dependency, token or script change (`web-item-test` is already in `FRONTEND_CAPABILITIES`). The frame, the registry type, `ui/ResultRows`, `ui/UnitMessages`, `items/resultUnits.ts` and web-student-content come from PR #845 and are not touched.

## Out of scope

- PR #845 and the shared rows and messages (#825); the frame (`AnswerFrame`) and web-student-content.
- Stable ids for the editor preview picks (T2): commented on #753.
- An `itemChanged` prop of `AnswerResultProps`; "Clear choice" in the preview modes (the editor preview and the lesson preview page stay unchanged).
- The backend (#541 is built) and any change to the answer API.
- Attempts, live drafts, and the other types.
- Edits to `.agents/design/` and to the gap-fill, dropdown and matching code or tests.
