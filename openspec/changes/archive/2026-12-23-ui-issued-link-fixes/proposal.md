# Proposal: ui-issued-link-fixes (#563, PR 1 of 2)

## Clarifications

The run is unattended. The log is in `.agents/reports/ui-issued-link-fixes/clarify.md`. All decisions below were made by the main agent on the engineer's delegation.

Scope and limits:

- **M1** In scope: the focused link field starts at the beginning, clipboard feedback is tied to its link, the whole link is selected on iOS Safari after a failed copy, `/join` in web-client R36-S27, one status region in the join-link panel that stays while the box is swapped, and the 75 character cap of the notes (see D2).
- **M2** Out, PR 2: `hashchange`, the `EMAIL_TAKEN` mark, the web-auth R7-S5 wording and the web-client R31-S11 cleanup. `JoinPage.tsx` is not edited.
- **M3** Keep the rule of #565: a repeated Copy delays its status by about 100 ms and cancels it when the link changes.
- **M4** A raw `ch` breaks design rule C3; a new token needs web-client R24, `tokens.test.ts` and a `design-code.md` row, and `.agents/design/` is not edited in this run. If no existing token fits, the cap is left out with a follow-up text.
- **M5** No token, radius or shadow is changed; no new dependency.

Decisions after research:

- **D1** One stable box: `JoinLinkPanel` renders one `<Panel>` for all its states and swaps the content; `IssuedLink` gets an optional `bare` prop (no box of its own); the message status region is a fixed child of the box. The copy status keeps its own region. The danger alert is rendered beside the region, not instead of it. Reason: the only option that keeps the same element and the same look; web-client R31-S11 stays true as written; easiest to undo (one prop).
- **D2** The notes cap is left out. Reason: no existing token fits, a raw `ch` breaks C3, a new token needs web-client R24, `tokens.test.ts` and `design-code.md`; also `75ch` would be wider than the text area (by calculation), so it would do nothing. The follow-up text is under "Out of scope". This is a deviation from the issue (Engineer must look).
- **D3** After a failed copy the whole link is selected and the field shows its start. Reason: the issue asks that the field start at its beginning, and web-admin-teachers R3-S3 keeps "whole link selected".
- **D4** Copy feedback carries its link: `CopyStatus` is `'idle'` or a link with its result, shown only for the current link; the cancel runs in a layout-effect cleanup. Reason: a layout effect alone does not close the case where the write settles before the commit. The 100 ms rule and its tests stay.
- **D5** web-client R36-S27: the below-64rem condition stays for the pages listed today; `/join` is added as a public page at both widths, signed out and signed in as each role, with the band language select. Research found no behaviour that differs from this.
- **D6** Specs: web-client R36 (S27 only), web-teacher-students R4, web-admin-teachers R3. The shared box behaviour on the password links of `/teacher/students` (web-teacher-students R3, modified by #868) is not restated there.
- **D7** Shots: the agreed set of the research report; "full retake" in the issue means the agreed set (`.agents/zshots.md`).

Decisions after critique round 1 (`frontend-spec-critic-1.md`):

- **C1** The critic's F1-F6 are accepted as proposed.
- **C2** F1: both pages mount a new box per link (`key` with the link), so the "no focus, no selection" result of web-admin-teachers R3-S11 is stated for the new box; the unit run on one reused element checks no status and no selected text only.
- **C3** The existing test `ui/IssuedLink.test.tsx:161` gets one new expected value (`{link, result}` instead of `'copied'`) because of D4; the critic judged that it does not weaken web-client R31-S8. It is a changed existing test (Engineer must look).
- **C4** web-admin-teachers R3-S13 (caret at the start when the box moves) stays: it is the same defect on the third focus path.

Decisions after code review round 1 (`code-gate-reviewer-1.md`, `visual-reviewer-1.md`, `reviewer-1.md`):

- **V1** `code-gate-reviewer` F1 is fixed in this PR: web-admin-teachers R3-S13 gets a second run, where a box that moves after a failed copy keeps the whole link selected. No new scenario and no change of the requirement text. Reason: otherwise the persisting message says the link is selected while nothing is. An approved spec changed, so the spec gate is asked again.
- **V2** `visual-reviewer` F1: the shot `students-join-link-create-failed-en` is added.
- **V3** `code-gate-reviewer` F3 and `visual-reviewer` F2 and F3 are outside this PR and go to a follow-up: the `design-code.md` sentence about `Panel`, and the 7px height and alert width of the load-error state, which existed before this change.
- **V4** `frontend-spec-critic-3` F10 is outside this PR (already on `main`) and goes to a follow-up: a Copy still pending when the box moves to its row is dropped, with no feedback, although web-admin-teachers R3-S8 says Copy feedback persists.

## Research

One angle, `frontend-researcher-1` (the issued-link box, the join-link panel, `/join`):

- Notes cap: no existing token fits; `75ch` at 16px is about 728px, wider than the box.
- Field start: set the caret before `focus()` and `scrollLeft = 0` after it, also on the restore and failed-copy paths.
- Stale clipboard feedback still happens today when the write settles between the owner's update and the effect cleanup (confirmed by running the real component).
- iOS selection: `setSelectionRange(0, link.length)` after `select()` is harmless; not confirmed on a device.
- `/join` renders no signed-in navigation at any width or role; no behaviour difference found.
- One stable panel-owned box gives the status region without changing the look.

## Why

The issued-link box shows the end of a focused link, a pending copy can mark another person's link, and the join-link panel's "created" and "off" messages mount together with their status region, so a screen reader may skip them. `/join` is missing from the scenario that says public pages have no signed-in navigation.

## What Changes

- The focused link field starts at the beginning of the link, after "Create link", after a retried load and when the box moves (not while the copy-by-hand message is shown (`result === 'manual'`), see the next point).
- After a failed copy the whole link is selected, also on iOS Safari, and its start is visible; a box that moves while the copy-by-hand message is shown (`result === 'manual'`) keeps it selected.
- A clipboard write started for one link never shows its result on another link's box.
- The join-link panel keeps one box and one message status element in all its states. No visible change.
- web-client R36-S27 names `/join`. No behaviour change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: R36, only scenario R36-S27.
- `web-teacher-students`: R4, new scenarios R4-S14 to R4-S17; the requirement text is unchanged.
- `web-admin-teachers`: R3, new scenarios R3-S11 to R3-S13. The requirement text is over 500 characters, so it is shortened in this change with no behaviour change: the note's content moves to R3-S1 and the reasons for a missing pin to R3-S9.

web-client R31-S11 ("the message is a status inside the box that appears") stays true as written: the message is still a status inside the box, and "the box that appears" is the box's new content. Its cleanup is for PR 2 and waits for #880, which modifies R31. web-client R31, web-teacher-students R1-R3, web-admin-teachers R2 and R7 and web-auth are not modified here, because open PRs (#868, #878, #880) modify them.

## Out of scope

- A follow-up (V3): the `design-code.md` sentence under "Components/Data table" about `Panel`, and the height step and alert width of the join panel's load-error state.
- PR 2 of this issue, after #878: the `hashchange` check on `/join`, the `EMAIL_TAKEN` mark and the web-auth R7-S5 wording.
- PR 2 also, after #880: the cleanup of web-client R31-S11 (its "box that appears" wording).
- The 75 character cap of the notes (D2). **Engineer must look.** The exact follow-up text:
  - token `--note-width: 50ch` (a measure in the element's own font);
  - `design-code.md` row under `#Tokens/Layout`: `| --note-width | 50ch | max width of a note or hint under a control or in a box |`;
  - web-client R24-S1 count 93 to 94 naming it, R24-S2 value; `styles/tokens.test.ts`;
  - `max-inline-size: var(--note-width)` on `.note` (`ui/IssuedLink.module.css`), on the join panel's no-link text (a `Panel` paragraph rule) and on the question-list group hint of #886 (replaces its `--hint-width`);
  - measure in the browser first.
- `.agents/design/` and `JoinPage.tsx` are not edited.

## Impact

- `frontend/src/ui/IssuedLink.tsx`, `frontend/src/pages/JoinLinkPanel.tsx` and their tests, `frontend/src/frame.test.tsx`, `frontend/e2e/studentsJoinLink.spec.ts`. In `ui/Panel.tsx` only the comment changes.
- `JoinLinkPanel.tsx` is edited only in its render part: #878 edits its two error-text lines.
- No API, backend, migration, token or dependency change.
- This PR does not finish #563. The issue stays open for PR 2. The flow scripts write `Closes #563` into the PR, so the issue must be kept open, or reopened, at the merge.
