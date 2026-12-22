# Tasks

A frontend-only change: no "Failing tests" section; the only test review is of the two existing tests that change (task 2.2). Each group lands its own tests with `[web-teacher-students/R5-S<m>]` at the start of the title; tests and code are reviewed together at the code gate. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots`. Each group is one slice for the `frontend-implementer`. `web-teacher-students` is already in `FRONTEND_CAPABILITIES`. Status messages are asserted by their text, not by `findByRole('status')` (design.md decision 6).

## 1. The action, the dialog and the page

- [ ] 1.1 Before the first production-code change, take the before shot of the list (shot 1) by `.agents/zshots.md`; the file is in `frontend/screenshots/ui-remove-student/before/`.
- [ ] 1.2 `removeStudent` in `api/teacherStudents.ts`, `RemoveStudentDialog.tsx`, the "Remove" row action and the `students.remove.*` keys in `en` and `ru` (design.md decisions 1, 2, 7). Vitest (`StudentsPage.test.tsx`) passes for R5-S1, R5-S2, R5-S3, R5-S9 (with its 401 run), R5-S10 and R5-S11.
- [ ] 1.3 The result on the page: local drop, link box, message, reload and focus (design.md decisions 3 to 6). Vitest passes for R5-S4, R5-S5, R5-S6, R5-S7, R5-S8 and R5-S12.
- [ ] 1.4 Lint, format check, unit tests (including `copyRules.test.ts`) and build pass; the existing `StudentsPage` Vitest tests are unchanged.

## 2. Real browser

- [ ] 2.1 `frontend/e2e/students.spec.ts`: R5-S13 (360, `en` and `ru`, row and dialog), R5-S3 (focus after "Keep student" and Escape), R5-S4 and R5-S5 (focus and the message, mocked or real list), R5-S10 (second Escape while the `DELETE` is held).
- [ ] 2.2 In `students.spec.ts`, change the existing `[web-teacher-students/R2-S1]` and `[web-teacher-students/R3-S2]` tests: Tab goes "Password reset link", "Remove", the link box's field, Copy; no assertion is dropped or loosened (if one would have to be, stop and report). A fresh `reviewer` checks the diff of these two tests against the scenarios.
- [ ] 2.3 Lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict` pass; `students.spec.ts` passes on `desktop-chromium`, and its new tests once on `phone-chrome` and `phone-safari`.

## 3. Shots and live check

- [ ] 3.1 Capture the shot list of design.md "UI design" in `frontend/screenshots/ui-remove-student/` by `.agents/zshots.md`.
- [ ] 3.2 Put the live-check items 1 to 7 and, under "Decisions to check", proposal.md's "Engineer must look" items into the PR blocks; if #864 is still open, note that the second to merge converts the status message.

## Workflow follow-up

- Full 3-project Playwright run by `test-runner` after the last slice.
- Code review gate with `code-gate-reviewer` and `visual-reviewer`.
- Live check of the items of design.md.
- Archive the change in the same PR after code approval, after confirming every scenario ID has a matching test.
- Mark the PR ready for the final code owner review.
