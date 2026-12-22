# Shared answer result rows, unit messages and the changed item

## Clarifications

Unattended run. There is no engineer to ask: every decision below is "decided by the main agent on the engineer's delegation". Sources: issues #825 and #741, `.agents/reports/ui-answer-result-rows/clarify.md` (the numbering 1 to 19 is its) and `.agents/reports/ui-answer-result-rows/frontend-researcher-1.md`.

### Engineer must look

- **10. The gap above "Send" (deviation from "no visual change").** Option A: `--space-block` (20 px) for every answer type; banner and "Send" are one block, banner to "Send" stays `--space-group`. For gap fill and dropdown "Send" moves 8 px lower. Rejected: a per-type opt-in (a registry field). Undo: one CSS value. Decided by the main agent on the engineer's delegation.
- **16. Scope change: #827 is done here** (supersedes decision 3 and the #827 part of 12). See Decisions.
- **17. A changed item shows no per-unit rows.** The visible behaviour of changed items and the expected result of existing scenarios and tests change, because the issue asks for it.
- **18. Done in `ui/AnswerFrame`, not as an `itemChanged` prop.** This deviates from the letter of the issue.

### Decisions

1. #825 also closes #741: fixed in the shared component; the PR body closes #741 if possible (how: decision 14). Reason: #741's offset is in the rows that are being shared. Decided by the main agent on the engineer's delegation.
2. All comments of #825 are in scope: the label slot and the sent-value slot; messages per control and as a block; a stated token for the frame's gap above "Send"; the undefined `styles.sent` (gap fill only: the issue comment also names dropdown, which already renders a bare `span`); the icon-size offset. Gap fill, dropdown and matching all move onto the shared parts. Reason: they are all part of the issue. Decided by the main agent on the engineer's delegation.
3. Superseded by decision 16. #827 (`itemChanged`) is out of scope, but the shared rows must not make it hard (rows with a sent value, no mark, no right answer). Reason: it is its own issue. Decided by the main agent on the engineer's delegation.
4. #533 to #539 must be able to use the parts without copying CSS; only what this issue uses is built. Reason: later types are the reason to share, but nothing is built ahead of them. Decided by the main agent on the engineer's delegation.
5. Small spec deltas only for what a user sees (the edges, the gap above "Send"); the rest is Vitest. Reason: an extraction is invisible and has no scenario. Decided by the main agent on the engineer's delegation.
6. No engineer to ask: take the option easiest to undo and log it. All findings are fixed in this PR. Decided by the main agent on the engineer's delegation.
7. API, option A: `ui/ResultRows({label, layout: 'line'|'stacked'})`, `ResultRow({mark, label, sent?, rightAnswer?})`, `ui/UnitMessages({messages, inset?})`, `withSlot(line, node)`, shared `isMarkList` and `isAcceptedList` in `items/`. Reason: the three types keep their present look and later types copy no CSS. Decided by the main agent on the engineer's delegation.
8. The right-answer slot is wrapped in a `div`, not a `p`, so a later type can put a list there (#533, #537). No visible effect. Decided by the main agent on the engineer's delegation.
9. The edge, option A: the mark box is `--icon-size` wide with the 16 px icon centred. Reason: text and result word share one start edge and no icon size changes. Decided by the main agent on the engineer's delegation.
10. See "Engineer must look".
11. `styles.sent` is dropped. Reason: no CSS module defines it and there is nothing to style. Decided by the main agent on the engineer's delegation.
12. No new or changed token and no new copy. `mark` stays required now; #827 makes it optional (this #827 part is superseded by decision 16: `mark` stays required). Reason: existing tokens fit (decision 3 for `mark`). Decided by the main agent on the engineer's delegation.
13. The extraction lands first and is pixel-diffed against `main` (an empty diff is expected), then the two visible changes (decision 16 adds the changed item as a third, after them). Reason: a "no change" diff cannot be read once the visible changes are mixed in. Decided by the main agent on the engineer's delegation.
14. #741 is closed by `closes #741` in the one-line message of a commit of this branch, because `pr-draft` writes only one `Closes` line. Decided by the main agent on the engineer's delegation.
15. The spec delta is `web-student-content` R4 (gap) and R5 (edge), MODIFIED only. Reason: nothing another capability states changes (decisions 16 to 18 add the changed item to the delta). Decided by the main agent on the engineer's delegation.
16. Scope change, supersedes decision 3 and the #827 part of 12. The issue author merged #827 into #825 at 11:04Z on 2026-12-22 (after this run's scope was set) and closed #827 as not planned. `Closes #825` would lose the work, so it is done here. Alternative: split it out again to a new issue, against the author's choice. Undo: drop slice 3. "Engineer must look". Decided by the main agent on the engineer's delegation.
17. With `itemChanged` true the student page shows the neutral note and the item result line, and no per-unit rows, for every type. Reason: the rows of the old answer can pair with the wrong unit of the current content; the sent answer still stands in the View's own controls where it fits. Rejected: B (rows without mark and right answer), C (gap fill B, the others as decided). "Engineer must look". Decided by the main agent on the engineer's delegation.
18. Done once in `ui/AnswerFrame` (it does not render `AnswerResult` when `itemChanged`), not as a prop `itemChanged` on `AnswerResultProps`. Reason: one rule for all types, and #533 to #539 cannot forget it. It deviates from the letter of the issue (it names the prop) and reaches the same result; the prop can be added when a type needs another behaviour. "Engineer must look". Decided by the main agent on the engineer's delegation.
19. The teacher's results page keeps its rows, marks and right answers for a changed item. Reason: it draws the item as it was answered. Decided by the main agent on the engineer's delegation.
20. Code gate, visual review round 1: the gap between "Reload" and "Send" stays 12 px as on `main`, and the state joins the shot list (12). Inline controls that touch on wrapped lines at 360 px are on `main` too and go to #696. Reason: neither is changed by this PR. Decided by the main agent on the engineer's delegation.

## Research

One angle, `frontend-researcher-1.md`: the copied rows and messages of the three answer types, the icon offset, the gap above "Send", and the fit of #827 and #533 to #539. Conclusion: extract `ui/ResultRows` and `ui/UnitMessages` with one `layout` and one `inset` variant; fix the 4 px offset with an `--icon-size` wide mark box; put `--space-block` above "Send" for all types; drop `styles.sent`; no new token and no new copy. The px values are computed from CSS and tokens, not measured in a browser. #827 was merged into #825 after this research (decision 16).

## Why

Gap fill, dropdown and matching each hold their own copy of the per-unit result rows and of the unit messages, and six more item types (#533 to #539) would copy them again. In all copies the row text starts 4 px left of the result word above it (#741), and "Send" sits closer to a matching view than the view's own lists sit to each other. After the teacher edits an item, the rows of the old answer can mark and correct the wrong unit of the current content (#827, merged into #825).

## What Changes

- The three types use shared result rows and shared unit messages from `ui/`, and shared result guards and the sentence slot helper in `items/`. No visible change from this part.
- The row text now starts where the item result word starts, on the student's lesson page and the teacher's results page.
- The gap between an answer view and the banner or "Send" grows from `--space-group` to `--space-block` for every answer type.
- The class reference to the undefined `styles.sent` is removed.
- A changed item on the student's lesson page shows the note and the item result line, and no per-unit rows. The teacher's results page is unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-student-content`: R4 (scenario R4-S19, the gap above "Send") and R5 (scenario R5-S9, the start edge of the rows; R5-S5 and the new R5-S10, no rows for a changed item).
- `web-item-dropdown`: R6 (R6-S6, no rows for a changed item).
- `web-item-matching`: R6 (R6-S6, the same).
- `web-course-students` has no delta: R6-S5 and R6-S6 already say the results page keeps the rows of a changed item.

## Impact

- `frontend/` only: new `ui/ResultRows` and `ui/UnitMessages`, a small module in `items/`, the gap-fill, dropdown and matching entries and their CSS modules, `ui/AnswerFrame`, a comment on `AnswerResultProps` in `items/registry.ts`.
- No backend, API, Flyway, dependency, token or i18n change.
- Closes #825 (with the scope merged from #827) and #741.

## Out of scope

- An `itemChanged` prop on `AnswerResultProps` (decision 18).
- Any part that only #533 to #539 would use, and those types themselves.
- Moving `listOf` (the `Intl.ListFormat` fallback) out of gap fill, the `answer` shape checks of each type, and the other copies of `visuallyHidden`.
- Any change of icon size, token or copy.
