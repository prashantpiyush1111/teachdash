# Proposal: ui-join-page-fixes (#563, PR 2 of 2)

## Clarifications

The run is unattended. The log is in `.agents/reports/ui-join-page-fixes/clarify.md`. Every item below was decided by the main agent on the engineer's delegation.

Scope and limits:

- **G1** In scope, `/join` (`JoinPage.tsx`, web-auth R7): `hashchange` drops the old token's state and checks the new token; the `EMAIL_TAKEN` mark goes when the person types (R7-S9 is extended); the R7-S5 wording ("full width below `64rem`"); focus after a form-level failure on the join form and on the signed-in "Join" button, with the existing `useFieldErrors` means.
- **G2** Small follow-ups, each only if its requirement is free and it stays small: the join-link panel keeps the load error and a focused "Try again" until the answer; a pending "Copy" is not dropped without a message when the box moves, and a moved box never says "It is selected" while nothing is; a test run of web-admin-teachers R3-S13 after a successful "Copy".
- **G3** Out: the items under "Out of scope". No edit of `.agents/design/`.
- **G4** The token of the link is a secret: it reaches no log, request URL or storage that it does not reach today. No token (design), radius, shadow or dependency change.
- **G5** A requirement that an open PR modifies is not modified here; edits in a file an open PR changes are minimal.

Before research:

- **O1** Focus after a failure needs nothing of #889: `rememberFocus` and `endRequest` are on `main`, and the join form calls `endRequest` in its own error handler. `useFieldErrors.ts`, `useSubmit.ts`, `ErrorWithRetry.tsx` and `Button.tsx` are not edited.
- **O2** A join request already sent is never aborted (the backend may have done it). While it runs, a new link waits: a join that worked opens the cabinet, a failed one lets the page check the new link.
- **O3** A pending preview of the old token is aborted and its late answer changes nothing.

After research:

