# Tasks

Frontend-only change: no "Failing tests" section and no test review task. Two slices, then verification. While the temporary zshots spec exists, Playwright runs use `--grep-invert zshots`. "Unit tests" means Vitest with the scenario ID at the start of the title.

## 1. Focus, gone states and the parts list

- [ ] 1.1 Before any production change, take the three before crops (design.md "Shot list"; the tree crop includes the hovered unmarked wrapped link) into `frontend/screenshots/ui-lesson-page-leftovers/before/` by `.agents/zshots.md`. Done when the PNGs exist.
- [ ] 1.2 K (design decision 1) with the unit tests of web-content-items/R1-S42 in `LessonPage.test.tsx`. Done when they pass, including the run with no unsaved changes.
- [ ] 1.3 B1 and B4 (decisions 2 and 3) with the unit tests of web-content-structure/R11-S15 and the new runs of web-content-items/R1-S38. Done when they and the `PartDialogs.test.tsx` R11 and R12 tests pass.
- [ ] 1.4 R and B2 (decisions 5 and 4) with the unit tests of web-content-structure/R9-S5 (moved-focus run), R12-S11, R12-S12 and web-content-items/R1-S6 (moved-focus run), one per retry. Done when they pass and the existing retry tests are unchanged and green.
- [ ] 1.5 C1, H and N (decisions 6 and 7) with the unit tests of web-content-structure/R9-S43 and R20-S30 (`LessonPageActions.test.tsx`) and R12-S10 (`LessonPage.test.tsx`). Done when they pass.

## 2. History state, announcement, tree padding and delete banner

- [ ] 2.1 E and F (decisions 8 and 9) with the unit tests of web-content-structure/R20-S31 and the new assertions of R20-S27 in `LessonPageActions.test.tsx`. Done when they pass.
- [ ] 2.2 D (decision 11) and the three test edits of design.md "Existing tests this change edits". Done when `ItemDialogs.test.tsx` passes and the R3-S20 test of `items.spec.ts` passes on desktop-chromium.
- [ ] 2.3 F4 (decision 10) with the e2e test of web-content-structure/R19-S20 in `lessonMarks.spec.ts`. Done when it fails without the padding and passes with it on desktop-chromium, and the R19 tests of that file stay green.

## 3. Verification

- [ ] 3.1 Run lint, the format check, the unit tests, the build and `scripts/check-scenario-coverage.sh --strict`. Done when all pass.
- [ ] 3.2 Run the targeted e2e files (`lessonMarks`, `items`, `parts`) on desktop-chromium. Done when they pass.
- [ ] 3.3 Take the final shots (design.md "Shot list") and carry out the four live-check items. Done when the PNGs exist and each item's result is recorded.

## Workflow follow-up

- Run the code review.
- The main agent then runs the full Playwright suite on all 3 projects, once, before the code gate.
- Code gate and visual review.
- In the PR block "Decisions to check" put the `design-code.md` edit of the last comment of #816: in Components/Tree (lesson tree) replace "part rows are `--row-action-size` high" with "part rows are at least `--row-action-size` high, with `--space-adjacent` above and below a wrapped name".
- Archive the change in the same PR, sync the deltas (`web-content-structure` R9, R11, R12, R14, R19, R20; `web-content-items` R1, R3) and verify scenario coverage.
- Mark the PR ready for the final code owner review. The PR closes #568.
