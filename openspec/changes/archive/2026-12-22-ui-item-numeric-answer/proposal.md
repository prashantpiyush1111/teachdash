# The student sends a numeric answer and sees the result

## Clarifications

Unattended run (orchestrator mode): the engineer delegated every gate and question of #534 to the main agent. Every decision below is "decided by the main agent on the engineer's delegation". The ids D1 to D14 are the decisions 1 to 14 of `.agents/reports/ui-item-numeric-answer/clarify.md`. Sources: the issue #534 with its comments, `.agents/reports/ui-item-numeric-answer/clarify.md` (the research and the decisions) and `.agents/reports/ui-item-numeric-answer/frontend-researcher-1.md` (the UI research; its design questions are answered by the decisions below, and its visual plan, shot list and live-check items are in design.md "UI design"). The change follows its siblings #531 (`ui-item-dropdown-answer`), #532 (`ui-item-matching-answer`), #539 (`ui-item-word-box-answer`) and #533 (`ui-item-test-answer`, PR #847). The Russian copy in this change is a draft the engineer has not read.

**Dependency.** None open. The shared rows and messages (`frontend/src/ui/ResultRows.tsx`, `frontend/src/ui/UnitMessages.tsx`, `frontend/src/items/resultUnits.ts`) and the frame's optional `check(value, content)` hook are on `main`. No open PR modifies a `web-item-numeric` requirement; PR #857 modifies `web-student-content` R4 (the frame's focus scroll) and this change has no `web-student-content` delta, so there is no clash.

### Engineer must look

