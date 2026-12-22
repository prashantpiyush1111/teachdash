# Tasks

A frontend-only change: no "Failing tests" section and no test review task. Each group lands its own tests with `[web-item-sort/R<n>-S<m>]` at the start of the title; tests and code are reviewed together at the code gate. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots`. Each group is one slice for the `frontend-implementer`. `web-item-sort` is already in `FRONTEND_CAPABILITIES`. An edit to an existing test not named in design.md "Tests" is a run decision named in the slice report.

## 1. The controlled View and the check

- [x] 1.1 `items/sort/answer.ts` (fit and `check`; design.md decisions 3, 5) with its unit test; vitest covers the `check` part of R5-S4.
- [x] 1.2 `items/sort/entry.tsx`: the View controlled by `answer` and `onAnswer`, the report, the removed column, the `check` on the entry; rewrite the stale comment of `SortView`. Vitest (`ControlledView.test.tsx`) passes for R5-S1, R5-S2 and R5-S9.
- [x] 1.3 `disabled` and `errors`: disabled controls, the word and column marks, their messages and clearing (decisions 6 to 10), the layout read (dropped again after #835, design.md decision 9), the CSS of decision 12, the `unitErrors` keys in `en` and `ru`. Vitest (`Answer.test.tsx`) passes for R5-S3 to R5-S8.
- [x] 1.4 Edit `entry.test.tsx` R3-S14 as design.md "Tests" says; vitest passes.
- [x] 1.5 Lint, format check, unit tests and build pass.

## 2. The result and the form on the page

- [x] 2.1 `AnswerResult` (decision 11) with the `result.*` keys, registered on the entry. Vitest (`AnswerResult.test.tsx`) passes for R6-S1, R6-S2, R6-S5 (component parts; the R6-S5 lists sized per case as the scenario says) and R6-S9.
- [x] 2.2 Page tests over stubbed requests: vitest passes for R6-S3, R6-S4, R6-S6 and R6-S7 (component parts).
- [x] 2.3 Edit `entry.test.tsx` R1-S1, `registered.test.tsx` R1-S1 and `StudentPage.test.tsx` R4-S5 as design.md "Tests" says; vitest passes.
- [x] 2.4 Lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh` pass.

## 3. Real-backend Playwright

- [x] 3.1 `frontend/e2e/itemSortAnswer.spec.ts`: R5-S3 (body, stored answer, Enter, Space and Tab order), R5-S4 (borders, focus), R5-S5 (picked marked word), R5-S6 (held `PUT`, disabled look), R5-S7 (column border and size, stubbed 400, 360), R5-S10 (360, 320, `ru`, stubbed 400), R6-S1 (row on one line, 1280), R6-S6 (its own all-placed "Send", then reload), R6-S7 (its own all-placed "Send", then the teacher edits through the API), R6-S8.
- [x] 3.2 Edit `frontend/e2e/itemSort.spec.ts` R4-S5 as design.md "Tests" says.
- [x] 3.3 Lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict` pass; run the new spec and `itemSort` on `desktop-chromium`, then the new spec on `phone-chrome` and `phone-safari` once.

## 4. Shots and live check

- [x] 4.1 Capture the shot list of design.md "UI design" in `frontend/screenshots/ui-item-sort-answer/` by `.agents/zshots.md`, with the before crop from `main`.
- [ ] 4.2 Put the live-check items L1 to L13 into the PR block.

## Workflow follow-up

- Code review gate with `code-gate-reviewer` and `visual-reviewer`; a fresh test-diff `reviewer` checks the edits to existing tests; full 3-project `test-runner` run.
- Archive the change in the same PR after code approval and check scenario coverage.
- Mark the PR ready for the final code owner review.
