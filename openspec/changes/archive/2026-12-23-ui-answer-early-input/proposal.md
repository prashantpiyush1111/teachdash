# Proposal

## Clarifications

All decided by the main agent on the engineer's delegation (unattended run); no question was put to the engineer. Items 9 to 13 were decided by the orchestrator under the same delegation.

1. **Is the cause researched again?** No. Issue #892 proves it.
2. **Free text: a spec change?** No. web-item-free-text R5-S1 already says that a keystroke made before the report effect is not overwritten; the code does not meet it.
3. **Gap fill: a spec change?** Yes. web-student-content R4-S2 has no such sentence; R4 is MODIFIED, with no ADDED requirement.
4. **Regression tests?** They fail on today's code by a forced order, not by timing. The free-text R4-S6 test stays as it is.
5. **Another answer type that fails?** It belongs to this change if its fix is as small, otherwise it becomes a new issue.
6. **Visual change?** None expected: "no screenshots: no visual change".
7. **Other work?** No refactoring in `items/test/` and `items/numeric`. New tests avoid the files of PR #901.
8. **Research?** One `frontend-researcher`, on the other answer types and the effect order.
9. **The other 8 answer types** are covered by the code. No permanent test for them; one uncommitted forced-order check of each in the code phase, with the result in the implementer's report and the PR.
10. **Forced order:** a stateful host in the test whose `useLayoutEffect` sets the value with the native setter and dispatches a native bubbling `input` event, under plain `render`. Not `MutationObserver` (under Testing Library's `render` it runs after the effects and passes on today's code). Not `fireEvent` (red too, but it logs `act` warnings).
11. **Probe** (temporary, deleted): with item 10 both Views fail on today's code (`''` instead of the text); with the issue's two fixes both pass, as do all tests of `items/free-text` and `items/gapFill`.
12. **Fix form:** the issue's two fixes; gap fill gets the same `lastChange` guard as numeric. A `useLayoutEffect` report, not tried, is not taken.
13. The frame never sets the answer back to `undefined` in a mounted View; a reload remounts it.
14. **Spec critique (F1 to F3, all accepted):** task 2.1 names per type the one action that commits a change and requires that it called `onAnswer`; the R4-S2 clause is limited to an unchanged `answer` and the gaps that remain; task 1.4 adds the case of a parent that passes a different `answer`.

Research angles: one, agreed for the run by the main agent (item 8). Conclusion: dropdown, test, true-false, matching, reorder, word box, sort and numeric are covered by the code; only free text and gap fill need a fix; a host `useLayoutEffect` under plain `render` forces the order; no visual change.

Overlap checked: no open frontend PR modifies web-student-content or web-item-free-text (#895, #901, #902, #905 modify other capabilities). #901 changes other test files of the two item folders, not the `ControlledView` test files.

## Why

In the free-text and gap-fill answer fields, text typed between the first render and the first report effect is replaced by the empty value of that effect (#892). The other answer types already guard against it.

## What Changes

- Free text: a keystroke made before the report effect is kept.
- Gap fill: the same, also across a change of the gap count.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-student-content`: MODIFIED R4; scenario R4-S2 says that a keystroke made before the report is not overwritten by it.

`web-item-free-text` has no delta: R5-S1 already requires it, and the fix makes the code meet it.

## Out of scope

- The other 8 answer types, unless the check of task 2.1 finds one that fails.
- `items/test/` and `items/numeric`.
- Moving the report effects to `useLayoutEffect`.
- Changes to existing tests, the free-text R4-S6 test included.

## Impact

`frontend/src/items/free-text/entry.tsx`, `frontend/src/items/gapFill/entry.tsx` and their `ControlledView.test.tsx`. No API, dependency, migration, i18n or visual change.
