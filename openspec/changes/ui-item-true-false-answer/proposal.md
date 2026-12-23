# The student sends a true-false answer and sees the result

## Clarifications

Unattended run (orchestrator mode): the engineer delegated every gate and question of #536 to the main agent. Every decision below is "decided by the main agent on the engineer's delegation". Sources: the issue #536 (its "NOT BUILT on main" line is stale: the backend #541 is merged), `.agents/reports/ui-item-true-false-answer/clarify.md` (the research and the decisions D1 to D15, whose ids are used here) and `.agents/reports/ui-item-true-false-answer/frontend-researcher-1.md` (the UI research; its question ids Q1 to Q9 are answered by the decisions below). The change follows its siblings #531 (`ui-item-dropdown-answer`), #532 (`ui-item-matching-answer`) and #533 (`ui-item-test-answer`), all merged; the shared rows and messages (`ui/ResultRows`, `ui/UnitMessages`, `items/resultUnits.ts`) and the frame's `check` hook are on `main`. The Russian copy in this change is a draft the engineer has not read.

### Engineer must look

- **D1 Every unanswered statement is marked, not only the first (deviates from the issue's "the first without one gets 'Choose an answer' and focus").** Options: (a) every unanswered statement gets "Choose an answer." and focus goes to the first (the frame's unit focus); (b) only the first. Choice: (a), as the merged matching and dropdown siblings. Undo: a one-line filter in `check` to the first index. Scenarios: web-item-true-false R5-S4, R5-S5.
- **D2 The existing tests of the modified scenarios change with them.** `frontend/src/items/true-false/entry.test.tsx` R1-S1 (the entry now has an `AnswerResult` and a `check`) and R4-S6 (the controlled props now work), `frontend/src/items/true-false/StudentPage.test.tsx` R4-S10 (a "Send" button now exists; a pick alone still sends nothing) and `frontend/e2e/itemTrueFalse.spec.ts` R4-S10. They follow the MODIFIED scenarios, nothing is weakened; a fresh `reviewer` checks the test diff in the code phase (tasks 5.3). Undo: revert the test hunks with the spec delta.

### Routine

