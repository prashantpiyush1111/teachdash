# The student starts an item or a lesson again

## Clarifications

Unattended run (issue #483). Sources: `scripts/flow/issue-brief 483`, `.agents/reports/ui-student-restart/clarify.md` and `.agents/reports/ui-student-restart/frontend-researcher-1.md`. The `en` and `ru` copy (design.md "Copy") is a draft the engineer has not read.

### Decisions of the engineer (his own answer of 2026-12-23, "Всё по рекомендациям", to the main agent's batch)

1. Q: May #483 modify `web-student-content` R4-S13 and its existing tests? A: Yes. A 409 `HOMEWORK_LOCKED` shows the line "This item is in homework you sent" instead of the danger banner "This answer can no longer be changed.", and the answer form is read-only from `locked: true` of the answers entry (today R4-S13 says `locked` "is not read"). The 413, 500 and network banners of R4-S13 stay as they are. Undo: restore the old R4-S13 text and the key `studentLesson.locked`.
2. Q: Is deleting the student's answer, the teacher's verdict and the comment, with no history, a "deleting real data" stop? A: No: it is the design of the restart (the issue, `answers` R15). Undo: not needed.
3. Q: Does the result word change? A: No: it stays "Not correct" / «Неверно»; no existing string or test changes for it.
4. Q: New dependency or token? A: None is expected; the dialog reuses `frontend/src/ui/Dialog.tsx`.

### Decisions of the orchestrator (decided by the main agent's orchestrator on the engineer's delegation, unattended run; each is the recommendation of `frontend-researcher-1` unless marked)

5. D1. The item's "Start again" («Начать заново»): a `muted` word button after the result block, inside the form, shown only when a stored answer is shown and the item is not locked, not held, not busy. Tab order View, Send, Start again (stated in R8; R4-S15 is not modified). Undo: one prop (`secondary`), or a move.
6. D2. "Start the lesson again" («Начать урок заново»): a `muted` button in a footer after the last part (margin-top `--space-section`), shown iff at least one stored answer is unlocked and the answers read did not fail. Undo: a move.
7. D3. The dialog: `Dialog` and `DialogActions` as `UnassignStudentDialog`: "Cancel" («Отмена», secondary, initial focus), then the danger confirm labelled like the trigger, busy "Removing…" («Удаление…»); Cancel and close disabled and Escape stopped while busy; the error is a danger `StatusMessage` inside the dialog with focus kept on the confirm. Chrome's second-Escape close is already guarded by `Dialog.tsx`.
8. D4. Copy under `studentLesson.restart.*` (design.md "Copy"): one "done" message for the lesson always ("Your answers are removed."); the variant "Locked items keep theirs" is not taken (simpler). The button has the accessible name "Start again: <item title>" only when the item has a title. The lesson text does not promise to keep typed, unsent values.
9. D5. Locked state (`locked: true` on the answers entry; absent or false means not locked): the `View` is disabled as in the held state, no "Send" and no "Start again", and one neutral line "This item is in homework you sent" («Этот элемент входит в отправленное домашнее задание») with the info icon in the send row's place; the result block stays. The key `studentLesson.locked` gets the new text (decision 1). A full stop is added only if the i18n copy tests require one (they do not: no full stop). Defined in R8; R4-S13's 409 run points to it.
10. D6. A 409 `HOMEWORK_LOCKED` on a send switches the frame to that state; focus moves to a `tabIndex=-1` wrapper of the line (never `<body>`); a double announcement is accepted.
11. D7. Item restart: 204 resets that frame locally (no re-read, other items keep their typed values), the page's stored map drops the entry (so D2's visibility stays right), focus on that item's "Send", its live region announces "Answer removed. You can answer again."; 409 closes the dialog, locks the frame and puts focus on the line; 404 is the R4-S12 re-read (lesson gone: not-available state, focus on the h1; otherwise the dialog error); 500 or a network failure is the dialog error.
12. D8. Lesson restart: 204 re-reads the lesson and the answers (the frames remount; locked items keep their answers), focus on the h1, a page-level status announces "Your answers are removed."; 404 is the R4-S12 re-read as in D7; 500 or a network failure is the dialog error.
13. D9. A lesson restart while an item send is in flight is not specified (the backend order is safe).
14. D10. Existing tests changed by decision 1: `StudentLessonPage.test.tsx` R4-S13 (the 409 run) and its copy-key test, `e2e/studentLesson.spec.ts` R4-S13, `e2e/answerResultLayout.spec.ts` (the 409 stub of R4-S19). Any other existing test change is a run decision logged later.
15. D11. The e2e test of the locked state uses a real homework: the student answers, the teacher creates a homework with the item (`POST /api/teacher/courses/{c}/students/{s}/homework`), the student sends it (`POST /api/student/homework/{id}/send`).

