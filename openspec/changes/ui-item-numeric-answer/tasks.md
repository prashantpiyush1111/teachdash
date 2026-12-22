# Tasks

This is a frontend-only change: no "Failing tests" section and no test review task. Each group lands its own Vitest or Playwright tests, one per scenario, with "[<scenario ID>]" at the start of the test title (`[web-item-numeric/R<n>-S<m>]`); tests and code are reviewed together at the code gate. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots`; the full suite on all 3 projects is run by the `test-runner` role after the last slice. Each group is one slice for the `frontend-implementer`, sized under about 150k of agent context. The gap-fill, dropdown, matching, word-box and test tests must pass unchanged after every group; an edit to any other existing test is a run decision named in the slice report. `web-item-numeric` is already in `FRONTEND_CAPABILITIES`, so no script task is needed. No code or tests are written at the spec stage.

## 0. Dependency

- [ ] 0.1 Check that `frontend/src/ui/ResultRows.tsx`, `frontend/src/ui/UnitMessages.tsx` and `frontend/src/items/resultUnits.ts` exist on the branch, that `frontend/src/ui/AnswerFrame.tsx` draws `AnswerResult` only when `!shown.itemChanged` and runs the entry's `check` before the request, and that no open PR modifies a `web-item-numeric` requirement. If `main` moved, merge `origin/main` with a plain merge (no rebase, no force-push). If a check fails, return BLOCKED.

## 1. The controlled View and the check

- [ ] 1.1 `frontend/src/items/numeric/entry.tsx`: `project` returns `{questions: [{text, unit?, at}], count}` (the stored index of each kept question and the stored length; `NumericContent` grows by `at?` and `count?`); the answer type `(string | null)[]`; the `View` controlled by `answer`, `onAnswer`, `disabled` and `errors` (texts derived from `answer` by `at`, a non-string shown empty; the typed text reported as typed, the whole array of length `count`; the fitted array reported on mount and when the question count changes, only when `answer` does not already fit, as the dropdown View's `fitted` guard does; without `onAnswer` the local state of R3 unchanged). Cover web-item-numeric/R5-S1, R5-S2 and R5-S3 (component tests) and R3-S3 and R3-S4.
- [ ] 1.2 `check(value, content)` for the entry (a small module beside it or in `entry.tsx`): `REQUIRED`, `TOO_LONG` (over 32 UTF-16 units before the trim) and `INVALID_FORMAT` (not `-?[0-9]+([.,][0-9]+)?` after `trim()`, ASCII digits), by stored index, every failing field at once, none for a question `project` left out; the editor's `number.ts` pattern is not used. Register it as the entry's `check`; no `answerBody`. Cover web-item-numeric/R5-S4 (unit test).
- [ ] 1.3 `disabled` to every input natively, with the disabled look in `entry.module.css` only if `InlineAnswerInput` does not already give it. Cover web-item-numeric/R5-S7 (component part).
- [ ] 1.4 Run lint, format check, unit tests (every gap-fill, dropdown, matching, word-box and test test unchanged, said in the slice report), build and `scripts/check-scenario-coverage.sh`.

## 2. Messages, the 400 and busy

- [ ] 2.1 `entry.tsx`: the marked field (`invalid`, `aria-invalid`, `aria-describedby` naming its message), the message under the question's row through `UnitMessages` with `inset` and one wrapper so the row-to-message gap is `--space-inline` once, the clearing when a field is edited (the `errors` identity compared in render, not in an effect), the codes of design.md decision 6 (`unitErrors.number`, `unitErrors.tooLong`, the `fieldErrors.<code>` text for any other); a 400 at `answer` and the other failures stay the frame's banners; a WebKit layout read on `errors` if the phone-safari run needs it. Keys `items.numeric.unitErrors.*` in `en` and `ru`. Cover web-item-numeric/R5-S6, R5-S8 and R5-S9 (component runs) and R5-S10 (component part: the View with no unit errors; the page-level 400 and banner tests are in `Answer.test.tsx`, added in 3.1 with the `AnswerResult`).
- [ ] 2.2 Edit the existing tests that the new behaviour contradicts, as a run decision named in the slice report (design.md "Tests"): `frontend/src/items/numeric/entry.test.tsx` (R1-S1: an `AnswerResult` function and a `check`, no `answerBody`; R3-S3: the ignored-props block moves to the mode without `onAnswer` with every assertion kept; R3-S4: the expected results gain `at` and `count`) and `frontend/src/items/numeric/StudentPage.test.tsx` (R4-S6: the form and one "Send", since the frame draws the form only for an entry with an `AnswerResult`), with no scenario weakened and no assertion dropped. Cover web-item-numeric/R1-S1, R3-S3, R3-S4 and R4-S6.
- [ ] 2.3 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`.

