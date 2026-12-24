# Tasks

Frontend-only change: no "Failing tests" section and no test review task. Two slices, then verification. No screenshots. "Unit tests" means Vitest with the scenario ID at the start of the title; while another clone runs e2e, run it with `--maxWorkers=4`. Each condition is placed as the table of design.md says.

## 1. Pages that settle after a retry

- [x] 1.1 StudentTeachersPage and CabinetPage, with the unit tests of web-student-teachers/R1-S11 and web-student-content/R1-S10 (success and failure). Done when they and the existing tests of the two test files pass.
- [x] 1.2 StudentCoursePage and StudentLessonsPage, with the unit tests of web-student-content/R2-S15 and web-course-students/R3-S15 (success, failure, 404). Done when they and the existing tests of the two test files pass.
- [x] 1.3 AdminTeacherPage, with the unit test of web-admin-teachers/R7-S16 (success, failure, 404). Done when it and the existing tests of `AdminTeacherPage.test.tsx` pass.

## 2. Join link, results and preview

- [ ] 2.1 JoinLinkPanel, both success branches, clearing the pending target when focus was moved, with the unit test of web-teacher-students/R4-S19 (link, no link) in `StudentsJoinLink.test.tsx`. Done when it and the existing tests of that file pass.
- [ ] 2.2 StudentResultsPage, with the unit test of web-course-students/R5-S16 (success, 404). Done when it and the existing tests of `StudentResultsPage.test.tsx` pass.
- [ ] 2.3 LessonPreviewPage, with the unit test of web-content-items/R22-S13 (page retry: success, 404; part retry: success, part gone). Done when it and the existing tests of `LessonPreviewPage.test.tsx` pass.

## 3. Verification

- [ ] 3.1 Run lint, the format check, the unit tests, the build and `scripts/check-scenario-coverage.sh --strict`. Done when all pass.
- [ ] 3.2 Run the existing e2e files `studentTeachers`, `studentCourses`, `studentLessonsFit`, `adminTeacher`, `studentsJoinLink`, `studentResults` and `lessonPreview` on desktop-chromium, with `--grep-invert zshots` while that temporary spec exists. Done when they pass.

## Workflow follow-up

- Run the code review.
- The main agent then runs the full Playwright suite on all 3 projects, once, before the code gate.
- Code gate.
- In the PR block "Decisions to check" record that the change is over the one-page limit of `openspec/workflow.md` (proposal decision 2) and that StudentLessonPage is left out and tracked in #968 (decision 3).
- Archive the change in the same PR, sync the deltas and verify scenario coverage.
- Mark the PR ready for the final code owner review. The PR closes #900.
