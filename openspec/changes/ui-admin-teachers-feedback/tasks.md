# Tasks: ui-admin-teachers-feedback

A frontend-only change: no "Failing tests" section and no test review task. Design: design.md (decision numbers below). Each group is one slice for the `frontend-implementer`; it writes its tests first, sees them fail for the missing behaviour, then the code. Each new test title starts with `[<scenario ID>]`. Slice runs use targeted Playwright on `desktop-chromium` (with `--grep-invert zshots` while the temporary zshots spec exists). Existing tests change only as design.md "Existing tests that change" lists. `AdminTeachersPage.test.tsx` is large: read it in parts.

## 1. The list states

- [x] 1.1 Before the first production-code change, take the "before" crop of `/teacher/students` (shot 5) by `.agents/zshots.md`. Verify: the image exists under `frontend/screenshots/ui-admin-teachers-feedback/before/`.
- [x] 1.2 A page the total says exists (decision 1). Verify: Vitest in `AdminTeachersPage.test.tsx` passes for web-admin-teachers/R6-S31; the tests of R6-S22, R6-S29 and R6-S30 pass unchanged.
- [x] 1.3 `aria-busy` for a new view only (decision 2). Verify: Vitest passes for web-admin-teachers/R6-S32, its control run included; R6-S10 and R6-S15 pass unchanged.
- [x] 1.4 The empty list under a load error and `adminTeachers.refreshFailed` in `en` and `ru` (decision 3). Verify: Vitest passes for web-admin-teachers/R1-S14; R1-S8 passes unchanged.
- [x] 1.5 The same condition in `StudentsPage.tsx` and `CoursesPage.tsx`. Verify: Vitest passes for web-teacher-students/R1-S10 (`StudentsPage.test.tsx`) and web-content-structure/R1-S8 (`CoursesPage.test.tsx`, not at the end of the file).
- [ ] 1.6 Verify: lint, format check, unit tests (including `copyRules.test.ts` and `parity.test.ts`) and build pass.

## 2. Row actions and their messages

- [ ] 2.1 Two kinds of message and their clearing (decision 5). Verify: Vitest passes for web-admin-teachers/R4-S10; the tests of R2-S24, R4-S6, R4-S7, R5-S5, R5-S7 and web-client/R32-S6 pass unchanged.
- [ ] 2.2 The link box goes with a successful deactivation (decision 6); change the R2-S22 assertion (design.md table). Verify: Vitest passes for web-admin-teachers/R3-S15 and the changed R2-S22.
- [ ] 2.3 `LinkNotShownError` in `api/adminTeachers.ts`, the page's message, its focus and `adminTeachers.linkNotShown` in `en` and `ru` (decision 7). Verify: Vitest passes for web-admin-teachers/R5-S8 in `AdminTeachersPage.test.tsx` (messages, box, `mailedTo`, network and non-2xx controls, token in no page text, console output or storage) and in `api/adminTeachers.test.ts` (the error: no token in `message`, no `cause`; the control that `JSON.parse`'s message quotes the body).
- [ ] 2.4 Playwright in `frontend/e2e/adminTeachers.spec.ts` for web-admin-teachers/R5-S8: with a stubbed unreadable reset answer the pressed button has focus again, and in a second run focus stays on a control the admin moved to while the answer was held. Verify: it passes on `desktop-chromium`, and once on `phone-chrome` and `phone-safari`.
- [ ] 2.5 `setBusy` (decision 8) and the retitle of the R29-S4 test (design.md table). Verify: the tests of web-admin-teachers/R4-S2, R5-S4 and web-client/R29-S4 pass with no assertion change.
- [ ] 2.6 Verify: lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict` pass, and `adminTeachers.spec.ts` and `adminDialogs.spec.ts` pass on `desktop-chromium`.

## 3. Checks, shots and live check

- [ ] 3.1 The `test-runner` runs the full Playwright suite on all 3 projects. Verify: its summary has no failure caused by this change.
- [ ] 3.2 Take the shots of design.md "Shot list" in `frontend/screenshots/ui-admin-teachers-feedback/` by `.agents/zshots.md`. Verify: the images exist and match design.md.
- [ ] 3.3 Put design.md "Live-check items" into the PR's live-check block and "Engineer must look" under "Decisions to check". Verify: every item is there.
- [ ] 3.4 A fresh `reviewer` checks the diff of the existing tests against design.md "Existing tests that change" and the scenarios. Verify: its report has no open finding.

## Workflow follow-up

- Code review gate with `code-gate-reviewer` and `visual-reviewer`.
- Live check of the items of design.md.
- Archive in the same PR after confirming every scenario ID has a matching test. After the sync, rename the title of web-client R29-S4 in `openspec/specs/web-client/spec.md` as design.md "Scenario title" says, and check `openspec validate --specs --strict` for that capability.
- Mark the PR ready for the final code owner review.