## 3. `AnswerResult` and the rows

- [ ] 3.1 `entry.tsx`: `AnswerResult` with `ResultRows layout="stacked"` and a `ResultRow` per kept question (design.md decision 8: the question text as label, "Your answer: <typed> <unit>" or "No answer", "Right answer: <accepted text> <unit>" for a wrong mark, all read by `at`; nothing when `isMarkList` or `isAcceptedList` fail against `count` or `answer` does not line up), `PlainText` and a `lang` span for every text, the keys `items.numeric.result.*` in `en` and `ru`; registered as the entry's `AnswerResult`; no row or message CSS in `frontend/src/items/numeric/`. Cover web-item-numeric/R6-S1 to R6-S5.
- [ ] 3.2 Component tests over the page for the stored answer and `itemChanged` (web-item-numeric/R6-S6 and R6-S7), over `Answer.test.tsx` for the banners (R5-S10), and over `AnswerResultItem` with `lang` `''` and `en` (R6-S9).
- [ ] 3.3 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`.

## 4. Real-backend Playwright

- [ ] 4.1 A spec against the real backend (`frontend/e2e/itemNumericAnswer.spec.ts`; read `itemNumeric.spec.ts`, `itemTestAnswer.spec.ts`, `itemMatchingAnswer.spec.ts`, `itemDropdownAnswer.spec.ts` and `studentLesson.spec.ts` for the seeding and helpers first; no change to their specs), on `desktop-chromium`, `phone-chrome` and `phone-safari`: R5-S5 (send, the stored texts as typed), R5-S6 (a blank and a bad field: no request, marks, messages, focus, the computed border), R5-S7 (the held `PUT`: disabled inputs, "Sending…", focus, the computed opacity and cursor), R5-S8 (a number wrapped in U+00A0: the 400 at its field, the message and the focus, no ring assertion), R5-S10 (an added question: the banner with "Reload"), R5-S11 (Enter in a field), R6-S1 to R6-S4 (the rows against the real marks, "No answer", change and send again), R6-S6 (a reload) and R6-S7 (the teacher edits the item: the note and no rows). Run the existing student-page tests of `itemNumeric.spec.ts` and edit only what the new structure forces.
- [ ] 4.2 The layout claims jsdom cannot prove, in the same spec: R5-S12 (25 questions with long texts and units at 360 and 320 in en and ru, with marked fields) and R6-S8 (the same size, wrong), the computed styles of R5-S7 and R6-S2, and the teacher's results page (R6-S9).
- [ ] 4.3 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run the new spec, `studentLesson`, `itemNumeric`, `itemTestAnswer`, `itemMatchingAnswer`, `itemDropdownAnswer` and `itemGapFill` on `desktop-chromium` with `--grep-invert zshots`, then the new spec on `phone-chrome` and `phone-safari` once.

## 5. Shots, live check, review

- [ ] 5.1 Capture the shot list of design.md "UI design" in `frontend/screenshots/ui-item-numeric-answer/` by `.agents/zshots.md`, including the before crop from `main`.
- [ ] 5.2 Write the live-check content for L1 to L10 of design.md for the PR block (not carried out in an unattended run).
- [ ] 5.3 Run the code review gate with `code-gate-reviewer` and `visual-reviewer` together; a fresh test-diff `reviewer` checks the diff of every existing test named in design.md "Tests" against its scenarios (no assertion dropped, no THEN weakened) and that no sibling item test changed.

## Workflow follow-up

- Run the full 3-project `test-runner` run after the last slice, and report in the PR the Risks of design.md (the itemChanged edge R-a, the client and backend edge R-b) and the "Engineer must look" decisions of proposal.md (D1, D5, D6, D7).
- Archive the change in the same PR after code approval; sync the deltas (ADDED `web-item-numeric` R5, R6; MODIFIED R1, R3, R4) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
