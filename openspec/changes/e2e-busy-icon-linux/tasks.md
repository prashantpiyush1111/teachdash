# Tasks

## 1. Centre the shown button label (frontend)

- [ ] 1.1 In `frontend/e2e/busyButton.spec.ts`, put `[web-client/R29-S8]` at the start of the title of the test at line 329 and replace only its last step (the fixed 180px) with the two width sweeps of design.md "Decisions" (the row button, and the held "Add teacher" submit), keeping every other assertion. In `frontend/src/ui/Button.test.tsx` add a `[web-client/R29-S8]` check next to the R29-S2 one that `.labels` has `align-items: center`. Verify before 1.3: on macOS both fail on the unfixed code, the e2e test at the centring assertions of both buttons on `desktop-chromium` and `phone-safari`; record the offsets for the PR "Proofs" block.
- [ ] 1.2 Before the fix, take the two "before" crops of design.md "Shot list" (row button, busy dialog submit) into `frontend/screenshots/e2e-busy-icon-linux/before/` with a temporary `zshots` spec that is not committed. Verify: both files exist.
- [ ] 1.3 Add `align-items: center` to the `.labels` rule of `frontend/src/ui/Button.module.css`, nothing else. Verify: the two tests of 1.1 pass.
- [ ] 1.4 Run `busyButton.spec.ts` on `desktop-chromium`, `phone-chrome` and `phone-safari` (with `--grep-invert zshots`), the frontend unit tests, `npm --prefix frontend run lint`, `npm --prefix frontend run format:check` and `scripts/check-scenario-coverage.sh`. Verify: all pass; a known flaky test of #817 that fails is named in the record and not fixed.

## 2. Full suite, shots and Linux proof (frontend)

- [ ] 2.1 The `test-runner` runs the full suite on all 3 projects. Verify: the R29-S8 test passes on all 3; any other failure is named, and a known flaky test of #817 is not fixed here.
- [ ] 2.2 Take the two "after" crops of design.md "Shot list" into `frontend/screenshots/e2e-busy-icon-linux/`; the temporary `zshots` spec is not committed. Verify: all four crops exist.
- [ ] 2.3 Write the PR "Live check" block from design.md "Live-check items" with `scripts/flow/pr-block live-check`. Verify: the PR description has the block.
- [ ] 2.4 Linux proof, after the branch is pushed and before the code gate: `gh workflow run ci.yml --ref e2e-busy-icon-linux`. The target is all 3 e2e jobs green. Verify: the R29-S8 test is green in the `desktop-chromium`, `phone-chrome` and `phone-safari` jobs; the run id, the offsets of 1.1 and the name of any other known flaky test of #817 that failed (not fixed here) are in the PR "Proofs" block (`scripts/flow/pr-block proofs`).

## Workflow follow-up

- Code review gate.
- Archive the change in the same PR.
- Mark the PR ready for the final code owner review.
- The main agent reopens #817 after the merge (it stays open for the other flaky tests).