### Found while writing the spec

16. R4-S19 names a 409 `HOMEWORK_LOCKED` as its way to show a banner; after decision 1 a 409 shows no banner, so the delta changes that one phrase to a 500 (the same banner, the same spacing), the matching change of D10's `answerResultLayout` stub. R4-S15 lists the tab order without "Start again"; R8-S1 and R9-S7 state the full order, and R4-S15 is not modified (its existing test may need the extra Tab step; the code phase logs it as a run decision, with no assertion loosened). Engineer: say if you want R4-S15 modified instead. Undo of the R4-S19 edit: restore the 409 phrase and keep a 409 stub in the e2e test.

17. D12 (decided by the main agent's orchestrator on the engineer's delegation, unattended run; options: (a) modify all nine item-type scenarios, (b) change only tests, (c) keep the old banner for a 409 on a send, against decision 1): MODIFY only `web-item-dropdown` R5, `web-item-matching` R5 and `web-item-free-text` R5 (copied whole from `main`), whose scenarios quote the old banner or say focus stays on "Send" in every run. The six capabilities that cite R4-S13 by reference (sort, word-box, reorder, numeric, test, true-false) stay unmodified (sort and word-box would overlap open PR #932). Their existing tests that assert the old banner for a 409 change to the locked line, as decision 1 requires, and are logged under "Engineer must look". Undo: revert the three deltas and the test edits.
18. D13 (same authority): R4-S19's banner trigger moves from a 409 to a 500 with its e2e stub; the scenario checks the same layout. Logged under "Engineer must look". Undo: restore one phrase and one stub.
19. D14 (same authority): R4-S15's tab order is not modified; R8-S1 and R9-S7 state the full order with "Start again"; the existing R4-S15 e2e test, if it asserts the full order on an answered item, is a logged run decision.

## Research

- `researcher` (code and API, 2026-12-24): the answers read has `locked` on every entry as a boolean, answered items only (`answers` R8, `homework` R6); the backend `AnswerRestartController` answers the item `DELETE` with 204, 409 `HOMEWORK_LOCKED` or 404, and the lesson `DELETE` with 204 (never 409); the frontend has no `DELETE` helper and `listAnswers` drops `locked`; `AnswerFrame.tsx` maps any 409 to the old banner; `StudentLessonPage` `load(true)` re-reads and bumps `generation`, which remounts every frame.
- `frontend-researcher-1` (UI): all design sources read; the visual plan, live-check items and shot list are in design.md "UI design". Only R4-S13 changes; no token and no dependency.
- Scope check: no open PR modifies R4; the unmerged #936 only ADDS R6 and R7 (the result block of a verdict), so R8 and R9 stand on `main` without them.

## Why

A student who answered an item cannot start it again, and a student cannot start a whole lesson again. The backend has the two deletes (`answers` R15); the lesson page has no way to call them. An item in sent homework is locked, and the page tells the student only after a failed send.

## What Changes

- The lesson page gets "Start again" on every answered, unlocked item and "Start the lesson again" after the last part; each opens a confirmation dialog that says what is removed, and confirming calls the delete.
- An item whose answers entry has `locked: true`, and an item whose send or restart gets 409 `HOMEWORK_LOCKED`, becomes read-only with the line "This item is in homework you sent" (replaces the danger banner of R4-S13).
- New strings in `en` and `ru` under `studentLesson.restart`; the text of `studentLesson.locked` changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-student-content`: ADDED R8 (start one item again, the locked state) and R9 (start the lesson again; Russian, phones and keyboard for both); MODIFIED R4 (R4-S13 and, for the banner trigger, R4-S19; copied whole from `main`).
- `web-item-dropdown`: MODIFIED R5 (R5-S7, the 409 run shows the locked state of `web-student-content` R8; copied whole from `main`).
- `web-item-matching`: MODIFIED R5 (R5-S7, the same).
- `web-item-free-text`: MODIFIED R5 (R5-S9, the same; focus is on the line in the 409 run).

## Out of scope

- The result block of a verdict and a comment (R6, R7 of #936) and the voice, photo and other answer types of #485 (R12, R13): they follow on the same capability.
- The sentence about homework in the restart dialog that #580 adds.
- Any backend change: the two endpoints, `locked` and the 409 exist (`answers` R8, R15; `homework` R6).
- A history or an undo of a removed answer; a teacher screen.
- A lesson restart while an item send is in flight (D9).

## Impact

- `frontend/src/api/studentLessons.ts` (`locked` on `StoredAnswer`, two `DELETE` helpers), `ui/AnswerFrame.tsx`, a new restart dialog, `pages/StudentLessonPage.tsx`, `i18n/en.json` and `ru.json`, and their tests. No dependency, no token, no Flyway migration, no backend change.
