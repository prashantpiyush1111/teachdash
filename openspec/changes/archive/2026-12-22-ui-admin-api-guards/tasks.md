# Tasks

A frontend-only change: no "Failing tests" section and no test review task. Each group lands its own tests with `[web-admin-teachers/R<n>-S<m>]` at the start of the title (the unmount test has no ID); tests and code are reviewed together at the code gate. No new e2e test: `web-admin-teachers` is already in `FRONTEND_CAPABILITIES`, and Vitest titles cover the scenario IDs. One slice for the `frontend-implementer`.

## 1. Guards and the create answer

- [x] 1.1 `api/adminTeachers.ts`: the item guard in `toTeacher` and the `Teacher` comment (design.md decision 1). New `src/api/adminTeachers.test.ts`: each missing or wrong-typed field, an empty id, a `null` item, a numeric id, a missing `role`, `{items}` without `total`, `total: "5"`, and `listTeachers` rejecting a malformed item.
- [x] 1.2 `createTeacher` returns `{id?, link?}` (decision 2). Tests in the same file: link without id, id without link, neither, mail mode's `{id, mailedTo}`, a body that is not JSON; an `ApiError` and a network failure still reject.
- [x] 1.3 `AdminTeachersPage.tsx`: the `onCreated` prop type and the page's `onCreated`, and `adminTeachers.create.noLink` in `en` and `ru` (decisions 3, 4; the `try` block of `onSubmit` unchanged).
- [x] 1.4 Page tests beside the R2-S6 test: R1-S13 (all its cases, then "Try again"), R2-S23 (the reload holds the new teacher), R2-S24 (its five cases, with focus, the lookup and the other teacher's link that stays), and the malformed lookup answer added to the R2-S18 test. They pass with `npx vitest run src/pages/AdminTeachersPage.test.tsx`.
- [x] 1.5 The unmount test without a scenario ID, beside the R2-S6 test (decision 5), with the import position and helper names of decision 3. Verify once that it fails with the `onCreated` mounted guard removed, then restore the guard.

## 2. Checks and the shot

- [x] 2.1 Type check, lint, format check, the whole Vitest suite and `scripts/check-scenario-coverage.sh --strict` pass.
- [x] 2.2 `test-runner`: the full Playwright suite on `desktop-chromium`, `phone-chrome` and `phone-safari` passes. (At 03be12fc: 2518 passed, 0 failed, 0 flaky, 656 skipped.)
- [x] 2.3 Capture the one shot of design.md "UI design" in `frontend/screenshots/ui-admin-api-guards/` by `.agents/zshots.md`, and put the live-check items into the PR block, with the note that the dialog's mounted ref cannot be proven by a test.

## Workflow follow-up

- Code review gate with `code-gate-reviewer` and `visual-reviewer`.
- Archive the change in the same PR after code approval and check scenario coverage.
- Mark the PR ready for the final code owner review.
