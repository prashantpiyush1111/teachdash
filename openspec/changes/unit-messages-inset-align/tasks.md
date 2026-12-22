# Tasks

## 1. Inset message alignment (frontend)

- [x] 1.1 In the existing `[web-item-test/R5-S5]` test of `frontend/e2e/itemTestAnswer.spec.ts`
  (`en` and `ru`), assert that the message's text starts within 1 CSS px of the text of an idle
  and of a checked option row of question 2 (design.md, "Proof"). Verify before 1.2: on
  `desktop-chromium` both runs fail at the new assertion.
- [x] 1.2 Change `.inset` and add `.inset svg` in `frontend/src/ui/UnitMessages.module.css`
  (design.md, "Decisions"). Verify: both `R5-S5` runs pass.
- [x] 1.3 Run `itemTest.spec.ts`, `itemTestAnswer.spec.ts`, `itemMatching.spec.ts` and
  `itemMatchingAnswer.spec.ts` on `desktop-chromium` with `--grep-invert zshots`.
  Verify: all pass, and `scripts/check-scenario-coverage.sh` passes.

## 2. Full suite, shots and live check (frontend)

- [x] 2.1 The `test-runner` runs the full suite on all 3 projects. Verify: it reports no
  failure, including `R5-S5` on `phone-chrome` and `phone-safari` (its 360 CSS px proof).
- [x] 2.2 Take the final shots of design.md "Shot list" into
  `frontend/screenshots/unit-messages-inset-align/`; the temporary `zshots` spec is not
  committed. Verify: every shot of the list exists (the numeric one only if #860 is on the
  base).
- [ ] 2.3 Write the PR "Live check" block from design.md "Live-check items" with
  `scripts/flow/pr-block live-check`. Verify: the PR description has the block.

## Workflow follow-up

- Code review gate.
- Archive the change in the same PR.
- Mark the PR ready for the final code owner review.
