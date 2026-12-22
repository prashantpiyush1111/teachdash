# Tasks

Frontend-only change: no "Failing tests" section and no test review task. One small slice. Assertions are added to existing tests; nothing is removed or weakened.

## 1. The unassign warning

- [x] 1.1 Before any production change, take the before crop (design.md "Shot list", shot 1) into `frontend/screenshots/ui-unassign-warning/` by `.agents/zshots.md`. Done when the PNG exists and shows the old text.
- [x] 1.2 Change only `courseStudents.unassign.body` in `frontend/src/i18n/en.json` and `frontend/src/i18n/ru.json` to the texts of design.md "Copy" (minimal edits: open PRs edit these files). Done when `parity.test.ts` and `copyRules.test.ts` pass.
- [x] 1.3 Add a literal-text assertion of the `en` body to the `[web-course-students/R1-S13]` test in `frontend/src/pages/CourseStudents.test.tsx`, and of the `ru` body to the `[web-course-students/R2-S1]` test in `frontend/e2e/courseStudentsFit.spec.ts`; keep the existing assertions. Done when both tests pass.
- [x] 1.4 Run lint, the format check, the unit tests, the build, `scripts/check-scenario-coverage.sh --strict` and the targeted Playwright run of `courseStudentsFit` on `desktop-chromium` with `--grep-invert zshots` (it also covers the unchanged fit and zoom scenarios R2-S2 and R2-S4). Done when all pass.

## 2. Full suite, shots and live check

- [x] 2.1 Run the full Playwright suite on `desktop-chromium`, `phone-chrome` and `phone-safari` (test-runner). Done when it passes, with the numbers of the run recorded.
- [x] 2.2 Take the three after crops of design.md "Shot list" (idle, busy, error) into `frontend/screenshots/ui-unassign-warning/` by `.agents/zshots.md`, and carry out live-check items 1 to 4. Done when all four PNGs of the shot list exist and each item's result is recorded.

## Workflow follow-up

- Run the PR-level reviews (code gate, visual).
- Archive the change in the same PR, sync the delta (`web-course-students` R1 and R2) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
