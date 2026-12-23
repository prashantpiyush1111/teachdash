# Proposal: ui-question-preview-picks (#753)

## Clarifications

The run was unattended. The questions are in `.agents/reports/ui-question-preview-picks/clarify.md`.

Decided by the main agent on the engineer's delegation:

- **M1** The multiple-choice preview in the editor keeps the teacher's picks by stable question and option ids: typing into a blank question, moving or removing a question or an option never shifts a pick. A side map inside `items/test/` (agreed direction, PR 1 O10). Payload, projection and the student's answer mode stay index-based and unchanged.
- **M2** The numeric remove dialog gets the accurate body, en and ru (web-item-numeric R1).
- **M3** Every other point of the issue is stated: done in PR 1, done here, or left out with the holding issue.
- **M4** No new measure token, no token/radius/shadow/dependency change, no edit in `.agents/design/`, no shell refactoring beyond M1 and M2.

Decided in the unattended run:

- **O1** A pick whose question or option leaves the preview (removed, text cleared, repeated text) is dropped and does not come back, as R3-S8 says today.
- **O2** No change to the registry contract (`EditorProps`, `ViewProps`): web-content-items R7 is modified by open PR #902, so a new contract prop would overlap with it.
- **O3** Open PRs checked 2026-12-23 by their delta specs: none modifies a web-item-test or web-item-numeric requirement.
- **O4** (research OQ1) Mechanism: a module-level `WeakMap<object, number>` in `items/test/identity.ts`. The Editor links the question and option objects of the current payload to its rows' ids by position, during render after the resync block; `project` copies the id to the content object it builds; the View keys its local picks, its React keys and the radio `name` by id, with the index as fallback for content without ids. Content shape, payload and the controlled mode are unchanged. Not in an effect and not only on emit: a Save answer replaces the payload objects and would drop all picks. Rejected: a registry contract (overlaps #902, a generic contract for one type), matching contents in the View (a heuristic, two equal questions cannot be told apart).
- **O5** The mechanism needs the Editor to render before the preview (JSX order in `ui/EditorPane.tsx`). Pinned by component tests over the real `EditorPane`: move, Discard, pick, type; pick, Save 200, picks stay; first Save, pick, type.
- **O6** (OQ2) Spec edits: web-item-test R3 (body, S3 radio name wording, S8) and R4 (body, S1), web-item-numeric R1 (S9). No ADDED requirement.
- **O7** (DQ1) Numeric body: en "Question {{number}} and its answer are removed from the editor. The item changes when you save."; ru «Вопрос {{number}} и его ответ удаляются из редактора. Задание изменится, когда вы сохраните.» with U+00A0 after «и». Title, buttons, order and focus unchanged. A draft no Russian speaker has read.
- **O8** Existing assertions that state the old rule flip: `items/test/Preview.test.tsx` "Down: Question 1" run, and the two numeric dialog bodies. This follows from the issue and the changed scenarios; a fresh `reviewer` checks the test diff at the code phase.
- **O9** Two edits within one preview delay need no special case: ids do not depend on timing. After a list reload with another order from another tab, ids are by position (as today).
- **O10** (OQ3, OQ4) No open issue holds the hint width cap or the true-false `offsetHeight` read (searched); #919 holds both. The matching ids and the word box chips are other shapes, not question-list copies named in the issue: left as they are, no issue.
- **O11** frontend-spec-critic round 1 (F1-F6): all fixed as proposed. The lesson preview page loads its own payload objects, so it has no ids and stays by index (corrects the research).
- **O12** (code phase) The phrases that left the requirement texts of R3 and R4 still stand in scenarios with tests (R3-S1, R4-S3, R4-S4, R4-S6). Only the place of the hint above the options (R3-S1) had no assertion: a new test is added, no existing test is edited for it.
- **O13** (code phase) Design decision 7 said that the raw comparison of the numeric dialog test proves the U+00A0. It cannot, since Vitest reads the character as a space (`vite.config.ts`); the existing test `[web-client/R15-S5]` proves it over the raw `ru.json` (checked by mutation). Decision 7 is corrected; the text is unchanged.
- **O14** (code review F1) The last line of R4-S8 said "the preview's markup holds no `data-*` attribute", but the preview box around the `View` has had `data-surface` before this change. It now says "the `View`'s markup in the preview", and the R4-S8 test walks the whole preview box: nothing in it has a `data-*` attribute, and the box itself has only `data-surface` (spec critique F7). No production code changed.

