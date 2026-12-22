# The student sends a free-text answer and sees the result

## Clarifications

Unattended run (orchestrator mode): the engineer delegated every gate and question of #535 to the main agent. Every decision below is "decided by the main agent on the engineer's delegation". The ids D1 to D12 are the decisions 1 to 12 of `.agents/reports/ui-item-free-text-answer/clarify.md`. Sources: the issue #535, `.agents/reports/ui-item-free-text-answer/clarify.md` (the research and the decisions) and `.agents/reports/ui-item-free-text-answer/frontend-researcher-1.md` (the UI research; its design questions are answered by the decisions below, and its visual plan, shot list and live-check items are in design.md "UI design"). The change follows its siblings #531 (`ui-item-dropdown-answer`), #532 (`ui-item-matching-answer`), #539 (`ui-item-word-box-answer`), #533 (`ui-item-test-answer`) and #534 (`ui-item-numeric-answer`, its closest pattern). The Russian copy in this change is a draft the engineer has not read.

**Dependency.** None open. The frame (`ui/AnswerFrame.tsx`, with its optional `check(value, content)` hook), `ui/LiveStatus`, `ui/TextArea` and the free-text View of #468 are on `main`. The backend answers `free-text` (`FreeTextItemType`, item-free-text R3). Open PRs #860, #863, #865 and #868 touch `web-item-numeric`, `web-client`, `web-admin-teachers` and `web-teacher-students`; none touches `web-item-free-text` (checked 2026-12-22). A trivial merge in `en.json`, `ru.json` and `copyRules.test.ts` is expected when #534 lands (this change is not stacked on it).

### Engineer must look

