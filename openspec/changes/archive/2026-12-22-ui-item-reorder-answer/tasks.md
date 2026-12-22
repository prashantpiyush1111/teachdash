# Tasks

This is a frontend-only change: no "Failing tests" section and no test review task. Each group lands its own Vitest or Playwright tests, one per scenario, with "[<scenario ID>]" at the start of the test title; tests and code are reviewed together at the code gate. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots`; the full suite on all 3 projects is run by the `test-runner` role after the last slice. Each group is one slice for the `frontend-implementer`, sized under about 150k of agent context. The other types' tests pass unchanged; an edit to an existing test beyond design.md "Tests" is a run decision named in the slice report. `web-item-reorder` is already in `FRONTEND_CAPABILITIES`.

## 1. The controlled View and the scroll rule

- [x] 1.1 `frontend/src/items/reorder/entry.tsx`: the value `string[][]`; the `View` controlled by `answer` and `onAnswer` (design.md decision 2: slots kept or derived greedily, the fitted value reported only when `answer` does not fit, refit on a change of units, silent status on a change from outside); local mode unchanged. Edit the existing test R3-S14 "The controlled props are ignored" as design.md "Tests" says, as a run decision named in the slice report. Cover web-item-reorder/R3-S14, R5-S1, R5-S7 and R5-S10.
- [x] 1.2 `preventScroll` on the View's focus moves after a pointer press (design.md decision 8). Cover web-item-reorder/R3-S17 (component part).
- [x] 1.3 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`.

## 2. The answer form: check, marks, messages, busy and 400

- [x] 2.1 `entry.tsx`: the entry's `check` (design.md decision 3) and an `AnswerResult` that renders nothing yet, both registered in the entry, so the student page has the answer frame and "Send". Cover web-item-reorder/R5-S3 (the `check` unit test).
- [x] 2.2 `entry.tsx` and `entry.module.css`: the answer box as a focusable group with the mark (design.md decision 4), `UnitMessages` below box and hint, the clearing when an entry's line changes, the `offsetHeight` effect (dropped again after #835, design.md decision 6), `.unit:disabled` with the hover rule excluding it, and `disabled` on units and "Start again"; the 400 mapping; the `en` and `ru` keys `items.reorder.unitErrors.*`. Cover web-item-reorder/R5-S2 (component part), R5-S3 (component part), R5-S4, R5-S5 (component part), R5-S6 and R5-S8.
- [x] 2.3 Edit the existing tests of design.md "Tests" for R1-S1 and R4-S5 (component and `frontend/e2e/itemReorder.spec.ts`), as a run decision named in the slice report. Cover web-item-reorder/R1-S1 and R4-S5.
- [x] 2.4 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`.

## 3. The result rows

- [x] 3.1 `entry.tsx` and `entry.module.css`: `AnswerResult` draws the rows over `ResultRows` and `ResultRow` with its variants (design.md decisions 9 and 10), the keys `items.reorder.result.*` in `en` and `ru`. Cover web-item-reorder/R6-S1, R6-S2, R6-S3 (component part) and R6-S5.
- [x] 3.2 Component tests over the page for the stored answer, a new send, `itemChanged` and the teacher's results page. Cover web-item-reorder/R6-S4, R6-S6, R6-S7 and R6-S8.
- [x] 3.3 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh`.

## 4. Real-backend Playwright

- [x] 4.1 `frontend/e2e/itemReorderAnswer.spec.ts` (seeding and helpers from `itemReorder.spec.ts`, `itemMatchingAnswer.spec.ts` and `studentLesson.spec.ts`), on `desktop-chromium`, `phone-chrome` and `phone-safari`: R5-S2 (the sent and stored value; and a keyboard test as the `[web-item-matching/R5-S2]` one of `itemMatchingAnswer.spec.ts`, with `tabKey` from `e2e/accounts`: the Tab order of line units, bank units, "Start again" per entry, then "Send", and Enter and Space on a unit acting as a press with no request), R5-S3 (marks, focus, border and box size), R5-S5 (held `PUT`: disabled styles), R5-S6 (a teacher rewords a unit: the message at the entry), R6-S6 (reload) and R6-S7 (changed item). Run the whole `itemReorder.spec.ts`, unchanged since 2.3.
- [x] 4.2 The layout and scroll claims jsdom cannot prove, in the same spec: R3-S17 (phone: the focused first bank unit is above the window before and after a tap on "Start again"), R5-S9, R6-S3 (sentence lines at 1280 and 360) and R6-S9.
- [x] 4.3 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run the new spec, `itemReorder` and `studentLesson` on `desktop-chromium` with `--grep-invert zshots`, then the new spec on `phone-chrome` and `phone-safari` once.

## 5. Shots, live check, review

- [x] 5.1 Capture the shot list of design.md "UI design" in `frontend/screenshots/ui-item-reorder-answer/` by `.agents/zshots.md`, including the before crop from `main`; shot 2 has a hint on the marked entry and shot 7 a correct result.
- [x] 5.2 Write the live-check content for LC1 to LC12 of design.md for the PR block.
- [x] 5.3 Run the code review gate with `code-gate-reviewer` and `visual-reviewer` together; a fresh test-diff `reviewer` checks the diff of every existing test named in design.md "Tests" against its scenarios.

## Workflow follow-up

- Run the code review gate as 5.3 says, and the full 3-project `test-runner` run after the last slice.
- The orchestrator files or comments the follow-up for the 64 KiB answer limit (proposal D16).
- Archive the change in the same PR after code approval; sync the deltas and verify scenario coverage.
- Mark the PR ready for the final code owner review.