## Research

One angle, `frontend-researcher-1` (how the preview can keep picks by identity, and what else of #753 is open): a module-level `WeakMap` inside `items/test/`, filled by the Editor during render, does it with no registry or `EditorPane` change and no change of the payload or content shape; the way of the issue comment (the Editor passes `answer` and `onAnswer`) is not possible, because `ui/EditorPane.tsx` renders the preview; the numeric dialog body follows the test and true-false pattern; the other points of #753 are done except the hint width cap.

## Why

The multiple-choice preview keeps its picks by index, so typing into a blank question, moving or removing a question, or removing an option puts the teacher's picks on other questions and options (#753, comment from #533). The numeric remove dialog still says "This cannot be undone.", which is not true before Save.

## What Changes

PR 2 of the issue (this change), after PR 1 (#886):

- In the editor preview of a multiple-choice item, a pick follows its question and option through edits and moves made in this editor. It is dropped when its question or option leaves the preview. A Save keeps the picks.
- The numeric editor's remove dialog gets an accurate body that names the question number and says the item changes on save, in `en` and `ru`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-item-test`: R3 (body, R3-S3, R3-S8) and R4 (body, R4-S1, new R4-S7 and R4-S8): picks by identity in the editor preview.
- `web-item-numeric`: R1, only the dialog text of scenario R1-S9.

## Points of issue #753

| Point | State |
|---|---|
| One shared shell (head, dialog, add row with counter, ids, focus map, copy as props) for test and numeric | done in PR 1 (#886) |
| The 400 mapper keyed by the ids of the Save press, named among the copied parts | done in PR 1 (#886): the identical helpers are shared, each type keeps its own mapper |
| The shell covers true-false (#469), reorder (#470) and sort (#471) too | done in PR 1 (#886) |
| One accurate remove dialog body instead of "This cannot be undone." | test: done in PR 1 (#886); numeric: done here; true-false, reorder and sort already had it |
| The count line and the counters put `--space-inline` between icon and text (from #806 and #822) | done in PR 1 (#886) |
| The alert icon of a wrapped over-limit chip of the reorder editor stands on the first line (from #822) | done in PR 1 (#886) |
| The redundant `offsetHeight` effect in `items/test/entry.tsx` | done in PR 1 (#886) |
| The preview keeps its picks by stable question and option ids (from #533) | done here. The way the comment describes (the Editor holds the picks and passes `answer` and `onAnswer`) is not possible, since `ui/EditorPane.tsx` renders the preview, not the Editor |
| Cap the width of the group hint (from the review of #755) | left out: needs a new measure token (M4); held by #919 |

Not a point of the issue, found on the way: a similar `offsetHeight` effect in `items/true-false/entry.tsx`, held by #919. The matching editor's ids and the word box chips are other shapes, not question-list copies named in the issue, and are left as they are (O10).

With this change #753 is finished.

## Out of scope

- The group hint width cap and the true-false `offsetHeight` effect (#919).
- Picks of other item types' previews, the student page and the answer mode, which stay by index.
- Any change to the payload, the projected content's shape, the API or the registry contract.
- Any new or changed token, radius, shadow or dependency, and any edit in `.agents/design/`.

## Overlap with open PRs

Checked on 2026-12-23 by their delta specs.

- None of #902, #905, #907 and #913 modifies a web-item-test or web-item-numeric requirement (O3).
- #902 and #905 touch `en.json` and `ru.json` in other keys. Whatever lands first, the branch merges `main` (no force-push).

## Impact

- Frontend only: `items/test/identity.ts` (new), `items/test/Editor.tsx`, `items/test/entry.tsx`, `items/numeric/Editor.tsx` (one argument), `i18n/en.json` and `ru.json` (`items.numeric.removeDialog.body`), tests in `items/test/Preview.test.tsx` and `items/numeric/Editor.test.tsx`.
- No backend, API, schema, migration or dependency change.
