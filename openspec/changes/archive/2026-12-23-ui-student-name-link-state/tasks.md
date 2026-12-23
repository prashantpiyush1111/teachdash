# Tasks

Test titles start with the scenario ID. Frontend-only change: no "Failing tests" section and no test review.

## 1. Link state by user (frontend)

- [x] 1.1 `pages/linkState.ts`: `ownLinkState` also drops `studentName` and `lessonTitle` for another user's or an unstamped state.
- [x] 1.2 Writers add `userId` (design.md table): `CabinetPage`, `CoursePage` student row, `StudentLessonsPage` "Results", `LessonPage` "Preview" (both places), `StudentCoursePage` lesson link.
- [x] 1.3 Readers go through `ownLinkState`: `StudentLessonsPage`, `StudentResultsPage`, `LessonPreviewPage`, `StudentCoursePage`, `StudentLessonPage`.
- [x] 1.4 Not-found: `StudentLessonsPage` `h1` "Lessons" when not assigned; `StudentResultsPage` parent line "Lessons" and "Back: Lessons" when not found.
- [x] 1.5 Update the existing Vitest tests (states get the signed-in user's id; no assertion weakened): `pages/StudentLessonsPage.test.tsx` (link state, the exact "Results" state gets `userId`, R3-S9 `h1` "Lessons" in every run, plus the third run where the students lookup returned `s1` before the press), `pages/StudentResultsPage.test.tsx` (link state, R5-S7 back link and parent line), `pages/LessonPreviewPage.test.tsx`, `pages/StudentLessonPage.test.tsx`, `pages/StudentCoursePage.test.tsx`, `pages/LessonPage.test.tsx` (R21-S4 exact state gets `userId`; `pages/LessonPageActions.test.tsx` not needed: the R21-S4 test is in `LessonPage.test.tsx`).
- [x] 1.6 Vitest for web-client R49-S2, R49-S3 and R49-S4 in the test files of the pages, including `pages/CabinetPage.test.tsx` and `pages/CoursePage.test.tsx` for their writers; each of the five writers is asserted.

## 2. End-to-end, shots and checks (frontend)

- [x] 2.1 New `e2e/linkStateUsers.spec.ts` for web-client R49-S1 (real logout and login in one tab, both widths).
- [x] 2.2 `e2e/studentResultsRow.spec.ts`: the exact `history.state.usr` gets `userId` (R5-S1). `e2e/studentResults.spec.ts`: the R5-S7 not-found check also asserts "Back: Lessons", and a new 360 CSS px run reached from the "Results" link (student unassigned) asserts the parent line "Lessons" and the back button "Back: Lessons".
- [x] 2.3 Shots 1 and 2 of design.md "Shot list", before and after.
- [x] 2.4 `npm run lint`, `npm run format:check`, `npm run build`, `npm test`, `scripts/check-scenario-coverage.sh`, and targeted Playwright (`--project=desktop-chromium --grep-invert zshots`): `linkStateUsers`, `studentResults`, `studentResultsRow`, `studentLessonsFit`, `lessonPreview`, `studentLesson`, `studentCourses`. The full suite on all 3 projects is the test-runner's.
- [x] 2.5 Full Playwright suite on all 3 projects, local, 2026-12-23, on the trial merge of ad38bb06 with origin/main ab69f6d2: 3143 passed, 0 failed, 0 flaky, 670 skipped, 17.1 min.

## Workflow follow-up

- [x] Code review gate.
- [x] Archive the change in the same PR.
- [x] Mark the PR ready for the final code owner review.
