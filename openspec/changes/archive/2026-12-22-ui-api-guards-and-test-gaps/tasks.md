# Tasks

A frontend-only change: no "Failing tests" section and no test review task. Tests and code are reviewed together at the code gate. Titles, files and placement are in design.md "Test table"; pure api and hook tests have no scenario tag.

Every new assertion of existing behaviour is proven once by a temporary break of the behaviour (or of the test's expectation where a break is not practical): the test fails, the break is removed. The implementer's report records each; no break is committed.

## 1. Guard and Vitest

- [x] 1.1 The guard in `toTeacherStudent` (design.md decision 1), its api tests and the `R7-S4` page test; the page test fails before the guard.
- [x] 1.2 `src/api/courseStudents.test.ts` and the two page tests in `CourseStudents.test.tsx`.
- [x] 1.3 The profile focus test, the three `CoursePage.test.tsx` changes, the gap-fill preview props check and the two hook tests. The slice's Vitest files pass.

## 2. Playwright

- [x] 2.1 `expectInert` in `e2e/layout.ts`, the R1-S18 test in `courseAssign.spec.ts` and the check in the R8-S3 test (decision 2).
- [x] 2.2 The R2-S1 English check, `csrfHeaders` in `auth.spec.ts` and the R2-S2 walk (decisions 3, 4). The changed spec files pass on `desktop-chromium`.

## 3. Full checks

- [x] 3.1 Type check, lint, format check, the whole Vitest suite and `scripts/check-scenario-coverage.sh --strict` pass.
- [x] 3.2 The full Playwright suite on `desktop-chromium`, `phone-chrome` and `phone-safari` passes. Run by the engineer (not the `test-runner`) on 8cb520c4: 2671 passed, 659 skipped, 0 failed.

## Workflow follow-up

- Code review gate with `code-gate-reviewer`.
- Archive the change in the same PR after code approval and check scenario coverage.
- Mark the PR ready for the final code owner review.