- **D3 Copy.** `REQUIRED` reads "Choose an answer." / «Выберите ответ.»; any code at `answer[i]` from a 400 (INVALID_TYPE, INVALID_FORMAT, unknown) reads "This answer is no longer available. Reload the lesson and choose again." / «Этот ответ больше недоступен. Загрузите урок заново и выберите ответ снова.» The client `check` returns only `REQUIRED`; a 400 at `answer` stays the frame's "Reload" banner (web-student-content R4-S11). Undo: copy only.
- **D4 `aria-invalid`, `tabindex="-1"` and `aria-describedby` sit on the statement's `<fieldset>` while marked** (its legend is the statement). `aria-invalid` on a group is outside ARIA 1.2's supported roles; the message is reachable through `aria-describedby` (live check). Undo: move to the first radio.
- **D5 Message only, no danger border on the boxes** (a fieldset has no edge, and a border would clash with the checked look): a stated departure from the "an input gets a danger border" wording of `design-code.md#States`, as #533 T8. Never colour alone (icon and text). Undo: add the border class.
- **D6 Result rows.** `ResultRows layout="stacked"` named "Result per statement" / «Результат по утверждениям»; one row per statement whatever the item result is; label = the statement text (content `lang`, no number); "Your answer: <word>" or "No answer"; "Right answer: <word>" only on a wrong mark. Undo: copy and layout only.
- **D7 No "Clear choice" button.** Every statement has a right answer, so a pick can always be changed to another; the #533 button was needed because a question may have no correct option. Undo: add the button as the test twin.
- **D8 `<fieldset disabled>` while busy and held.** Undo: per-radio `disabled`.
- **D9 Values are shown as the existing words** `items.trueFalse.answer.true|false|notStated` (ru keeps the capital after the colon: «Ваш ответ: Верно»); a code that is none of the three shows no answer line, never the raw code. Display only: the backend `marks` decide right or wrong. Undo: a second key set.
- **D10 Enter on a radio submits natively;** no key handler (confirmed for radios in #533). An incomplete answer is refused by `check` with no request.
- **D11 A stored `not-stated` while "Allow “not stated”" is now off is fitted to `null`** (the View's existing rule for a pick that is no longer offered); `check` then refuses it with "Choose an answer." Undo: keep and show it.
- **D12 The editor preview and the lesson preview page stay local** (no `onAnswer`); web-item-true-false R4-S1 to R4-S5 and R4-S7 to R4-S9 are unchanged.
- **D13 The View reports the fitted null-filled array on mount** when the stored answer does not fit (the dropdown's `fitted` pattern), so a first Send never posts `{answer: undefined}`; `AnswerResult` renders `null` when `answer`, `marks` or `acceptedAnswers` do not line up with the statements (only a corrupt payload can do that).
- **D14 No requirement outside `web-item-true-false` changes.** The frame's `check` hook is generic (web-student-content R4-S18), a 400 at `answer` stays the frame's banner (R4-S11), and the teacher's results page renders the entry's `AnswerResult` generically through `AnswerResultItem` (web-course-students R6 text); true-false is no example in any scenario of `web-course-students`, `web-student-content`, `web-client` or `web-content-items`. So there is no collision with the open deltas of #871 (`web-course-students` R6), #878 (`web-student-content` R4) or the others, and no `web-course-students` change is needed for the teacher's page. Textual overlap only in `registry.ts`, `en.json` and `ru.json`.
- **D15 The titles of R4-S6 and R4-S10 are kept in the MODIFIED delta** ("...and the controlled props are ignored", "Until #536 a student sees the live statements and no Send button"), because `openspec validate` (1.15.0) matches a MODIFIED scenario by its title. They are renamed in the main spec at archive (tasks 6.2).
- **D16 A stale pick on a rewritten statement after an item change is frame-level.** The View shows the stored picks by index as the merged siblings do (R6-S7), so a pick on a statement whose text the teacher rewrote stays; comparing statement text with the snapshot is a frame rule outside this change, commented on issue #699 (decided by the main agent on the engineer's delegation, routine).
- **D17 The R4-S10 test titles take their post-archive name now** (code phase, test-diff reviewer-1 F1): the e2e R4-S10 test is titled "A student sees the answer form of the live statements with one Send button", the name the main spec gets at archive (D15, tasks 6.2), and the Vitest one "A student sees the live statements and the answer form with one Send button, UI language $ui"; the `[web-item-true-false/R4-S10]` prefix is kept, and the delta keeps the old title only for `openspec validate`. Undo: retitle the two tests (decided by the main agent on the engineer's delegation, routine).

## Research

A1 `researcher`: the backend contract of #541 on `main` (`TrueFalseItemType.java`, `ChoiceAnswerBody.java`): body `{answer: [ "true" | "false" | "not-stated" | null per statement ]}` in the stored order; 400 at `answer` (REQUIRED, INVALID_TYPE, TOO_SHORT, TOO_LONG) and at `answer[i]` (INVALID_TYPE for a non-string, INVALID_FORMAT for a string not allowed, `not-stated` only with `allowNotStated`); a `null` element is accepted; the result is `correct` only when every mark is `correct`, else `wrong`, never `unchecked`; `marks` one `correct` or `wrong` per statement (`null` is wrong); `acceptedAnswers` `[[right value]]` per statement; the student's and the teacher's results share the shapes. The frontend today has a View with local picks that ignores the controlled props and no `AnswerResult` or `check`. A2 `frontend-researcher-1`: the UI of the answer states and the fit to the merged rows and messages, with no new token, radius, shadow or dependency.

## Why

#541 made the true-false type answerable on the backend and the student's View exists, but a student sees live statements with no Send and no result. #531, #532 and #533 gave the dropdown, matching and test types the answer flow; this issue gives the true-false type the same.

## What Changes

- The `true-false` entry gets a controlled `View` over `(string | null)[]`, a `check` that marks every unanswered statement, and an `AnswerResult` (a row per statement: icon, the statement, "Your answer" and, for a wrong one, "Right answer"). A student on the lesson page now sees the answer form with "Send".
- The rows and messages are drawn with the merged `ui/ResultRows` and `ui/UnitMessages`; the entry adds no CSS for them, only the fieldset's disabled look.
- Strings in `en` and `ru` (design.md "Copy"); the existing entry tests, student-page test and e2e test named in D2 are edited as design.md "Tests" says.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-item-true-false`: ADDED R5 (the student sends a true-false answer: the controlled View, the fitted report, `check`, busy and held, the 400 per statement, Enter, the phone fit) and R6 (the result and the stored answer: the rows, "No answer", the unknown code, the reload, itemChanged, the teacher's results page); MODIFIED R1 (the R1-S1 line) and R4 (the text, the last AND of R4-S6 and the THEN and AND of R4-S10).

## Impact

Frontend only: `frontend/src/items/true-false/entry.tsx` and `entry.module.css`, the `en` and `ru` bundles, Vitest tests, a real-backend Playwright spec, and screenshots. No backend, API, migration, dependency, token or script change (`web-item-true-false` is already in `FRONTEND_CAPABILITIES`). The frame, the registry type, `ui/ResultRows`, `ui/UnitMessages`, `items/resultUnits.ts`, `ui/Choice` and web-student-content are not touched.

## Out of scope

- The shared rows and messages and the frame; any change to `web-course-students`, `web-student-content`, `web-client` or `web-content-items` (D14).
- "Clear choice" (D7); the preview modes (D12); the editor.
- The backend (#541 is built) and any change to the answer API.
- Attempts, live drafts, and the other types.
- Edits to `.agents/design/` and to the gap-fill, dropdown, matching and test code or tests.