- **D1** The outer `JoinPage` owns the token (read at mount and on `hashchange`) and renders a keyed inner view, so the check, banner, refusal, pending preview and typed values go together. The key is a counter, never the token. The same token again changes nothing. A fragment with no token shows the incomplete-link message of R7-S3.
- **D2** Typed values are dropped with the old link, as when the link is opened anew. Keeping them would carry a password over to another teacher's link and lift six fields; easiest to undo.
- **D3** A running join (visitor or signed-in student) holds the new link; only a failed join releases it. A join that worked opens the cabinet, also through the retry of a failed session load (R7-S16). With two changes the last link wins. The failure of the old join is not shown when a new link waits: it was about the old link.
- **D4** After a link change focus goes to the new page title, never `<body>` (`design-code.md#Accessibility`).
- **D5** `EMAIL_TAKEN`: typing in the email field removes the banner and the mark together (the banner is the field's description and is about the refused email). An edit of another field keeps both.
- **D6** Focus after a form-level failure: `rememberFocus` before the request, `endRequest` in the page's own error callback, for every failure that keeps the form except `EMAIL_TAKEN` (focus goes to the email field). The signed-in "Join" button gets a `<Form>` around it, so the same means work also in WebKit. No shared hook is edited (O1).
- **D7** The join form's fields are disabled while the request runs, as the profile forms do and #889 does for login: an email edited meanwhile would get the mark of an email that was never refused. This goes beyond the issue's text, whose comment names it as a fact.
- **D8** Join-link panel: "Try again" keeps the alert and the focused button (`ErrorWithRetry` `busy`) until the answer; the R4-S10 text follows. A second identical failure is not announced again, as on the other pages; this departs from `accessibility-patterns.md` "Live regions".
- **D9** `issuedLink.copyByHand` becomes one text that makes no claim about a selection.
- **D10** A "Copy" pending when the box moves: the pending result travels with the owner's existing `focusMemoryRef`, only for the same link, not in a module-level map (a one-time link must not stay in module memory, and the ref has the right owner and lifetime). The moved box shows the result; after a failed write it selects the link only if focus is inside the box. A closed box, another link and a newer press drop it as today (R3-S11).
- **D11** Unit test runs for the two surviving mutants of `ui/IssuedLink.tsx`: `result === 'manual'` changed to `!== undefined`, and `repeatWaiting.current = false` removed from the drop effect.
- **D12** Specs: web-auth R7 (S5, S9, S12, S13 and new scenarios for the link change), web-auth R8 (S5 and the held new link), web-teacher-students R4 (S10), web-admin-teachers R3 (S8, S13 or a new scenario). No ADDED requirement.
- **D13** Shots: the three crops of the research report.

After critique round 1:

- **C1** The leftovers are recorded before the gate: #816 (the `Panel` sentence with its exact text, and the notes cap with its token), #899 (the 7px step, web-client R31-S11; first recorded in #567, which #880 closed without them), #158 (a second link on `/set-password`). The focus after a join that worked while the session load failed is fixed here instead (C2), so nothing of #563 is left without an issue and #563 can close at the merge.
- **C2** When a join worked and the session load then failed, the page title takes focus, for the visitor and the signed-in student: the pressed control is gone. R7-S16 is extended. It is the same defect on the same page and requirement, one effect, and smaller than a follow-up.
- **C3** After a join that answered with success a new link stays held; "Try again" of the failed session load opens the cabinet. If that retry ends with no session (anonymous), the hold ends and the newest link is checked. This completes D3.
- **C4** The critic's other findings are accepted as proposed: a follower box keeps the followed promise as its current press; R8-S1 says "no visitor form"; R3-S14 gives the closed box, the other link and the newer press a WHEN and an observable Then; the new and untested branches of `ui/IssuedLink.tsx` are checked by mutation.
- **C5** The restore sentence of `design-code.md` ("in the forms that opt in") is left to #889, which rewrites it to "every form". If this PR merges first, the sentence names only the two profile forms until #889 merges; nothing else to do.

After the merge of `main` (#889 and #880, merge commit 4f593996):

- **C6** `main` was merged with a normal merge commit. The only conflict was the end of `JoinPage.test.tsx`; both sides are kept. web-auth R7 and R8, web-teacher-students R4 and web-admin-teachers R3 are unchanged on `main` since the branch started, so the approved delta stands as it is. #889 brought the "every form" sentence, so C5 is done, and its "email field on a taken email at join" is what D6 does.
- **C7** #889 gave `useSubmit.run` an `onEnd` argument. The join form and the signed-in button end the focus request through it, as the course and lesson dialogs do, not in their own error callback. This replaces the second half of O1 and D6's "in the page's own error callback"; the behaviour of the scenarios is the same.
- **C8** After a failed retry the join-link panel focuses "Try again" only when focus has not moved elsewhere, checked with the shared `focusUnmoved` of `main`, which the other lists use after a retry that loads: the button is kept now (D8), so a person can move on while the retry runs and is not pulled back. Dropping the panel's own refocus was tried and rejected: an existing assertion of R4-S10 (focus lost during the retry comes back) would have had to go. After a retry that loads, focus moves as R4-S10 says, as before.

In code review round 4:

- **C9** The R4-S10 delta got the exception for a focus the teacher moved after the spec approval (c2a2719e..b1addd52), in code review round 4, because C8 and its test already behave so; no other scenario changed. Decided by the change-orchestrator in the unattended run on the engineer's delegation.

## Research

One angle, `frontend-researcher-1` (the join page, the join-link panel, the issued-link box):

- A new link: a keyed inner view is smaller and safer than resetting each state. A join that worked must not release the hold at once, or it could lose its way to the cabinet (C3 says when it ends).
- `EMAIL_TAKEN`: one flag drives the banner and the mark; it is cleared only on submit today.
- Focus after a failure: the existing restore fits both the form and, with a `<Form>` around it, the signed-in button; no shared file changes.
- Panel retry: two lines; the pending retry look already exists.
- Pending "Copy": a moved box drops it through its cleanup; about 20 lines in `IssuedLink.tsx` carry it.

## Why

Pasting a second join link into the same tab leaves the first link on screen; after a failed join focus falls to `<body>`; the `EMAIL_TAKEN` mark stays on an email the person already changed. The panel's "Try again" and a pending "Copy" of a moving box lose focus or their message.

## What Changes

- `/join` follows a changed fragment: the new token is checked and nothing of the old link is left. A running join holds the change until it fails; after a join that worked it stays held until the session load ends with no session.
- The `EMAIL_TAKEN` banner and mark go when the person types in the email field.
- After a failed join focus returns to the control that had it; the join form's fields are disabled while the join runs.
- When a join worked and the session load then failed, the page title takes focus.
- web-auth R7-S5 says the submit button is full width below `64rem`. No behaviour change.
- The join-link panel's "Try again" keeps the alert and its focus until the answer.
- A pending "Copy" shows its result in the moved box; the copy-by-hand text no longer says that the link is selected.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-auth`: R7 (the requirement text, S5, S9, S12, S13, S16, new S21 to S25) and R8 (S1, S5, new S8). The R7 text gains a sentence about a changed token. To stay under 500 characters it loses the quoted heading (R7-S5 has it), "none preselected" (R7-S5), "a hint and options sorted by shown name" (R7-S5, R7-S20) and "Empty fields SHALL be marked and block sending" (R7-S18); no behaviour change.
- `web-teacher-students`: R4, scenario R4-S10.
- `web-admin-teachers`: R3, scenario R3-S13 and new R3-S14.

No requirement that an open PR modifies is modified (web-auth R2, web-client R29, R31, R32, R42, web-admin-teachers R1, R2, R6, R7, web-teacher-students R1 and the others of the overlap check).

## Size

No ADDED requirement. The change touches `/join` and, as small follow-ups of the same issue, the issued-link box and the join-link panel. It is one PR: each follow-up is a few lines in one file, none adds a requirement, they were all left over from #563's own reviews, and with them #563 can be closed.

## Out of scope

- The `design-code.md` sentence about `Panel`, under "Components/Data table": recorded in #816 (https://github.com/teachdash-org/teachdash/issues/816#issuecomment-7983768285). **Engineer must look**: no agent edits `.agents/design/`. Replace the sentence that begins "Its states with no link in it (loading, load error, no link) use `Panel` in `src/ui`" with:

  > All its states (loading, load error, no link, the link) use one `Panel` in `src/ui`: the same box (a `<section>`, surface fill, `--color-divider` edge, `--radius`, `--space-group` padding, at most `--content-width`); the link state puts `IssuedLink` with `bare` in it, which adds no box of its own; its optional `reserve` text keeps the height of the state that follows (a hidden copy of that text plus the room of a button below it), so nothing under the panel jumps.

- The 7px height step of the join panel's load-error state: `ui/ErrorWithRetry.module.css` is shared; it is in #899 (https://github.com/teachdash-org/teachdash/issues/899).
- The 75 character cap of the notes: it needs a new token. Recorded with its token in #816 (https://github.com/teachdash-org/teachdash/issues/816#issuecomment-7983768285).
- The web-client R31-S11 wording cleanup: #880 modifies R31. It is in #899 (https://github.com/teachdash-org/teachdash/issues/899).
- Focus moves after a retry that loads without a check, here and on eight other pages: #900 (https://github.com/teachdash-org/teachdash/issues/900).
- #892: a separate issue, not part of this scope.
- `SetPasswordPage` also ignores a second link pasted into the same tab: recorded in #158 (https://github.com/teachdash-org/teachdash/issues/158#issuecomment-7983769789).
- The restore sentence of `design-code.md`, "Accessibility", "Focus after actions" ("in the forms that opt in", which names the two profile forms) did not name the join form and button: #889 rewrote it to "every form" (C5, C6).

This PR finishes the scope of #563 except the items above that are recorded in #816, #899, #900 and #158, so #563 can close at the merge.

## Impact

- `frontend/src/pages/JoinPage.tsx`, `pages/JoinLinkPanel.tsx`, `ui/IssuedLink.tsx`, the two `issuedLink.copyByHand` strings in `i18n/en.json` and `ru.json`, and tests (Vitest and `e2e/join.spec.ts`).
- Not edited: `useFieldErrors.ts`, `useSubmit.ts`, `ErrorWithRetry.tsx`, `Button.tsx` (#889 changed them on `main`), `AuthProvider.tsx`, `.agents/design/`, tokens.
- No API, backend, migration, token or dependency change.
