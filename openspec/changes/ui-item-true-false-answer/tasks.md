# Tasks

This is a frontend-only change: no "Failing tests" section and no test review task. Each group lands its own Vitest or Playwright tests, one per scenario, with "[<scenario ID>]" at the start of the test title (`[web-item-true-false/R<n>-S<m>]`); tests and code are reviewed together at the code gate. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots`; the full suite on all 3 projects is run by the `test-runner` role after the last slice. Each group is one slice for the `frontend-implementer`, sized under about 150k of agent context. The gap-fill, dropdown, matching and test tests must pass unchanged after every group; an edit to any other existing test is a run decision named in the slice report, and the edits of D2 are named in design.md "Tests". `web-item-true-false` is already in `FRONTEND_CAPABILITIES`, so no script task is needed. No code or tests are written at the spec stage.

## 1. The controlled View and `check`

- [x] 1.1 `frontend/src/items/true-false/entry.tsx`: the answer type `(string | null)[]`; the `View` controlled by `answer`, `onAnswer`, `disabled` and `errors` (picks derived from `answer`; a value that is not an offered code and a `not-stated` with `allowNotStated` false are no pick; a press reports the whole array; the fitted array reported on mount and when the statement count changes, only when `answer` does not already fit, as the dropdown View's `fitted` guard does; without `onAnswer` the local state of R4 unchanged). Cover web-item-true-false/R5-S1 and R5-S2 (component tests) and the local mode of R4-S6.
- [x] 1.2 Each statement a `<fieldset disabled={disabled}>` with the disabled look in `entry.module.css` (`.statement:disabled .box`: `--opacity-disabled`, `cursor: not-allowed`, no hover change, checked look kept); `ChoiceInput` untouched. Cover web-item-true-false/R5-S6 (component part).
- [x] 1.3 `entry.tsx`: the entry's `check` (`REQUIRED` at every statement without an offered code, nothing else) registered on the entry. Cover web-item-true-false/R5-S4 (component part: the `check` result).
- [x] 1.4 Run lint, format check, unit tests (every gap-fill, dropdown, matching and test test unchanged, said in the slice report), build and `scripts/check-scenario-coverage.sh`.

## 2. Messages and the 400

- [x] 2.1 `entry.tsx`: the marked fieldset (`aria-invalid="true"`, `tabindex="-1"`, `aria-describedby` naming the message), the message under the boxes through `UnitMessages` with `inset`, the clearing when a statement's pick changes (the `errors` identity compared in render, not in an effect), `REQUIRED` and the "no longer available" text for every other code at `answer[i]` (no per-code branch); a 400 at `answer` and the other failures stay the frame's banners; the WebKit layout read on `errors` as the test twin has. Keys `items.trueFalse.unitErrors.*` in `en` and `ru`. Cover web-item-true-false/R5-S4, R5-S5 and R5-S7 (component runs) and R5-S8 (the View with no unit errors; the page-level banner tests are in `Answer.test.tsx`, added in 3.1).
- [x] 2.2 Edit the existing tests that the new behaviour contradicts, as a run decision named in the slice report (design.md "Tests", D2): `frontend/src/items/true-false/entry.test.tsx` (R1-S1 and the R4-S6 controlled-props block) and `frontend/src/items/true-false/StudentPage.test.tsx` (R4-S10: not needed in this group: the frame draws the form only for an entry with an `AnswerResult`, which comes in 3.1, so the test is still true and is rewritten in 3.1). Cover web-item-true-false/R1-S1, R4-S6 and R4-S10.
- [x] 2.3 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`.

## 3. `AnswerResult`

