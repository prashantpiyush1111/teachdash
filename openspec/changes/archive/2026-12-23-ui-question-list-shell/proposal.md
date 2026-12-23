# Proposal: ui-question-list-shell (#753)

## Clarifications

The run was unattended. The questions are in `.agents/reports/ui-question-list-shell/clarify.md`.

Decided by the main agent on the engineer's delegation:

- **M1** A refactoring first: no visible change except the points named in the issue and its comments. Existing scenarios keep their meaning; no assertion of an existing test gets weaker.
- **M2** The cap of the group hint width needs a new measure token, a MODIFIED web-client requirement and a `design-code.md` row; it is left out unless existing means do it within the design rules. The exact text a follow-up needs is logged under "Engineer must look".
- **M3** No token, radius or shadow is changed or deleted. No new dependency.
- **M4** If the change is too large for one reviewable PR, it is split: the shell for all five editors first, preview picks by stable ids second (same issue).
- **M5** Everything else is decided from the issue, specs and code, and logged.

Decided in the unattended run:

- **O1** The numeric dialog body is not changed in this PR (open PR #860 modifies web-item-numeric R1, which holds that text). The shell takes the copy as props, so numeric keeps its text until the second PR of this issue, after #860 is merged.
- **O2** Two PRs. PR 1: the shell for five editors, the test dialog body, the CSS gaps, the reorder chip icon, the redundant layout effect. PR 2: the preview picks by stable ids and the numeric dialog body.
- **O3** Test dialog body: en "Question {{number}} and its options are removed from the editor. The item changes when you save."; ru «Вопрос {{number}} и его варианты удаляются из редактора. Задание изменится, когда вы сохраните.» with U+00A0 after «и» from the start, so that it also passes the rule of open PR #863. Title, buttons, order and focus are unchanged.
- **O4** The gap between the Add row and the list-level lines stays per editor (sort `--space-adjacent`, the others `--space-group`): no visible change (M1).
- **O5** The shell owns its CSS module (`items/rowList/RowList.module.css`); existing editor tests change only class imports and CSS file paths, no assertion, except the edits the CSS move forces with the same expected values: the counter class check in `test/Editor.test.tsx` is split per module, the row-divider patterns in the reorder and sort tests name the shell class `.row`, and every negative class assertion on a shell-owned class reads the shell's module, so that none passes vacuously; the body assertion of R1-S11 compares the raw text, which proves its U+00A0 (`design.md`, decision 9). A change of existing tests is a run decision; a fresh reviewer checks the test diff at the code phase.
- **O6** No scenario for the gap and chip slips: they are measures no spec states, as in PR #806 and #818. The only spec delta is web-item-test R1 (R1-S11). No ADDED requirement.
- **O7** Mapper: each editor keeps its `messages.ts` and its own resync compare and reset; only the identical helpers (`generic`, `addOnce`, `firstCode` with the code list as a parameter) move to `items/rowList/`. The existing messages tests stay byte-identical.
- **O8** These differences stay parameters: min/max, focus target after Add and remove, fallback selector, scroll after Add (reorder and sort only), status region (none in numeric and sort), group `aria-describedby`, before-list slot, `ol` events, over-limit counter, list-end gap. `removing` stays owned by the editor, whose resync closes the dialog.
- **O9** (M2) The hint width cap is left out: no existing token fits (`--reading-width` is wider than the column) and a raw `ch` value breaks project-rules C3.
- **O10** PR 2 only: picks by a side map inside `items/test/`, because the Editor does not render the preview (`ui/EditorPane.tsx`), so the way described in the issue comment is not possible. Nothing in PR 1 prepares for it.
- **O11** If #863, #860, #882 or #878 lands first, the branch merges `main` (no force-push) and resolves the small overlaps. `items/numeric/entry.tsx` and `items/true-false/entry.tsx` are not edited.
- **O12** This PR does not finish #753: PR 2 has the preview picks and the numeric dialog body. The issue must stay open (or be reopened) after the merge.
- **O13** (critic F3). The flow scripts write `Closes #753` into the PR and orchestrators do not edit the description by hand, so the merge closes the issue; the main agent reopens #753 right after the merge (as done for the first PR of #817) or changes the line to "Part of #753" itself before the merge, but only after the `archived` approval, because `gate-check` reads the issue number from `Closes #753`. Written in the proposal and in "Decisions to check".
- **O14** (code phase) The edits of the existing tests are exactly those of `design.md`, decision 9; a fresh `reviewer` checked them (`reviewer-1.md`, no findings).
- **O15** (code phase) `[web-item-reorder/R2-S34]` failed once in the PR CI (run 51245545591) in its setup helper `markedEntry`. It is the known flaky test of #815, whose fix is in open PR #863 (3ca85bc1); this PR neither causes it nor repeats the fix, so that the two branches do not both change the helper.

## Research

One angle, `frontend-researcher-1` (the UI of the five editors): a shared shell can own the group frame, the row head with Up, Down and Remove, the Add row with counters and list lines, the remove dialog and the focus map with no behaviour change if the differences of O8 stay parameters; row content, resync, error state and the message mappers stay in the editors. The full difference table is in design.md.

## Why

The multiple choice, numeric, true-false, reorder and sort editors each copy the same question-list shell. A fix or a later change (a hint cap, a counter gap) has to be made five times, and the copies have already drifted (#753 and its comments).

## What Changes

PR 1 of the issue (this change):

- One shared shell under `frontend/src/items/rowList/`, used by the five editors: the labelled group, the row head with Up, Down and Remove behind the confirmation dialog, the Add row with its counters, the list-level lines, the focus after Add, remove and move, and the dialog. No visible change from the extraction.
- The multiple choice editor's remove dialog gets an accurate body that names the question number and says the item changes on save (today it says "This cannot be undone.", which is not true before Save).
- Reorder: the over-limit count line and the total counter put `--space-inline` between the icon and the text, as the error lines do; the icon of a wrapped over-limit chip stands on the first line.
- The redundant layout effect of the multiple choice View (`items/test/entry.tsx`) is removed, since `ui/AnswerFrame.tsx` reads the layout itself. No visible change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-item-test`: R1, only the dialog text of scenario R1-S11.

## Out of scope

- PR 2 of this issue: the preview picks of the multiple choice editor kept by stable question and option ids (picks by a side map inside `items/test/`, O10), and the accurate body of the numeric editor's remove dialog (web-item-numeric R1, after #860).
- The cap of the group hint width (O9). **Engineer must look.** The exact text a follow-up needs:
  - token `--hint-width: 60ch` (about 75-80 characters of `--text-small`; inferred, measure in the browser; precedent `--answer-width: 10ch`);
  - `design-code.md` row under `#Tokens/Layout`: `| `--hint-width` | `60ch` | the group hint of a question-list editor |`;
  - web-client R24: in R24-S1 "a literal list of 93" becomes 94, naming `--hint-width`; in R24-S2 add "`--hint-width` `60ch`"; `styles/tokens.test.ts` (the count at about line 144 and the value list); one AND in a question-list editor scenario (or web-content-items): "the group hint is at most `--hint-width` wide".
- The other copies of parts of the shell: the matching editor's ids and focus map, the word box editor's chips and count line.
- The five `messages.ts` mappers beyond the three identical helpers, and the resync of each editor.

## Overlap with open PRs

Checked on 2026-12-23 with `gh pr diff`.

- #860 modifies web-item-numeric R1, R3, R4 (adds R5, R6) and `items/numeric/entry.tsx`: this change modifies no numeric requirement and does not edit that file.
- #878 modifies web-item-test R2 and web-item-numeric R2: this change modifies web-item-test R1 only.
- #882 modifies web-item-true-false R1, R4 (adds R5, R6) and `items/true-false/entry.tsx`: not touched here.
- #863 modifies no item spec; it touches `en.json`, `ru.json` and `items/reorder/Editor.test.tsx`, which this change edits too.
- #868, #871 also touch `en.json` and `ru.json` in other keys.

Whatever lands first, the branch merges `main` (O11).

## Impact

- Frontend only: `items/rowList/` (new), the five `items/*/Editor.tsx` and their CSS modules, the five remove dialogs (deleted), `items/test/entry.tsx`, `i18n/en.json` and `ru.json` (`items.test.removeDialog.body`), five `Editor.test.tsx` files (imports, CSS paths, shell-owned classes, the two dialog bodies, one added assertion).
- No backend, API, schema or dependency change.
- This change does not finish #753 (O12). The PR description carries `Closes #753` from the flow scripts, so the main agent reopens #753 after the merge, or changes the line to "Part of #753" itself before it (O13).
