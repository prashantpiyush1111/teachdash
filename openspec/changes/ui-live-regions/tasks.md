# Tasks

A frontend-only change: no "Failing tests" section and no test review task. Each group lands its own tests, with `[web-client/R<n>-S<m>]` at the start of the title of a scenario test; tests and code are reviewed together at the code gate. `web-client` is already in `FRONTEND_CAPABILITIES`. Three slices for the `frontend-implementer`, in order. Changed existing tests keep equal strength (design.md "Existing tests to change").

## 1. Status regions and repeated Copy

- [ ] 1.1 Before any production change, take the "before" shots of design.md shot list items 1 and 2 into `frontend/screenshots/ui-live-regions/before/` by `.agents/zshots.md`; verify both files exist.
- [ ] 1.2 `ui/StatusMessage.tsx` (design.md decision 1) with its comment; `styles/base.css` and `ui/Page.module.css` (decision 2), with the R31-S9 Vitest rule test in `styles/cssRules.test.ts`. Verify `StatusMessage.test.tsx` and `cssRules.test.ts` pass.
- [ ] 1.3 Convert the callers of the decision 3 table (`ProfileForm`, `PasswordForm`, `JoinLinkPanel`, `CoursesPage`, `CoursePage` twice, `LessonPage`, `StudentLessonsPage`, `AssignStudentDialog`), with tests for R31-S7 (every run but the copy one), R31-S10 and R31-S11. Verify the page tests named in design.md "Testing" pass.
- [ ] 1.4 `ui/IssuedLink.tsx`: one region and the repeated Copy (decision 4), with tests for R31-S8 and the copy run of R31-S7. Verify `ui/IssuedLink.test.tsx` passes.
- [ ] 1.5 Update the existing Vitest tests of the design.md table (all rows but `SetPasswordPage`) and `CourseStudents.test.tsx:1040,1076`. Verify with the type check, lint, format check, the whole Vitest suite and `scripts/check-scenario-coverage.sh`.

## 2. Password hints

- [ ] 2.1 New `ui/useHintAnnouncement.ts` (design.md decision 5); verify with its tests or the form tests of 2.2 (timer, only new hints, gone hint, `cancel`, language).
- [ ] 2.2 Use it in `PasswordForm.tsx`, `SetPasswordPage.tsx` (only the hook line, the submit line and one `LiveStatus` line, plus imports; decision 6) and `JoinPage.tsx`, with tests for R14-S13 to R14-S17 on the forms each scenario names. Verify those tests pass.
- [ ] 2.3 Update `SetPasswordPage.test.tsx:264`. Verify with the type check, lint, format check, the whole Vitest suite and `scripts/check-scenario-coverage.sh`.

## 3. End-to-end, checks and shots

- [ ] 3.1 Update the Playwright specs listed in design.md "Existing tests to change" and add the R31-S9 geometry test; run those specs on `desktop-chromium` and verify they pass.
- [ ] 3.2 `test-runner`: the full Playwright suite on `desktop-chromium`, `phone-chrome` and `phone-safari` passes; record the result and commit here.
- [ ] 3.3 Capture the shots of design.md "Shot list" in `frontend/screenshots/ui-live-regions/` by `.agents/zshots.md`, and put the live-check items into the PR block, with the modal dialog risk. Verify the files exist and `zshots.spec.ts` is deleted.
- [ ] 3.4 A fresh `reviewer` checks the diff of the changed existing tests against their scenarios; verify its report says none is weakened, and list the changes under "Engineer must look".

## Workflow follow-up

- Code review gate with `code-gate-reviewer` and `visual-reviewer`.
- Archive the change in the same PR after code approval and check scenario coverage.
- Mark the PR ready for the final code owner review.
