# Tasks

This is a frontend-only change: no "Failing tests" section and no test review task. Each group lands its own Vitest or Playwright tests, one per scenario, with "[<scenario ID>]" at the start of the test title (`[web-item-test/R<n>-S<m>]`); tests and code are reviewed together at the code gate. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots`; the full suite on all 3 projects is run by the `test-runner` role after the last slice. Each group is one slice for the `frontend-implementer`, sized under about 150k of agent context. The gap-fill, dropdown and matching tests must pass unchanged after every group; an edit to any other existing test is a run decision named in the slice report. `web-item-test` is already in `FRONTEND_CAPABILITIES`, so no script task is needed. No code or tests are written at the spec stage.

## 0. Dependency

- [x] 0.1 Wait until PR #845 (#825) is merged into `main`, then merge `origin/main` into this branch with a plain merge (no rebase, no force-push). Check that `frontend/src/ui/ResultRows.tsx`, `frontend/src/ui/UnitMessages.tsx` and `frontend/src/items/resultUnits.ts` exist, and that `frontend/src/ui/AnswerFrame.tsx` draws `AnswerResult` only when `!shown.itemChanged` and `AnswerResultProps` has no `itemChanged`. If #845 is not merged, or either check fails, return BLOCKED.

## 1. The controlled View

- [x] 1.1 `frontend/src/items/test/entry.tsx`: the answer type `number[][]`; the `View` controlled by `answer`, `onAnswer`, `disabled` and `errors` (picks derived from `answer`; out-of-range indexes and extra single-choice picks dropped; picks reported in ascending order, `[]` for none; the fitted array reported on mount and when the question count changes, only when `answer` does not already fit, as the dropdown View's `fitted` guard does; without `onAnswer` the local state of R3 unchanged). Cover web-item-test/R5-S1 and R5-S2 (component tests) and R3-S8.
- [x] 1.4 "Clear choice": in the controlled mode a muted word button (`type="button"`, `items.test.view.clear` in `en` and `ru`) after the options and the message of each single-choice question (`multiple` not true), natively disabled while the question has no pick; a press reports the array with `[]` for it, clears its message (R5-S6) and puts focus on its first radio; none without `onAnswer`; the spacing in `entry.module.css`. Cover web-item-test/R5-S10 (component part; the browser part in 4.1).
- [x] 1.2 Each question a `<fieldset disabled={disabled}>` with the disabled look in `entry.module.css` (`--opacity-disabled`, `cursor: not-allowed`, no hover change, checked look kept); `ui/Choice` untouched. Cover web-item-test/R5-S4 (component part).
- [x] 1.3 Run lint, format check, unit tests (every gap-fill, dropdown and matching test unchanged, said in the slice report), build and `scripts/check-scenario-coverage.sh`.

## 2. Messages and the 400

- [x] 2.1 `entry.tsx`: the marked fieldset (`aria-invalid="true"`, `tabindex="-1"`, `aria-describedby` naming the hint and the message), the message under the options through `UnitMessages` with `inset`, the clearing when a question's picks change (the `errors` identity compared in render, not in an effect), the not-valid text for every code at `answer[i]` (no per-code branch); a 400 at `answer` and the other failures stay the frame's banners. Keys `items.test.unitErrors.*` in `en` and `ru`. Cover web-item-test/R5-S6 (component run) and R5-S7 (component part: the View with no unit errors; the page-level 400 and banner tests need the form, which the frame draws only for an entry with an `AnswerResult`, so they move to 3.2).
- [x] 2.2 Edit the existing tests that the new behaviour contradicts, as a run decision named in the slice report (design.md "Tests"): `frontend/src/items/test/entry.test.tsx` (R1-S1 and the ignored-props test; the ignored-props test was already edited in 1.1; in R1-S1 the `check` assertion is added now and the `AnswerResult` assertion is replaced in 3.1, when the entry gets it) and `frontend/src/items/test/StudentPage.test.tsx` (R4-S6: the form and one "Send": moves to 3.2, since the frame draws the form only for an entry with an `AnswerResult`; the rewrite is kept in the slice 2 report folder). Cover web-item-test/R1-S1 and R4-S6.
- [x] 2.3 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`.

