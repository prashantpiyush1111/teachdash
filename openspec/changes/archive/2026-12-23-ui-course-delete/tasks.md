# Tasks

Frontend-only change: no "Failing tests" section and no test review task. In each group the tests are written first and seen to fail for the right reason, then the code. Test titles start with "[<scenario ID>]". Tests and code are reviewed together at the code gate. `web-content-structure` is already in `FRONTEND_CAPABILITIES`. Targeted Playwright runs use `--project=desktop-chromium`, with `--grep-invert zshots` while the temporary zshots spec exists. Existing test files that change are listed with their reasons in design.md "Test plan".

## 1. API, dialog, page logic and copy (frontend)

- [x] 1.1 `deleteCourse` in `api/courses.ts` and `courseDeleteImpact` in `api/deleteImpact.ts` (design.md decision 1). Verify with new tests in `api/courses.test.ts` and `api/deleteImpact.test.ts`.
- [x] 1.2 The keys of design.md "Copy" in `en.json` and `ru.json`, as one contiguous addition under `courses`. Verify with `parity.test.ts` and `copyRules.test.ts`.
- [x] 1.3 The row "Delete" button, `DeleteCourseDialog` in `pages/CourseDialogs.tsx` and the page logic of design.md decisions 3-6 in `pages/CoursesPage.tsx`; `useDeleteImpact`, `DeleteImpactLine` and `DeleteDialog` unchanged. Verify with Vitest in `CoursesPage.test.tsx` for R22-S1 to R22-S4, R23-S1 to R23-S8, R24-S1 to R24-S7 and R25-S7. In R24-S6 release the old held retry before pressing "Try again" again, so a newer request does not hide a missing supersede.
- [x] 1.4 Vitest for R25-S1 and R25-S2 in `ruPages.test.tsx`; `npm test`, `npm run lint`, `npm run format:check` and `npm run build` pass.

## 2. End-to-end, Russian fit and visual states (frontend)

- [x] 2.1 `e2e/deleteDialogs.spec.ts`: the `course` dialog kind and a test for R23-S9. Verify with its targeted Playwright run.
- [x] 2.2 `e2e/courses.spec.ts`: R24-S8, R25-S3, R25-S4 and R25-S6, with `delete-impact` mocked wherever the course id is fake. Verify with its targeted run, R1-S6, R1-S7 and R4-S3 passing unchanged.
- [x] 2.3 `e2e/russianFit.spec.ts`: R25-S5 and the delete dialog in the courses block. Verify with its targeted run.
- [x] 2.4 Shots of design.md "Shot list" in `frontend/screenshots/ui-course-delete/` by `.agents/zshots.md` (before shots from `main`) and the "Live-check items"; record what was not exercised and why.
- [x] 2.5 `npm run lint`, `npm run format:check`, `npm run build`, `npm test`, `scripts/check-scenario-coverage.sh --strict` and the targeted Playwright runs of `courses`, `deleteDialogs` and `russianFit` pass.

## Workflow follow-up

- The test-runner runs the full Playwright suite on all 3 projects after the last slice.
- Final screenshots, then the code and visual reviews (code review gate).
- Archive the change in the same PR.
- Mark the PR ready for the final code owner review.