- [x] 3.1 `entry.tsx`: `AnswerResult` with `ResultRows layout="stacked"` and a `ResultRow` per statement (design.md decision 7: the statement text as label, "Your answer: <word>" or "No answer", "Right answer: <word>" for a wrong mark, no line for an unknown code; nothing when `isMarkList` or `isAcceptedList` fail or `answer` does not line up), `PlainText` for every statement text, the keys `items.trueFalse.result.*` in `en` and `ru`; registered as the entry's `AnswerResult`; no row or message CSS in `frontend/src/items/true-false/`. Cover web-item-true-false/R6-S1 to R6-S5.
- [x] 3.2 Component tests over the page for the stored answer and `itemChanged` (web-item-true-false/R6-S6 and R6-S7) and over `AnswerResultItem` with `lang` `''` (R6-S9).
- [x] 3.3 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`.

## 4. Real-backend Playwright

- [x] 4.1 A spec against the real backend (`frontend/e2e/itemTrueFalseAnswer.spec.ts`; read `itemTrueFalse.spec.ts`, `itemTestAnswer.spec.ts`, `itemMatchingAnswer.spec.ts`, `itemDropdownAnswer.spec.ts` and `studentLesson.spec.ts` for the seeding and helpers first; no change to their specs except the R4-S10 edit of D2), on `desktop-chromium`, `phone-chrome` and `phone-safari`: R5-S3 (send, the stored array), R5-S4 (nothing sent, every unanswered statement marked, focus on the first; the stored `not-stated` after the teacher switches the setting off), R5-S5, R5-S6 (the held `PUT`: disabled fieldsets, "Sending…", focus: Enter on a radio returns it, a mouse send stays on "Send"), R5-S7 (the teacher switches "Allow “not stated”" off through the API: the 400 message at that statement and focus on its fieldset, no ring assertion), R5-S8 (an added statement: the banner with "Reload"), R5-S9 (Enter on a radio), R6-S1 to R6-S4, R6-S6 (a reload) and R6-S7 (the teacher edits the item: the note and no rows). Edit `itemTrueFalse.spec.ts` R4-S10 as design.md "Tests" says and run its preview tests first.
- [x] 4.2 The layout claims jsdom cannot prove, in the same spec: R5-S10 (25 statements with a 500-character statement and a 100-letter word at 360 and 320 in en and ru, every statement marked), R6-S8 (the same size), the computed styles of R5-S6 and R6-S2, and the teacher's results page (R6-S9).
- [x] 4.3 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run the new spec, `studentLesson`, `itemTrueFalse`, `itemTestAnswer`, `itemMatchingAnswer`, `itemDropdownAnswer` and `itemGapFill` on `desktop-chromium` with `--grep-invert zshots`, then the new spec on `phone-chrome` and `phone-safari` once.

## 5. Shots, live check, review

- [x] 5.1 Capture the shot list of design.md "UI design" in `frontend/screenshots/ui-item-true-false-answer/` by `.agents/zshots.md`, including the before crop from `main`.
- [x] 5.2 Write the live-check content for LC1 to LC12 of design.md for the PR block (not carried out in an unattended run).
- [ ] 5.3 Run the code review gate with `code-gate-reviewer` and `visual-reviewer` together; a fresh test-diff `reviewer` checks the diff of every existing test named in design.md "Tests" against its scenarios (no assertion dropped, no THEN weakened) and that no gap-fill, dropdown, matching or test test changed.

## 6. Workflow follow-up and archive

- [ ] 6.1 Run the full 3-project `test-runner` run after the last slice, and report in the PR the Risks of design.md (the ARIA note R-c, the D5 departure, the D1 deviation from the issue).
- [ ] 6.2 Archive the change in the same PR after code approval; sync the deltas (ADDED `web-item-true-false` R5, R6; MODIFIED R1, R4) and, in the main spec, rename the scenarios kept by title (D15): R4-S6 to "Picks are local without `onAnswer`, kept by statement index while the statement keeps its text, and controlled with it" and R4-S10 to "A student sees the answer form of the live statements with one Send button"; verify scenario coverage.
- [ ] 6.3 Mark the PR ready for the final code owner review.
