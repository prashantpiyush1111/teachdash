# Tasks

Frontend-only change: no "Failing tests" section and no test review task. The added AND of R2-S34 is already covered by the two existing tests tagged `[web-item-reorder/R2-S34]` that call `expectRingAndHead` (the 25-blank-entries draft and the tall-text-area draft) in `frontend/e2e/itemReorder.spec.ts`; the third R2-S34 test (200 units) does not touch it; no test is added or changed. The full suite on all 3 projects is the `test-runner` role's.

## 1. Restore the head scroll margin

- [ ] 1.1 In `frontend/src/items/reorder/Editor.module.css` restore `.head { scroll-margin-block-start: calc(var(--focus-offset) + var(--border-width-strong)) }` with its comment from commit 78ee6dfc (`git show 78ee6dfc`), adding that the R2-S34 browser test (`itemReorder.spec.ts`) checks the rule. No other file changes.
- [ ] 1.2 Run lint, format check and build; run `npx playwright test e2e/itemReorder.spec.ts -g R2-S34` on `desktop-chromium`, `phone-chrome` and `phone-safari`, and `scripts/check-scenario-coverage.sh --strict`.
- [ ] 1.3 Live check (design.md "UI design"): the phone 360 x 640 and 412 case with a tall text area, and the 1280 pane scrolled mid in `ru`.

## Workflow follow-up

- Linux proof after the fix is pushed: `gh workflow run ci --ref fix-reorder-head-e2e` once; read the e2e jobs of all three projects; the R2-S34 tests green on desktop-chromium, phone-chrome and phone-safari, recorded in the PR. If the dispatch is denied or refused, name the unproven Linux run as a risk in the PR (design.md "Linux proof and risk").
- Run the full 3-project `test-runner` run after the last slice, and the code review gate (`code-gate-reviewer`; F9 of PR #767 is explained in design.md).
- PR block "Decisions to check": "Engineer must look" the reversal of F9's round-2 fix of PR #767 (undo: revert the CSS rule and the AND); routine: the researcher's skipped full source read, the Linux proof route, #808 (R6-S7 flake, not part of this change).
- Archive in the same PR after code approval; sync the delta (MODIFIED `web-item-reorder` R2) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
