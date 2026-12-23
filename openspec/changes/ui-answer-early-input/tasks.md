# Tasks

Test titles start with the scenario ID. Frontend-only change: no "Failing tests" section and no test review. Existing tests stay unchanged.

## 1. Keep early input (frontend)

- [x] 1.1 Append the forced-order tests of design.md "Tests" at the end of `items/free-text/ControlledView.test.tsx` (`[web-item-free-text/R5-S1]`) and `items/gapFill/ControlledView.test.tsx` (`[web-student-content/R4-S2]`); run them on the unfixed code and record each failure in the implementer's report.
- [x] 1.2 `items/free-text/entry.tsx`: set `reported.current = true` before `onAnswer(next)` in the change handler, with the comment of design.md. The test of 1.1 passes.
- [x] 1.3 `items/gapFill/entry.tsx`: add the `lastChange` guard of design.md. The test of 1.1 passes.
- [x] 1.4 Add the gap-fill case for a change of the gap count with a static parent (`[web-student-content/R4-S2]`, at the end of the file) with both runs of design.md "Tests": the parent keeps the old `answer`, and the parent passes a different one; they pass.

## 2. Checks (frontend)

- [x] 2.1 One uncommitted forced-order check of each of dropdown, test, true-false, matching, reorder, word box, sort and numeric, as design.md "Tests" forces the order: one dispatch in the host's `useLayoutEffect` commits a change. Each mounts an `answer` that does not fit, so the report effect has work to do, and asserts that the press had already called `onAnswer` right after the dispatch (before the report effect) and that the change is in the final answer. Per type, mounted `answer` and dispatch:
  - dropdown: none; native value setter and a bubbling `change` on a select;
  - test, true-false: none; `click` on a radio;
  - numeric: none; native value setter and a bubbling `input`;
  - reorder: none; `click` on a bank unit;
  - matching: one right text, shorter than the left list (`['яблоко']`); `click` on the paired left item, which undoes the pair;
  - word box: one word for two gaps (`['cat']`); `click` on the filled gap, which empties it;
  - sort: one list for two columns (`[['cat']]`); `click` on the placed word, which takes it back.

  The result goes into the implementer's report and the PR. Fix a failing type here if the fix is as small as the ones above (no edits in `items/test/` or `items/numeric`), otherwise report it for a new issue.
- [x] 2.2 `npm run lint`, `npm run format:check`, `npm run build`, `npm test`, `scripts/check-scenario-coverage.sh`, and targeted Playwright (`--project=desktop-chromium --grep-invert zshots`): `itemFreeTextAnswer`, `itemGapFill`, `answerResultLayout`.
- [x] 2.3 Full Playwright suite on all 3 projects, run by the test-runner before the code gate.

## Workflow follow-up

- [ ] Code review gate.
- [ ] Archive the change in the same PR.
- [ ] Mark the PR ready for the final code owner review.
