# Shared answer result rows and unit messages

## Clarifications

Unattended run. There is no engineer to ask: every decision below is "decided by the main agent on the engineer's delegation". Sources: issues #825 and #741, `.agents/reports/ui-answer-result-rows/clarify.md` (the numbering 1 to 15 is its) and `.agents/reports/ui-answer-result-rows/frontend-researcher-1.md`.

### Engineer must look

- **10. The gap above "Send" (deviation from "no visual change").** Option A: `--space-block` (20 px) for every answer type; banner and "Send" are one block, banner to "Send" stays `--space-group`. For gap fill and dropdown "Send" moves 8 px lower. Rejected: a per-type opt-in (a registry field). Undo: one CSS value. Decided by the main agent on the engineer's delegation.

### Decisions

1. #825 also closes #741: fixed in the shared component; the PR body closes #741 if possible (how: decision 14). Reason: #741's offset is in the rows that are being shared. Decided by the main agent on the engineer's delegation.
2. All comments of #825 are in scope: the label slot and the sent-value slot; messages per control and as a block; a stated token for the frame's gap above "Send"; the undefined `styles.sent` (dropdown, gap fill); the icon-size offset. Gap fill, dropdown and matching all move onto the shared parts. Reason: they are all part of the issue. Decided by the main agent on the engineer's delegation.
3. #827 (`itemChanged`) is out of scope, but the shared rows must not make it hard (rows with a sent value, no mark, no right answer). Reason: it is its own issue. Decided by the main agent on the engineer's delegation.
4. #533 to #539 must be able to use the parts without copying CSS; only what this issue uses is built. Reason: later types are the reason to share, but nothing is built ahead of them. Decided by the main agent on the engineer's delegation.
5. Small spec deltas only for what a user sees (the edges, the gap above "Send"); the rest is Vitest. Reason: an extraction is invisible and has no scenario. Decided by the main agent on the engineer's delegation.
6. No engineer to ask: take the option easiest to undo and log it. All findings are fixed in this PR. Decided by the main agent on the engineer's delegation.
7. API, option A: `ui/ResultRows({label, layout: 'line'|'stacked'})`, `ResultRow({mark, label, sent?, rightAnswer?})`, `ui/UnitMessages({messages, inset?})`, `withSlot(line, node)`, shared `isMarkList` and `isAcceptedList` in `items/`. Reason: the three types keep their present look and later types copy no CSS. Decided by the main agent on the engineer's delegation.
8. The right-answer slot is wrapped in a `div`, not a `p`, so a later type can put a list there (#533, #537). No visible effect. Decided by the main agent on the engineer's delegation.
9. The edge, option A: the mark box is `--icon-size` wide with the 16 px icon centred. Reason: text and result word share one start edge and no icon size changes. Decided by the main agent on the engineer's delegation.
10. See "Engineer must look".
11. `styles.sent` is dropped. Reason: no CSS module defines it and there is nothing to style. Decided by the main agent on the engineer's delegation.
12. No new or changed token and no new copy. `mark` stays required now; #827 makes it optional. Reason: existing tokens fit (decision 3 for `mark`). Decided by the main agent on the engineer's delegation.
13. The extraction lands first and is pixel-diffed against `main` (an empty diff is expected), then the two visible changes. Reason: a "no change" diff cannot be read once the visible changes are mixed in. Decided by the main agent on the engineer's delegation.
14. #741 is closed by `closes #741` in the one-line message of a commit of this branch, because `pr-draft` writes only one `Closes` line. Decided by the main agent on the engineer's delegation.
15. The spec delta is `web-student-content` R4 (gap) and R5 (edge), MODIFIED only. Reason: nothing another capability states changes. Decided by the main agent on the engineer's delegation.

## Research

One angle, `frontend-researcher-1.md`: the copied rows and messages of the three answer types, the icon offset, the gap above "Send", and the fit of #827 and #533 to #539. Conclusion: extract `ui/ResultRows` and `ui/UnitMessages` with one `layout` and one `inset` variant; fix the 4 px offset with an `--icon-size` wide mark box; put `--space-block` above "Send" for all types; drop `styles.sent`; no new token and no new copy. The px values are computed from CSS and tokens, not measured in a browser.

## Why

Gap fill, dropdown and matching each hold their own copy of the per-unit result rows and of the unit messages, and six more item types (#533 to #539) would copy them again. In all copies the row text starts 4 px left of the result word above it (#741), and "Send" sits closer to a matching view than the view's own lists sit to each other.

## What Changes

- The three types use shared result rows and shared unit messages from `ui/`, and shared result guards and the sentence slot helper in `items/`. No visible change from this part.
- The row text now starts where the item result word starts, on the student's lesson page and the teacher's results page.
- The gap between an answer view and the banner or "Send" grows from `--space-group` to `--space-block` for every answer type.
- The class reference to the undefined `styles.sent` is removed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-student-content`: R4 (scenario R4-S19, the gap above "Send") and R5 (scenario R5-S9, the start edge of the rows).

## Impact

- `frontend/` only: new `ui/ResultRows` and `ui/UnitMessages`, a small module in `items/`, the gap-fill, dropdown and matching entries and their CSS modules, `ui/AnswerFrame`.
- No backend, API, Flyway, dependency, token or i18n change.
- Closes #825 and #741.

## Out of scope

- #827 (rows after `itemChanged`).
- Any part that only #533 to #539 would use, and those types themselves.
- Moving `listOf` (the `Intl.ListFormat` fallback) out of gap fill, the `answer` shape checks of each type, and the other copies of `visuallyHidden`.
- Any change of icon size, token or copy.
