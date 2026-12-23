# Tasks

Test titles start with the scenario ID. Frontend-only change: no "Failing tests" section and no test review. Existing tests stay unchanged.

## 1. Keep early input (frontend)

- [ ] 1.1 Append the forced-order tests of design.md "Tests" at the end of `items/free-text/ControlledView.test.tsx` (`[web-item-free-text/R5-S1]`) and `items/gapFill/ControlledView.test.tsx` (`[web-student-content/R4-S2]`); run them on the unfixed code and record each failure in the implementer's report.
- [ ] 1.2 `items/free-text/entry.tsx`: set `reported.current = true` before `onAnswer(next)` in the change handler, with the comment of design.md. The test of 1.1 passes.
- [ ] 1.3 `items/gapFill/entry.tsx`: add the `lastChange` guard of design.md. The test of 1.1 passes.
- [ ] 1.4 Add the gap-fill case for a change of the gap count with a static parent (`[web-student-content/R4-S2]`, at the end of the file); it passes.

## 2. Checks (frontend)

- [ ] 2.1 One uncommitted forced-order check of each of dropdown, test, true-false, matching, reorder, word box, sort and numeric; the result goes into the implementer's report and the PR. Fix a failing type here if the fix is as small as the ones above (no edits in `items/test/` or `items/numeric`), otherwise report it for a new issue.
- [ ] 2.2 `npm run lint`, `npm run format:check`, `npm run build`, `npm test`, `scripts/check-scenario-coverage.sh`, and targeted Playwright (`--project=desktop-chromium --grep-invert zshots`): `itemFreeTextAnswer`, `itemGapFill`, `answerResultLayout`.
- [ ] 2.3 Full Playwright suite on all 3 projects, run by the test-runner before the code gate.

## Workflow follow-up

- [ ] Code review gate.
- [ ] Archive the change in the same PR.
- [ ] Mark the PR ready for the final code owner review.
