# Tasks

Frontend-only change: no "Failing tests" section and no test review task. One small slice.

## 1. The load error keeps the panel's height

- [ ] 1.1 Before any production change, take the before crop (design.md "Shot list", shot 2) into `frontend/screenshots/ui-join-panel-error-step/before/` by `.agents/zshots.md`. Done when the PNG exists and shows the load error with the table header under it.
- [ ] 1.2 Add the e2e test "[web-teacher-students/R4-S18] The panel keeps one height from loading to no link" to `frontend/e2e/studentsJoinLink.spec.ts`: students mocked, the join-link answers held; at 1280 and 360, `en` and `ru`, compare the panel's height and the table's `y` through loading, load error, retry pending (after a real click on "Try again") and no link. Run it on the unchanged code. Done when it fails there on the height, with the numbers recorded.
- [ ] 1.3 In `frontend/src/pages/JoinLinkPanel.tsx` pass `reserve` whenever `link === undefined`. Done when the 1.2 test passes on `phone-safari` first, then `desktop-chromium` and `phone-chrome`.
- [ ] 1.4 Edit the two tests of `frontend/src/pages/StudentsJoinLink.test.tsx` as design.md "Existing tests this change edits" says. Done when the file's tests pass.
- [ ] 1.5 Run lint, the format check, the unit tests, the build and `scripts/check-scenario-coverage.sh --strict`. Then run `studentsJoinLink`, `errorBanner` and `statusRegions` with `--grep-invert zshots` on `phone-safari` first, then `desktop-chromium` and `phone-chrome`. Done when all pass.
- [ ] 1.6 Take the after shots (design.md "Shot list", shots 1 and 3 to 5) by `.agents/zshots.md` and carry out live-check items 1 to 4. Done when the five PNGs exist and each item's result is recorded.

## Workflow follow-up

- Run the code review.
- The main agent then runs the full Playwright suite on all 3 projects, once, before the code gate.
- Code gate and visual review.
- Archive the change in the same PR, sync the deltas (`web-teacher-students` R4, `web-client` R31) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
