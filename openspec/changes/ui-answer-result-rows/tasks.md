# Tasks

This is a frontend-only change: no "Failing tests" section and no test review task. Tests and code are reviewed together at the code gate. A test that covers a scenario has "[<scenario ID>]" at the start of its title. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots`; the full suite on all 3 projects is run by the `test-runner` role after the last slice. Each group 1 to 3 is one slice for the `frontend-implementer`, sized under about 150k of agent context. `web-student-content`, `web-item-dropdown` and `web-item-matching` are already in `FRONTEND_CAPABILITIES`.

## 1. Extraction with no visible change

- [x] 1.1 Before any production-code change, take the "before" set of design.md "Shot list" (1 to 11) from `main` into `frontend/screenshots/ui-answer-result-rows/before/` by `.agents/zshots.md`, with fixed seeded texts.
- [x] 1.2 Add the `items/` module (`isMarkList`, `isAcceptedList`, the slot character, `withSlot`) with its Vitest, and use it in the gap-fill, dropdown and matching entries in place of the three copies.
- [x] 1.3 Add `ui/ResultRows` and `ui/UnitMessages` with their CSS modules and Vitest (design.md decisions 1 to 3, 5 and 7), still with today's mark box width; move the three entries onto them, delete their copied row and message CSS and the `styles.sent` reference.
- [x] 1.4 Retake crops 4 to 11 of the shot list and pixel-diff them against "before": the diff must be empty (no new dependency for the comparison). Record the result in the slice report.
- [x] 1.5 Run lint, format check, unit tests (existing tests unchanged, said in the slice report), build, `scripts/check-scenario-coverage.sh`, and `studentLesson`, `studentResults`, `itemDropdownAnswer`, `itemMatchingAnswer` and `itemGapFill` on `desktop-chromium`. Commit this slice on its own.

## 2. The row edge and the gap above "Send"

- [x] 2.1 Make the mark box `--icon-size` wide with the small icon centred (design.md decision 4), with a Playwright test `[web-student-content/R5-S9]` (lesson page and teacher results page, three types, 1280 and 360).
- [x] 2.2 Wrap the banner and the send row in `ui/AnswerFrame` (design.md decision 8), with a Playwright test `[web-student-content/R4-S19]` (three types, idle, unit messages and banner, and the send row to result block gap, 1280 and 360; gap fill's unit messages from a stubbed 400).
- [x] 2.3 Run lint, format check, unit tests, build, `scripts/check-scenario-coverage.sh`, the new tests and the specs of 1.5 on `desktop-chromium`, then the new tests on `phone-chrome` and `phone-safari` once.
- [x] 2.4 Commit this slice with a one-line message that ends with `(#825, closes #741)` (proposal.md decision 14).

## 3. No rows for a changed item

- [ ] 3.1 In `ui/AnswerFrame` render no `AnswerResult` when the shown entry's `itemChanged` is true, and write the contract comment on `AnswerResultProps` in `items/registry.ts` (design.md decision 9).
- [ ] 3.2 Change the expected results of exactly these existing tests, and of no other: `src/pages/StudentLessonPage.test.tsx` "[web-student-content/R5-S5] A changed item shows a note" (the one-gap item has no rows); `src/items/dropdown/Answer.test.tsx` "[web-item-dropdown/R6-S6] ..." (first run no rows); `src/items/matching/Result.test.tsx` "[web-item-matching/R6-S6] ..." (first run no rows); `e2e/studentLesson.spec.ts` "[web-student-content/R5-S5] ..." (the second item has no rows); `e2e/itemMatchingAnswer.spec.ts` "[web-item-matching/R6-S6] A changed item shows the note and drops the pair ..." (first run no rows); `e2e/itemDropdownAnswer.spec.ts` "[web-item-dropdown/R6-S6] ..." (gains the no-rows assertion of the first run).
- [ ] 3.3 Add the Playwright test `[web-student-content/R5-S10]` (real backend). The teacher page is proven by the existing tests of web-course-students R6-S5 and R6-S6, unchanged.
- [ ] 3.4 Run lint, format check, unit tests, build, `scripts/check-scenario-coverage.sh --strict`, and the specs of 1.5 on `desktop-chromium`, then R5-S10 on `phone-chrome` and `phone-safari` once. Commit this slice with a one-line message.

## 4. Full suite, shots, live check, review

- [ ] 4.1 Run the full 3-project suite with the `test-runner` role.
- [ ] 4.2 Take the final set of the shot list (1 to 11) into `frontend/screenshots/ui-answer-result-rows/` by `.agents/zshots.md`.
- [ ] 4.3 Write the live-check items of design.md "UI design" for the PR block and run them as the brief of the code phase says.
- [ ] 4.4 Run the code review gate with `code-gate-reviewer` and `visual-reviewer` together; fix all their findings in this PR.

## Workflow follow-up

- Code review gate as 4.4 says.
- Archive the change in the same PR after code approval; sync the delta (MODIFIED `web-student-content` R4, R5, `web-item-dropdown` R6, `web-item-matching` R6) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
