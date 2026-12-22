# Tasks

A frontend-only change: no "Failing tests" section and no test review task. Each group lands its own tests with `[web-item-word-box/R<n>-S<m>]` at the start of the title; tests and code are reviewed together at the code gate. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots`. Each group is one slice for the `frontend-implementer`. `web-item-word-box` is already in `FRONTEND_CAPABILITIES`. An edit to an existing test not named in design.md "Tests" is a run decision named in the slice report.

## 1. The controlled View and the check

- [x] 1.1 `items/wordBox/answer.ts` (`slotsFor`, `check`; design.md decisions 2, 4) with its unit test.
- [x] 1.2 `items/wordBox/entry.tsx`: the answer type `(string | null)[]`, the View controlled by `answer` and `onAnswer`, the report (decision 3), the `check` on the entry; rewrite the stale comment (lines 120-128). Cover R5-S1, R5-S2, R5-S3.
- [x] 1.3 `disabled` and `errors`: disabled controls, `aria-invalid`, `aria-describedby`, `UnitMessages`, mark clearing, the 400 texts, the layout read, the CSS of decision 9, the `unitErrors` keys in `en` and `ru`. Cover the component parts of R5-S4 to R5-S7.
- [x] 1.4 Edit `entry.test.tsx` R3-S13 (lines 967-991) to the new scenario and title.
- [x] 1.5 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`.

## 2. The result and the form on the page

- [x] 2.1 `AnswerResult` (decision 8) with the `result.*` keys, registered on the entry. Cover R6-S1, R6-S2, R6-S4, R6-S8.
- [x] 2.2 Page tests: R6-S3, R6-S5, R6-S6 (component parts).
- [x] 2.3 Edit `entry.test.tsx` R1-S1 (lines 89-91) and `StudentPage.test.tsx` R4-S5 (lines 155-240); change the R4-S6 test titles of `items/dropdown/StudentPage.test.tsx` (line 119) and `items/matching/StudentPage.test.tsx` (line 127) to the new scenario titles, nothing else.
- [x] 2.4 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`.

## 3. Real-backend Playwright

- [x] 3.1 `frontend/e2e/itemWordBoxAnswer.spec.ts` on the 3 projects: R5-S4 (body, stored answer, Enter and Space), R5-S5 (borders, focus), R5-S6 (held `PUT`), R5-S7 (a teacher changes the item: banner with "Reload"), R5-S8, R6-S5 (the answer seeded by a `PUT` through the API), R6-S6, R6-S7.
- [x] 3.2 Edit `frontend/e2e/itemWordBox.spec.ts` R4-S5 (lines 2301-2420) to the new scenario and title.
- [x] 3.3 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run the new spec and `itemWordBox` on `desktop-chromium`, then the new spec on `phone-chrome` and `phone-safari` once.

## 4. Shots, live check, review

- [x] 4.1 Capture the shot list of design.md "UI design" in `frontend/screenshots/ui-item-word-box-answer/` by `.agents/zshots.md`, with the before crop from `main`.
- [x] 4.2 Put the live-check items L1 to L12 into the PR block.
- [x] 4.3 Code review gate with `code-gate-reviewer` and `visual-reviewer`; a fresh test-diff `reviewer` checks the edits to existing tests; full 3-project `test-runner` run.
- [x] 4.4 Archive the change in the same PR after code approval and check scenario coverage.
