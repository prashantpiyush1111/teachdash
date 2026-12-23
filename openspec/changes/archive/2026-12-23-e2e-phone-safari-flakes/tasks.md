# Tasks

A tooling change with `skip_specs: true`: no "Failing tests" section, no Red step, no tests gate. Only files under `frontend/e2e` change; if a fix needs `frontend/src`, stop and report. No assertion is removed or loosened, no timeout, retry, skip or fixed sleep is added.

"Forced order" below: in a temporary, uncommitted copy or patch of the real changed test, with the research's project and hold, the test fails without the fix with the original error at the original assertion and passes with it. Source of the holds: "Hold techniques" in the local, not committed `.agents/reports/e2e-phone-safari-flakes/clarify.md`. In short:

- Draft autofocus (phone-safari): `MessagePort.postMessage`, React's scheduler, held once a textarea is in the DOM until a textarea takes focus, 500 ms cap.
- Dialog focus return and h1 focus (phone-safari): React's `MessageChannel` tasks held by an init script and released one by one.
- `online` listener (phone-safari, `--repeat-each=5`): the scheduler task posted while the login form is in the DOM held 1.5 s.
- 401 (phone-chrome, `--repeat-each=3`): 1 s wait between the click and the URL check in `openResults`.
- Tooltip (desktop-chromium, en and ru): 600 ms wait before Escape.
- New tab (phone-chrome, three runs): wait for network idle in the tab before the URL check.

## 1. Draft autofocus

- [x] 1.1 Add the Title-focused helper to `e2e/itemSetup.ts`; call it from the ten `pick*` helpers and from `pickDraft` (design 1). A separate call at `itemTrueFalse.spec.ts:364`, `itemWordBox.spec.ts:448`, `itemSort.spec.ts:551` and `itemReorder.spec.ts:616` is not needed: those are URL checks after a `pick*` helper call, not inline picks, so the helper has already waited. Proof: forced order on `itemTest` R2-S9, `itemTrueFalse` R3-S15 and `itemWordBox` R2-S18; the `item*.spec.ts` files are green on all three projects.
- [x] 1.2 Fix round (code-gate F1): wait for the editor heading focus after a row tap below 64rem (design 1). Proof: forced order on `itemsPhone` R3-S23 (phone-safari).
- [x] 1.3 Fix round (reviewer round 2 F1): the same wait after the row tap in `itemGapFill` R11-S4 (design 1). Proof: forced order on `itemGapFill` R11-S4 (phone-safari).

## 2. `online` listener

- [x] 2.1 Add the listener-tracking helper and use it in `russianFit.spec.ts` R15-S6 and at the three dispatches of `publicFrame.spec.ts`. Proof: forced order on `russianFit` R15-S6 (phone-safari, 1.5 s hold).
- [x] 2.2 Prove the removal tracking at `publicFrame.spec.ts:410`. Proof: with the listener of the remounted login page held back, the helper waits for the new listener (the removed one does not count), and the same run with add-only tracking does not wait. If this cannot be shown, stop and report.

## 3. Single tests

- [x] 3.1 Wait for the opener to be focused after the dialog closed (design 3): "Rename: Vocabulary" in `parts` R9-S41; the pressed button at `parts.spec.ts:757` and `:852`; at `courseAssign.spec.ts:151` "Try again", not "Assign student" (the failed re-read removes "Assign student" and moves the focus to "Try again"). Proof: forced order on `parts` R9-S41 and on `courseAssign` R1-S18 (if the latter does not fail, record that and keep the wait); the two `parts` siblings have no failing proof (the race passes their check wrongly), only the test staying green.
- [x] 3.2 `profile` R5-S6: wait for the h1 to be focused before the `blur()`. Proof: forced order.
- [x] 3.3 `studentResults` R5-S10, first load: hold the 401 until the address is checked. Proof: forced order (phone-chrome, 1 s wait).
- [x] 3.4 `partsPhone` R12-S9: move the pointer to (0, 0) after the dialog is visible; assert the Close tooltip hidden before Escape (states the premise only, no guard: the pointer move is the fix). Proof: forced order (desktop-chromium, 600 ms wait before Escape), and `--repeat-each=200 --workers=12` on desktop-chromium with no failure.
- [x] 3.5 `studentCourses` R1-S2: `context.route` for the new tab and an h1 check in it. Proof: forced order (phone-chrome, wait for network idle).
- [x] 3.6 Fix round (code-gate F2): move the h1 focus wait into `goToProfile` (design 4). Proof: forced order on `profile` R2-S1 and again on R5-S6 (phone-safari).
- [x] 3.7 Fix round: probe the tooltip race in `parts` R9-S40, R9-S41 and `partsPhone` with a 600 ms wait before Escape; not needed: no test failed, nothing changed.

## 4. Checks

- [x] 4.1 Proof: `npm --prefix frontend run lint`, `npm --prefix frontend run format:check`, `npm --prefix frontend run build` (type-checks `e2e` through `tsconfig.node.json`) and `scripts/check-scenario-coverage.sh` pass; `git diff --stat main...HEAD -- frontend/src` is empty; no temporary proof patch is left.
- [x] 4.2 Full suite on desktop-chromium, phone-chrome and phone-safari by the `test-runner`. Proof: its summary; any failure is explained.
- [x] 4.3 A fresh test-diff `reviewer` checks the changed approved tests: no assertion removed or loosened. Proof: its report with no open finding to fix in the PR.
- [x] 4.4 On the final head before the code gate run `gh workflow run ci.yml --ref e2e-phone-safari-flakes`. Proof: the run URL with green e2e jobs, noted as "no regression only, not proof that a rare flake is gone".
- [x] 4.5 Publish `scripts/flow/pr-block proofs <file>`: the proofs above, the strength per test and the limits. Proof: the PR description shows the block.
- [x] 4.6 Publish `scripts/flow/pr-block decisions <file>`: the change of approved tests and the run decisions. Proof: the PR description shows the block.
- [x] 4.7 One comment on #817 with `scripts/flow/issue-comment`: the unproven tests of proposal Clarifications 8 and what was learned. Proof: the comment URL.

## Workflow follow-up

- Code review gate.
- Archive the change in the same PR.
- Mark the PR ready for the final code owner review. The main agent reopens #817 after the merge.
