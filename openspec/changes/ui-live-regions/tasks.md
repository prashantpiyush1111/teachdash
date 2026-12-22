# Tasks

A frontend-only change: no "Failing tests" section and no test review task. Each group lands its own tests, with `[web-client/R<n>-S<m>]` at the start of the title of a scenario test; tests and code are reviewed together at the code gate. `web-client` is already in `FRONTEND_CAPABILITIES`. Three slices for the `frontend-implementer`, in order. Changed existing tests keep equal strength (design.md "Existing tests to change").

## 1. Status regions and repeated Copy

- [x] 1.1 Before any production change, take the "before" shots of design.md shot list items 1 and 2 into `frontend/screenshots/ui-live-regions/before/` by `.agents/zshots.md`; verify both files exist.
- [x] 1.2 `ui/StatusMessage.tsx` (design.md decision 1) with its comment; `styles/base.css` and `ui/Page.module.css` (decision 2), with the R31-S9 Vitest rule test in `styles/cssRules.test.ts`. Verify `StatusMessage.test.tsx` and `cssRules.test.ts` pass.
- [x] 1.3 Convert the callers of the decision 3 table (`ProfileForm`, `PasswordForm`, `JoinLinkPanel`, `CoursesPage` with the clear on the rename press, `CoursePage` twice, `LessonPage`, `StudentLessonsPage`, `AssignStudentDialog`), with tests for R31-S7 (every run but the copy one), R31-S10 and R31-S11, and update the existing Vitest tests that the conversion breaks (design.md table, and `CourseStudents.test.tsx:1040,1076`). Verify the tests of the converted pages pass.
- [x] 1.4 `ui/IssuedLink.tsx`: one region and the repeated Copy (decision 4), with tests for R31-S8 and the copy run of R31-S7, and update the remaining rows of the design.md table but `SetPasswordPage` (`ui/IssuedLink.test.tsx` among them). Verify with the type check, lint, format check, the whole Vitest suite and `scripts/check-scenario-coverage.sh`.
- [x] 1.5 Update `fieldErrors.spec.ts`, `studentsJoinLink.spec.ts` and `lessonMarks.spec.ts` as design.md "Existing tests to change" says, and add the R31-S9 geometry test (every screen of the scenario, count of empty status elements above 0). Verify these specs pass on `desktop-chromium` with `--grep-invert zshots`.

## 2. Password hints

- [x] 2.1 New `ui/useHintAnnouncement.ts` (design.md decision 5); verify with its tests or the form tests of 2.2 (timer, only new hints, gone hint, `beforeFocus`, language).
- [x] 2.2 Use it in `PasswordForm.tsx`, `SetPasswordPage.tsx` (only the hook line, the submit line and one `LiveStatus` line, plus imports; decision 6) and `JoinPage.tsx`, with tests for R14-S13 to R14-S17 on the forms each scenario names. Verify those tests pass.
- [x] 2.3 Update `SetPasswordPage.test.tsx:264`. Verify with the type check, lint, format check, the whole Vitest suite and `scripts/check-scenario-coverage.sh`.
- [x] 2.4 Update `fieldStates.spec.ts` (`:68,109,189`), `russianFit.spec.ts` and `publicFrame.spec.ts` as design.md "Existing tests to change" says. Verify these specs pass on `desktop-chromium` with `--grep-invert zshots`.

## 3. Checks and shots

- [x] 3.1 `test-runner`: the full Playwright suite on `desktop-chromium`, `phone-chrome` and `phone-safari` passes; record the result and commit here. Result: 58a177b6 (`main` a7ae1c46 merged), 2600 passed, 0 failed, 0 flaky, 658 skipped.
- [x] 3.2 Capture the shots of design.md "Shot list" in `frontend/screenshots/ui-live-regions/` by `.agents/zshots.md`, and put the live-check items into the PR block, with the modal dialog risk (shot list: items 1 to 8). Verify the files exist and `zshots.spec.ts` is deleted.
- [x] 3.3 A fresh `reviewer` checks the diff of the changed existing tests against their scenarios; verify its report says none is weakened, and list the changes under "Engineer must look".

## Workflow follow-up

- Code review gate with `code-gate-reviewer` and `visual-reviewer`.
- Archive the change in the same PR after code approval and check scenario coverage.
- Mark the PR ready for the final code owner review.