- **D1 The three points the issue comments invite to revisit stay as #467 left them (decided by the main agent on the engineer's delegation; the engineer was asked before he left, gave no answer, and the announced default holds).** The number field keeps `inputMode="text"` (the iOS decimal pad has no minus key), the View shows no "comma or dot" hint, and the student field does not convert a comma to a dot (what is typed is what is sent and stored; the bug hunt F2 undo concern does not arise). Options: (a) keep as #467 left them; (b) `inputmode="decimal"`, a hint line, or conversion on input or on submit. Choice: (a). Undo: each of the three is a separate small change. The phone keyboards are in the live check (design.md L3).
- **D7 The client check follows the backend's accepted set, not the editor's pattern (departs from the issue's literal "client check on the same pattern as the editor").** The issue says both "a number the BE accepts" and "the same pattern as the editor, comma accepted", and the two differ: the editor's `ANSWER_PATTERN` is stricter (dot only after conversion, 15 and 10 digit limits). Options: (a) the backend's set: after `trim()` the text matches `-?[0-9]+([.,][0-9]+)?` (ASCII digits, a comma or a dot) and has at most 32 UTF-16 units as typed, with a second message for a text over 32 units; (b) the editor's pattern. Choice: (a): the "number the BE accepts" and "comma accepted" decide, and (b) would block answers the backend accepts. Undo: replace the pattern in one function.
- **D6 A blank field blocks the send (the backend would accept a blank as unanswered and wrong).** The issue's Scope says "Send is possible when every field has a number", so a blank field gets "Enter a number." and focus. Options: (a) block; (b) send a blank as `null` (unanswered). Choice: (a), as the issue says. A stored blank or `null` that comes from elsewhere still reads "No answer" in the result. Undo: one line of the check.
- **D5 The answer is keyed by the stored question index, so an answer cannot move to another question (implements D2; modifies web-item-numeric R3-S4).** `project` keeps the stored index `at` of each question it keeps and the stored question count `count`; the View, `check` and `AnswerResult` key by `at`; the answer array has length `count`, with `null` in the slot of a question the projection left out. Options: (a) this; (b) key by the content index and rely on the backend's student view, which keeps every question. Choice: (a): it is what D2 asks, nothing visible changes for backend data, and it is easy to undo. The uncontrolled preview ignores `at` and keeps its typed text by projected index (R3-S3 as agreed).
- **D15 Existing tests edited in the code phase (run decision, decided by the main agent on the engineer's delegation; checked by a fresh test-diff `reviewer`, `.agents/reports/ui-item-numeric-answer/reviewer-1.md` and `reviewer-2.md`, no assertion dropped that a scenario still asks for, no THEN weakened).** `entry.test.tsx`: R1-S1 (`AnswerResult` and `check` are functions), R3-S3 (the ignored-props block runs without `onAnswer`; its `onAnswer` not-called assertion is replaced by the controlled last run the modified R3-S3 asks for), R3-S4 (`at` and `count`); `StudentPage.test.tsx` R4-S6 (one form and one Send; test title reworded; the spec title, see D17); `copyRules.test.ts` web-client R15-S5 (the new key `items.numeric.unitErrors.tooLong` added to the NBSP list); `e2e/itemNumeric.spec.ts` R3-S5 (the unit locator gains one `div` for the new row wrapper). Undo: revert the test lines with the code.

### Routine

- **D2 Stable keys (comment on #534, bug hunt F3 of PR #755).** The controlled answer is keyed by the stored question index, not the projected one; see D5 for the mechanism.
- **D3 The issue's "NOT BUILT on main" line is stale:** the backend answers numeric (item-numeric R3, `answerable()` true; #542 is closed). The issue's "mark per unit" is a mark per question for this type.
- **D4 No tests gate (frontend change).**
- **D8 The sent text is the typed text (no trim, no comma-to-dot conversion in the student field),** so a reload shows what was typed.
- **D9 Messages.** One message under the field's row, inset, with no question number: "Enter a number." («Введите число.»); a text over 32 units: "Enter a number of at most 32 characters." («Введите число не длиннее 32 символов.»). A 400 at `answer[i]` with INVALID_FORMAT or INVALID_TYPE reads "Enter a number.", TOO_LONG the 32-character text, any other code its `fieldErrors` text alone, and a code that has none also reads "Enter a number." at its field with no banner (D14); a 400 at `answer` is the frame's banner with "Reload", as in the siblings. A mark and message clear when that field is edited.
- **D10 The result.** `ResultRows layout="stacked"`; a row per question: the mark icon with a hidden word, the question text as the label, "Your answer: <typed> <unit>" («Ваш ответ: …») or "No answer" («Нет ответа»), and on a wrong row only "Right answer: <acceptedAnswers text> <unit>" («Правильный ответ: …»), the backend's text as given with U+00A0 before the unit, the number and the unit in one `lang` span. Marks show in the rows only, not on the fields.
- **D11 Unchanged from #467:** the field keeps the width `--answer-width` (a long number scrolls inside it); `itemChanged` follows the frame (web-student-content): the note, no rows, the fields filled by stored index.
- **D12 Requirements.** `web-item-numeric`: ADDED R5 (the student sends a numeric answer) and R6 (the result and the stored answer); MODIFIED R1 (only the R1-S1 line: the entry has an `AnswerResult` and a `check`), R3 (the requirement text, and R3-S1, R3-S3, R3-S4, R3-S7, R3-S5 in the lines that name #534: the controlled mode, `project` with `at` and `count`) and R4 (the text, and R4-S6, which keeps its old title because `openspec validate` matches a scenario by its full name). No `web-student-content` delta. The existing `entry.test.tsx` and `StudentPage.test.tsx` tests that assert the old behaviour are edited under a run decision of the code phase, with no scenario weakened (design.md "Tests").
- **D13 Decimal separator in a Russian result (decided by the main agent on the engineer's delegation; critic round 2, Q1).** The result shows the backend's `acceptedAnswers` text as given (a dot as the decimal separator, also in `ru`) next to the student's typed text, which may use a comma. Options: (a) keep the backend text; (b) a display-only comma in `ru`; (c) show the student's text with a dot. Choice: (a): easiest to undo, and the frontend never rewrites the backend's answer text (the issue: it reads marks and `acceptedAnswers` as the backend returns them). The PR's live check names it.
- **D14 A code with no text (decided by the main agent on the engineer's delegation; critic round 2, F3).** A 400 at `answer[i]` with a code that has no `fieldErrors` text reads "Enter a number." at the field and shows no banner, so the field is always marked. Options: (a) "Enter a number."; (b) nothing, which would leave the frame to its generic banner. Choice: (a).
- **D16 Code-phase routine choices (run decisions).** The disabled look comes from `InlineAnswerInput` (task 1.3: no CSS); a string stored at the slot of a question `project` left out is replaced by `null` in the fitted array (design decision 3); a blank stored text reads "No answer" (code-gate review F5); the `unit-errors-400.png` shot shows the two message texts from the client check, the real 400 being proven by the R5-S8 Playwright test (task 5.1, Shot list item 8).
- **D17 The stale R4-S6 scenario title (test-diff review F2, `.agents/reports/ui-item-numeric-answer/reviewer-1.md`; run decision).** The title "Until #534 a student sees the live questions and no Send button" no longer matches its own THEN (one form, one Send). openspec 1.15.0 matches the scenarios of a MODIFIED requirement by their full title, so the delta keeps the approved title (a rename in the delta fails `validate` and `archive`; it was tried in the fix round and reverted). Choice: the archive phase, after the sync, renames the title in `openspec/specs/web-item-numeric/spec.md` to "A student sees the live questions in a form with one Send button" (the test's title; the ID and text unchanged; the coverage script matches IDs only), as #867 proposes for web-content-items. Undo: restore the old title line in the main spec.

## Research

`researcher` (contract and spec baseline): the backend body `{answer: [string|null per question]}`, of length equal to the stored question count; 400 at `answer` (REQUIRED, INVALID_TYPE, TOO_SHORT, TOO_LONG) and at `answer[i]` (INVALID_TYPE for a non-string, TOO_LONG over 32 UTF-16 units counted before strip, INVALID_FORMAT when, after strip, the text is not `-?[0-9]+([.,][0-9]+)?` with ASCII digits); a blank or `null` is accepted and marked wrong; the check is `|given - answer| <= tolerance` with a comma read as a dot; `marks` one per question; `acceptedAnswers` one list per question, `["<answer>"]` or `["<answer> ± <tolerance>"]` when the tolerance is not zero, the strings as stored, with no unit (the UI takes the unit from the content). `frontend-researcher-1`: the UI of the answer states; no new token, component, radius, shadow or dependency.

## Why

#542 made the numeric type answerable on the backend and #467 built the student's View (a labelled text input with a unit suffix per question), but a student sees live inputs with no Send and no result. #531, #532, #539 and #533 gave the other types the answer flow; this issue gives the numeric type the same.

## What Changes

- The `numeric` entry gets a controlled `View` over `(string | null)[]` keyed by the stored question index, a `check` (a number the backend accepts, at most 32 UTF-16 units, a blank blocked), and an `AnswerResult` (a row per question: icon, the question, "Your answer" and, for a wrong one, "Right answer" with the unit). A student on the lesson page now sees the answer form with "Send".
- `project` returns the stored index `at` of each question and the stored `count`.
- The rows and messages are drawn with `ui/ResultRows` and `ui/UnitMessages`; the entry adds only the spacing and the marked-field look it needs.
- Strings in `en` and `ru` (design.md "Copy"); the existing entry test and student-page test are edited as design.md "Tests" says.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-item-numeric`: ADDED R5 (the student sends a numeric answer: the controlled View keyed by the stored index, the fitted report, the client check, the messages, the 400 at `answer[i]`, busy and held, the frame's banners) and R6 (the result and the stored answer: the rows, "No answer", the reload, `itemChanged`, the teacher's results page); MODIFIED R1 (the R1-S1 line), R3 (the text, R3-S1, R3-S3, R3-S4, R3-S5, R3-S7) and R4 (the text and R4-S6).

## Impact

Frontend only: `frontend/src/items/numeric/entry.tsx` and its CSS module, the `en` and `ru` bundles, Vitest tests, a real-backend Playwright spec, and screenshots. No backend, API, migration, dependency, token or script change (`web-item-numeric` is already in `FRONTEND_CAPABILITIES`). The frame, the registry type, `ui/ResultRows`, `ui/UnitMessages`, `ui/InlineAnswerInput`, `items/resultUnits.ts` and web-student-content are not touched.

## Out of scope

- The frame (`AnswerFrame`) and web-student-content; the shared rows and messages.
- The three points of D1 (keyboard, hint, conversion), which stay as #467 left them.
- Marks on the fields after a result (rows only); a stable-id scheme for the editor preview (the preview keeps its typed text by projected index, as R3-S3 and R4-S1 say).
- The backend (#542 is built) and any change to the answer API.
- `fieldErrors.REQUIRED` "Please fill this in." (its tone is a separate matter, already covered by the comment on #559); the other types and attempts.
- Edits to `.agents/design/` and to the gap-fill, dropdown, matching, word-box and test code or tests.
