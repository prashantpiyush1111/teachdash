# Proposal

## Clarifications

All answers below were decided by the change-orchestrator in the unattended run on the engineer's delegation. The engineer was not asked.

1. **Test problem or product bug?** A product bug in `Button.module.css`, so no `skip_specs` and the frontend flow. Reason: the icon sits below the label's centre whenever the visible label has fewer lines than the hidden reserved label in the same grid cell, and users get this with no forced width (Chromium, `ru`, browser text size 20px at 320: 8.6 px).
2. **The fix?** One declaration, `align-items: center`, on the shared `.labels` rule; no token change. Reason: the shown label is then centred in the cell that both labels share; with it injected, every forced width gives at most 1.1 px in Chromium and WebKit.
3. **Where does the scenario go?** web-client R29. Reason: the reserve of the busy label is that requirement's.
4. **How does the test stop depending on fonts?** It steps two buttons over a range of widths and expects centring within the present 2 px at each: the row button, which idle must have met both a wrapped label and a label with fewer lines than its reserve (busy it only has to be centred), and the "Add teacher" dialog's submit, busy, which must have met a busy label with fewer lines than the hidden idle one. No tolerance is raised, no assertion dropped. Reason: one fixed width gives a different line count with different fonts.
5. **Linux proof?** `gh workflow run ci.yml --ref e2e-busy-icon-linux` before the code gate; this test green on all 3 projects. Reason: a pull request does not run e2e.
6. **Shared rule or row actions only?** The shared `.labels` rule. Reason: the same cause also leaves the label of dialog and profile submit buttons at the top of the cell; nothing changes when both labels have the same number of lines.
7. **The busy row baseline?** Accept that a busy row button whose labels take a different number of lines moves its row baseline by 7.8 px from 64rem, and add no `order` rule. Reason: it was seen only with a forced width, never at 768-1920. The scenario promises no row baseline for a wrapped label.
8. **Screenshots?** Button crops, before and after, 320 px wide, `ru`: the idle row button at browser text size 20px and the busy "Add teacher" submit at 24px. Reason: nothing changes at 1280x800.
9. **How are the reserve's lines counted?** From the hidden label's own content, not from the height of a stretched box. Reason: the count must be right before and after the fix.
10. **What does web-client R29-S8 say?** The shown label, idle or busy, is centred in the button (within 2 px of its vertical centre), also when the hidden label takes more lines, and the icon of an icon-led row button is within 2 px of the label's centre.
11. **Spec critic round 1 (F1-F4)?** All four accepted: R29-S8 states the centring behaviour and its e2e test also holds the dialog submit, whose busy label is the shorter one; that button gets a before and after crop; the live check gets an `en` item. Reason: the row button's busy label is the longer one, so its busy check passes without the fix.

Not proven: which of the two line pairs (1 against 2, or 2 against 3) Linux gives at 180 px. Both give the same offset and have the same cause and fix.

### Research angles

- UI of the fix (`frontend-researcher`): `align-items: center` on the shared `.labels` fixes the offset in every measured case and is the minimal fix; equal line counts look as before; the one side effect is decision 7.

## Why

`main` is red: the test at `frontend/e2e/busyButton.spec.ts:329` fails on all 3 projects (#817, runs 51197095921 and 51199036918). It found a real bug: a button whose visible label has fewer lines than its hidden reserved label shows the label at the top of the cell, so the icon sits below the label's centre.

## What Changes

- The shared label grid of `Button` centres the shown label (`align-items: center`). No token, markup or copy change.
- web-client R29 gets scenario R29-S8.
- The failing e2e test is tagged with R29-S8 and steps the row button over a range of widths instead of one fixed width, and also the held "Add teacher" submit; a unit check of the CSS rule is added.

This is PR 1 of 2 for #817. **#817 stays open after the merge** for the other flaky tests: the PR text closes it, so the main agent reopens it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: R29 Busy button gets one scenario on where the shown label and its icon sit.

## Out of Scope

- The other flaky tests of #817, including `russianFit.spec.ts:64` (R15-S6) and `profile.spec.ts:423` (R5-S6), which also fail on phone-safari on `main`.
- The row baseline of wrapped labels (decision 7).

## Impact

`frontend/src/ui/Button.module.css`, `frontend/src/ui/Button.test.tsx`, `frontend/e2e/busyButton.spec.ts`. No backend, API, dependency or migration.
