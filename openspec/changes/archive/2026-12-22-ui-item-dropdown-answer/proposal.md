# The student sends a dropdown answer and sees the result

## Clarifications

Unattended run (orchestrator mode): the engineer delegated every gate and question of #531 to the main agent. Every decision below is "decided by the main agent on the engineer's delegation". "Stop-list kind" marks a departure from the issue's wording or a contract change. Sources: the issue #531, `.agents/reports/ui-item-dropdown-answer/clarify.md` (the questions, the research and the answers) and `.agents/reports/ui-item-dropdown-answer/frontend-researcher-1.md` (the Q ids are the researcher's). The Russian copy in this change is a draft the engineer has not read.

### Engineer must look

- **D2 Where the client check lives [Q1] (stop-list kind: departs from the issue's "this issue adds only the type's answer body and result view").** The issue's own rule (every gap chosen, else a message and focus at the empty gap) needs a check before the send, and `AnswerFrame` has none: Send is always enabled and blanks are sent (web-student-content R4-S4). Options: (a) an optional registry hook `check?(value, content)` returning unit errors by index (or nothing), called by `AnswerFrame.submit` before the send; when it returns errors the frame sends nothing, sets the existing unit errors and uses the existing unit focus (the first `[aria-invalid=true]`); (b) the same hook specified only in web-item-dropdown R5; (c) disable Send until every gap is chosen (no reason given, no focus target). Choice: (a), specified as MODIFIED web-student-content R4 (one sentence in the requirement and the new scenario R4-S18), written generically so the later types (matching, test, true-false and the rest, #532 to #539) add a `check` and their own scenario without modifying R4 again. A type with no `check` behaves exactly as now (Send always enabled, blanks sent): gap fill and its tests do not change. Reason: the siblings need the same check. Undo: the hook is optional; remove it, its sentence and R4-S18, and the dropdown sends blanks as `null` (the backend accepts them).
- **D3 Which empty gaps are marked [Q2] (stop-list kind: departs from the issue's "the first empty gap gets the message").** Options: (a) every empty gap is marked (strong danger border, `aria-invalid`, `aria-describedby` to its message) and has its message line, and focus goes to the first; (b) only the first. Choice: (a). Reason: it avoids repairing one gap at a time and matches how the frame marks a 400 at several units (R4-S10). Undo: a one-line filter in `check`.
- **D4 Message copy [Q3] (stop-list kind: departs from the literal "Choose an option").** The message is "Gap n: choose an option." (Russian «Пропуск n: выберите вариант.»), shown in the block under the text where the twin's unit errors stand, not inside the running text. Reason: the messages are collected under the paragraph and the selects carry no visible number, so the prefix tells them apart. Undo: one i18n key.
- **D1 MODIFIED requirements [O2].** web-item-dropdown R1 (the R1-S1 line "the entry has no `AnswerResult` and no `answerBody`" becomes: it has an `AnswerResult` and a `check`, no `answerBody`) and R4 (the text "Until the answer issue (#531) ... no Send button" and R4-S6, which keeps its id and is rewritten so that a student on the lesson page gets the answer form with Send; the preview boxes and the lesson preview page stay local, R4-S5 is unchanged). R4-S6 keeps its old title because `openspec validate` matches a scenario by its full name; its text says what it now proves. Options: modify, or leave the two statements contradicting the code. Choice: modify. Undo: drop the two deltas.
- **D5 A message clears with the choice [Q4].** A gap's message and invalid state clear as soon as that gap's choice changes (View-local), unlike the twin, which clears only at the next send; the next Send checks everything again. Reason: otherwise a select with a value stays red under "choose an option". Undo: local to the View.
- **D12 Enter in a select (code phase; decided by the main agent on the engineer's delegation).** R5-S2's "Enter in a select does not send the form" failed in Chromium, which submits the form on the keypress of Enter in a closed select. A first fix, an Enter keypress `preventDefault` in `ui/InlineSelect` (commit 3fcee93b), was found by the code-gate review (code-gate-reviewer-1 Q1) to go against `checklist.md` "key handlers only on custom widgets", `accessibility.md` §2.1 and the letter of R3-S6 ("with no key handler of the page"). Options: (1) keep the handler and record the deviation; (2) keep it only for a select inside a form; (3) no key handler: in the controlled answer mode only, the dropdown `View` renders a disabled `<button type="submit" hidden>` as the form's first submit button, so HTML implicit submission (which clicks the default button) does nothing; (4) leave Chromium's submit and reword R5-S2. Choice: (3) was tried first and failed: Chromium skips a disabled default button on Enter in a select and clicks the next submit button, "Send" (desktop-chromium sent the `PUT`). Fallback taken, as decided: (1), the handler of 3fcee93b stays, keydown untouched, so the approved R3-S6 test passes; this deviates from `checklist.md` "key handlers only on custom widgets", `accessibility.md` §2.1 and the letter of R3-S6 ("with no key handler of the page"), whose text is not reworded. Proof: `frontend/e2e/itemDropdownAnswer.spec.ts` on all 3 projects (Enter on a select sends nothing and keeps the picks, typed letters choose, Enter and Space on "Send" send, the item form has one button). Risk: Linux Chromium may open the native list on that keypress, so Enter may not open it there (Space and Alt+Down do); live check L6. Undo: revert the one handler.
- **D7 What a result row shows as "sent" [Q6].** A row shows the option text looked up by index in the current content (as the twin); a null or out-of-range index shows the gap label alone; `AnswerResult` renders nothing when marks, acceptedAnswers or answer do not line up with the current gap count (as the twin, web-student-content R5-S4). No `itemChanged` prop is added to `AnswerResultProps`. The edge case (with `itemChanged` true an index that still exists can point at a reworded or moved option; only the note warns) is written in design.md Risks and will be reported in the PR. Undo: add `itemChanged` to the props and hide the sent text in a changed item.

### Routine

- **D6 A 400 at `answer[i]` [Q5].** INVALID_FORMAT (out of range) and INVALID_TYPE show "Gap n: this option is not valid. Reload the lesson and choose again." (Russian «Пропуск n: этот вариант недопустим. Загрузите урок заново и выберите снова.»); other codes keep "Gap n: <field message>". A 400 at `answer` (wrong length) stays the frame's "item changed" banner with Reload (web-student-content R4-S11, R4-S16). Undo: one key.
- **D8 The right option line [Q7].** "Right answer: <text>" (Russian «Правильный ответ: <text>»), the twin's wording, under the type-owned keys `items.dropdown.result.*`; shown only for wrong gaps (`acceptedAnswers` comes for every gap). Undo: one key.
- **D9 Result CSS [Q8].** The twin's result and message CSS is copied into `frontend/src/items/dropdown/entry.module.css` with the same token values; a follow-up issue (filed by the orchestrator, after a search of the open issues) extracts shared result rows into `src/ui/`. Undo: easy.
- **D10 The rest.** The entry's answer type is `(number | null)[]` (0-based option index in the stored order, null = unchosen) sent with the default body `{answer: value}`, no `answerBody`; the `View` is controlled (`answer`, `onAnswer`, `disabled`, `errors`) and fits a stored answer to the current gap count (extras dropped, missing as null; an index with no option shows "Choose"); without `onAnswer` it keeps its own state (web-item-dropdown R3). `ui/InlineSelect` gains `disabled`, `invalid` and `describedBy` (planned in ui-item-dropdown design D5). The teacher's results page shows the rows through `AnswerResultItem` with no change (R6-S8, `lang` `''`). The itemChanged note keeps the bundle text "The teacher changed this item after your answer." (the issue says "exercise"). The issue's "NOT BUILT on main" note is stale: the backend of #541 is built and archived (answers-choice, 2026-12-13); the contract below is written from the main specs. The Russian copy is a draft the engineer has not read.
- **D11 A `check` whose errors draw no control (spec critique F12).** Decided by the orchestrator in the unattended run, as the option easiest to undo: such errors are the entry's duty, and the frame gets no extra rule (it then shows the generic "could not be sent" banner of web-student-content R4-S17, as R4-S18 says); the other option was a frame rule that suppresses the banner. The dropdown's `check` marks only gaps that draw a select. Undo: add the frame rule later.

## Research

Two angles agreed by the orchestrator (unattended). A1 `researcher`: the answer frame and the gap-fill twin on main (web-student-content R4 and R5, `AnswerFrame`, the registry contract), the dropdown `View` and the backend contract (item-dropdown R3, answers R2 R8 R9: `{answer: [int|null]}`, null accepted and wrong, a wrong length 400 at `answer`, an out-of-range `answer[i]` INVALID_FORMAT, a non-integer INVALID_TYPE, `marks` and `acceptedAnswers` per gap), and the MODIFIED needs (web-item-dropdown R1 and R4; web-student-content R4 only if the check becomes a frame hook, which D2 did). A2 `frontend-researcher-1`: the UI of ten states, copying the twin almost line for line with no new token, radius, shadow or dependency; it found that the frame has no client-check hook (Q1), that `InlineSelect` lacks three props, and that the backend is built. Open PRs: #818 (ui-item-word-box) overlaps only textually in `frontend/src/items/registry.ts` and the i18n json files, no spec overlap.

## Why

#541 made the dropdown answerable on the backend and #464 made the teacher's editor and the view, but a student sees live selects with no Send and no result. #531 is the first type after gap fill to use the answer frame, so its parts that the siblings (#532 to #539) copy are named in design.md and clarify.md.

## What Changes

- The `dropdown` entry gets a controlled `View` over `(number | null)[]`, an `AnswerResult` (a row for every gap: icon, "Gap n", the option sent and, under a wrong gap, "Right answer: <text>") and a `check` (every gap chosen). A student on the lesson page now sees the answer form with "Send".
- `AnswerFrame` calls an entry's optional `check` before a send (web-student-content R4, R4-S18); no other type changes.
- `ui/InlineSelect` gains `disabled`, `invalid` and `describedBy`.
- Strings in `en` and `ru` (design.md "Copy"); the existing entry test and the student-page test are edited as design.md "Tests" says.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-item-dropdown`: ADDED R5 (the student sends a dropdown answer: the controlled View, the check, the 400 per gap, busy) and R6 (the result and the stored answer: the rows, the reload, itemChanged); MODIFIED R1 (R1-S1 line) and R4 (text and R4-S6).
- `web-student-content`: MODIFIED R4 (the optional `check` of an entry; new R4-S18).

## Impact

Frontend only: `frontend/src/items/dropdown/entry.tsx` and its CSS module, `frontend/src/items/registry.ts` (`check?` on the entry), `frontend/src/ui/AnswerFrame.tsx`, `frontend/src/ui/InlineSelect.tsx` and its CSS module, the `en` and `ru` bundles, Vitest tests, a real-backend Playwright spec, and screenshots. No backend, API, migration, dependency, token or script change (`web-item-dropdown` is already in `FRONTEND_CAPABILITIES`).

## Out of scope

- The backend (#541 is built) and any change to the answer API.
- Extracting shared result rows and unit messages into `src/ui/` (a follow-up issue after a search, D9).
- An `itemChanged` prop of `AnswerResultProps`, remapping stored indexes, and old option texts (D7).
- Attempts (#596), live drafts (#590), a reload dropping the in-flight send of another frame (#699), and the other types (#532 to #539).
- Edits to `.agents/design/` and to the gap-fill code or tests.