- **D1 A server 400 at `answer` keeps the frame's banner; the field messages come from the client check (decided by the main agent on the engineer's delegation; a deviation from the issue's line "A 400 shows messages at the field by path `answer`").** The frame turns every 400 at `answer` into the "This item changed. Reload…" banner (web-student-content R4-S11) and marks no field. The entry's `check` mirrors the backend exactly (blank including U+00A0, U+2007 and U+202F; the UTF-16 length of the untrimmed text; TOO_LONG before TOO_SHORT; the default maximum 10000; NUL or a lone surrogate), so a real 400 at `answer` can only mean the item changed. No `AnswerFrame` or `web-student-content` change. Reason: the issue's own Decisions say the 400 handling is #135's frame; smallest change. Options B (a frame opt-in so a code at `answer` reaches the View) and C (a hybrid) rejected. Undo: a frame opt-in later.
- **D10 Existing tests asserting the old behaviour are edited in this change (run decision, decided by the main agent on the engineer's delegation; checked by a fresh test-diff `reviewer`).** `frontend/src/items/free-text/entry.test.tsx` (R1-S1, R3-S7), `registered.test.tsx`, `StudentPage.test.tsx` (R4-S6) and `frontend/e2e/itemFreeText.spec.ts` (R4-S6); no scenario weakened, no assertion dropped that a kept scenario still asks for. Undo: revert the test lines with the code.

### Routine

- **D2 The counter on a refused press (decided by the main agent on the engineer's delegation).** TOO_SHORT: the counter slot becomes the error counter "{n} of {max}, {short} more needed" («{n} из {max}, не хватает: {short}»); REQUIRED: the muted counter stays and "Enter your answer." («Введите ответ.») stands under it; TOO_LONG keeps the existing over line; the mark clears on the next edit. No error while typing under the minimum (web-item-free-text R3-S4 kept).
- **D3 A visible label for the sent text (decided by the main agent on the engineer's delegation).** The read-only text has the visible label "Sent answer" («Отправленный ответ»), wired by `role="group"` and `aria-labelledby`; it reads right on the teacher's results page too.
- **D4 The look of the sent-text box (decided by the main agent on the engineer's delegation).** `--color-surface-sunken`, `--radius`, padding `--space-group`, `--text-base`, no border, no shadow, `white-space: pre-wrap`, `overflow-wrap: anywhere`, no clamp, the content language as `lang`. `AnswerResult` renders nothing for a non-string answer (the teacher page's stubs).
- **D5 `TextArea` gets an additive `disabled?: boolean` (decided by the main agent on the engineer's delegation).** Native `disabled`, default off, the existing `.input:disabled` look; editing the shared component is in scope.
- **D6 New keys (decided by the main agent on the engineer's delegation).** `items.freeText.result.sent`, `items.freeText.answerErrors.REQUIRED`, `items.freeText.counter.short` and an own `items.freeText.answerErrors.INVALID_FORMAT` (no "Please"), in `en` and `ru` (design.md "Copy").
- **D7 The client check mirrors INVALID_FORMAT (decided by the main agent on the engineer's delegation):** NUL or a lone surrogate gets its own message at the field, not the frame's banner.
- **D8 The View's hidden status stays in the controlled mode (decided by the main agent on the engineer's delegation)** next to the frame's result word; a screen-reader check is a live-check item.
- **D9 The change is frontend only (decided by the main agent on the engineer's delegation).** The issue's "NOT BUILT on main" line is stale (#542 is closed); the contract is written from the backend on main (`FreeTextItemType`, item-free-text R3).
- **D11 Requirements (decided by the main agent on the engineer's delegation).** `web-item-free-text`: ADDED R5 (the student sends a free-text answer) and R6 (the result and the stored answer); MODIFIED R1 (R1-S1: the entry has an `AnswerResult` and a `check`), R3 (the requirement text and R3-S7: the controlled mode) and R4 (the requirement text and R4-S6: the form with one Send). R3-S7 and R4-S6 keep their old titles in the delta because openspec 1.15.0 matches the scenarios of a MODIFIED requirement by their full title; the archive phase renames both titles in the main spec, as #534 did with its R4-S6 (design.md "Archive").
- **D12 No report before the stored answer is fitted (decided by the main agent on the engineer's delegation):** the View does not report an answer through `onAnswer` before the stored answer is fitted (the guard of the numeric and dropdown Views), so the first Send never posts `{answer: undefined}`.

## Research

`researcher` (contract and spec baseline): the backend body `{answer: string}`; `answerable()` true; REQUIRED for a missing, `null` or blank text (blank includes U+00A0, U+2007 and U+202F, `AnswerText`), INVALID_TYPE for a non-string, TOO_LONG first (`String.length` of the untrimmed text, default maximum 10000), then TOO_SHORT only with a `minLength`, then INVALID_FORMAT for NUL or a lone surrogate; one error at `answer`; the text is stored exactly as sent; the result is always `unchecked`, `marks` and `acceptedAnswers` are `null`. `frontend-researcher-1`: the UI of the answer and result states; no new token, component, radius, shadow or dependency, and one additive prop on the shared `TextArea`.

## Why

#542 made the free-text type answerable on the backend and #468 built the student's View (a text area with a live counter), but a student sees a live text area with no Send and no result. #531, #532, #539, #533 and #534 gave the other types the answer flow; this issue gives the free-text type the same.

## What Changes

- The `free-text` entry gets a controlled `View` over the typed text (a string), a `check` that mirrors the backend, and an `AnswerResult` (a labelled read-only box with the sent text under the frame's waiting line). A student on the lesson page now sees the answer form with "Send".
- The counter slot gets the under-minimum error state, a blank text gets "Enter your answer.", and a text with a forbidden character gets its own message; all clear when the text is edited.
- The shared `TextArea` gets an additive `disabled` prop.
- Strings in `en` and `ru` (design.md "Copy"); the existing entry, registration, student-page and e2e tests are edited as design.md "Tests" says.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-item-free-text`: ADDED R5 (the student sends a free-text answer: the controlled View, the fitted report, the client check, the counter and message states, busy and held, the frame's banners) and R6 (the result and the stored answer: the waiting line and the sent-text box, whitespace kept, the reload, `itemChanged`, the teacher's results page); MODIFIED R1 (R1-S1), R3 (the text and R3-S7) and R4 (the text and R4-S6).

## Impact

Frontend only: `frontend/src/items/free-text/entry.tsx` and its CSS module, `frontend/src/ui/TextArea.tsx` (one additive prop), the `en` and `ru` bundles, Vitest tests, a real-backend Playwright spec, and screenshots. No backend, API, migration, dependency, token or script change (`web-item-free-text` is already in `FRONTEND_CAPABILITIES`). The frame, the registry type and web-student-content are not touched.

## Out of scope

- The frame (`AnswerFrame`) and web-student-content, including a frame opt-in that would show a 400 at `answer` at the field (D1).
- The backend (#542 is built) and any change to the answer API.
- A teacher's review or mark of a written answer (#297, #481, #482); the `correct` and `wrong` results.
- A clamp or a scroll box for a very long sent text (recorded in design.md Risks).
- `fieldErrors.REQUIRED` "Please fill this in." (its tone is a separate matter, covered by the comment on #559); the other types and attempts.
- Edits to `.agents/design/` and to the gap-fill, dropdown, matching, word-box, test and numeric code or tests.