## 3. `AnswerResult`

- [ ] 3.1 `entry.tsx`: `AnswerResult` with `ResultRows layout="stacked"` and a `ResultRow` per question (design.md decision 6: the question text as label, "Your answer" or "No answer", "Right answer" for a wrong question, "no option" for a wrong question with no correct option; nothing when `isMarkList` or `isAcceptedList` fail or `answer` does not line up), the list-joining helper, `PlainText` for every text, the keys `items.test.result.*` in `en` and `ru`; registered as the entry's `AnswerResult`; no row or message CSS in `frontend/src/items/test/`. Cover web-item-test/R6-S1 to R6-S5.
- [ ] 3.2 Component tests over the page for the stored answer and `itemChanged` (web-item-test/R6-S6 and R6-S7) and over `AnswerResultItem` with `lang` `''` (R6-S9).
- [ ] 3.3 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`.

## 4. Real-backend Playwright

- [ ] 4.1 A spec against the real backend (`frontend/e2e/itemTestAnswer.spec.ts`; read `itemTest.spec.ts`, `itemMatchingAnswer.spec.ts`, `itemDropdownAnswer.spec.ts` and `studentLesson.spec.ts` for the seeding and helpers first; no change to their specs), on `desktop-chromium`, `phone-chrome` and `phone-safari`: R5-S3 (send, the stored array, `[]` for none), R5-S4 (the held `PUT`: disabled fieldsets, "Sending…", focus), R5-S5 (a teacher switches "Several answers are correct" off in one question through the API: the 400 message at that question and focus on its fieldset, no ring assertion), R5-S10 ("Clear choice", with a question with no correct option: a pick, Clear, Send is right; a reload enables it), R5-S7 (an added question: the banner with "Reload"), R5-S8 (Enter on an option), R6-S1 to R6-S3 (the rows against the real marks, including the no-correct-option question), R6-S4, R6-S6 (a reload) and R6-S7 (the teacher edits the item: the note and no rows). Run the existing R3-S7 and R4-S5 tests of `itemTest.spec.ts` and edit only what the new structure forces.
- [ ] 4.2 The layout claims jsdom cannot prove, in the same spec: R5-S9 (25 questions with 100-letter options at 360 and 320 in en and ru, a 400 at questions 2, 3 and 25 produced by the teacher switching "Several" off through the API) and R6-S8 (the same size), the computed styles of R5-S4 and R6-S2, and the teacher's results page (R6-S9).
- [ ] 4.3 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run the new spec, `studentLesson`, `itemTest`, `itemMatchingAnswer`, `itemDropdownAnswer` and `itemGapFill` on `desktop-chromium` with `--grep-invert zshots`, then the new spec on `phone-chrome` and `phone-safari` once.

## 5. Shots, live check, review

- [ ] 5.1 Capture the shot list of design.md "UI design" in `frontend/screenshots/ui-item-test-answer/` by `.agents/zshots.md`, including the before crop from `main`.
- [ ] 5.2 Write the live-check content for LC1 to LC12 of design.md for the PR block (not carried out in an unattended run); the bug hunt of the code phase runs as the brief says.
- [ ] 5.3 Run the code review gate with `code-gate-reviewer` and `visual-reviewer` together; a fresh test-diff `reviewer` checks the diff of every existing test named in design.md "Tests" against its scenarios (no assertion dropped, no THEN weakened) and that no gap-fill, dropdown or matching test changed.

## Workflow follow-up

- Run the full 3-project `test-runner` run after the last slice, and report in the PR the Risks of design.md (the preview pick shift T2, the ARIA note T7, the T8 departure; T3 is solved by "Clear choice").
- Archive the change in the same PR after code approval; sync the deltas (ADDED `web-item-test` R5, R6; MODIFIED R1, R3, R4) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
