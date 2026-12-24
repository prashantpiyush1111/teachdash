# Tasks

A frontend-only change: no "Failing tests" section and no test review task. One slice; tests are written first and tests and code are reviewed together at the code gate. Page tests carry their scenario ID at the start of the title; api tests have no tag. No new e2e test.

## 1. Guards and Vitest

- [ ] 1.1 Api tests, one group per parser: extend `src/api/teacherStudents.test.ts` (`listStudents`), add `src/api/studentCourses.test.ts` (`listMyCourses`, `listMyLessons`) and `src/api/studentTeachers.test.ts` (`listMyTeachers`). Each covers a null entry (an `Error`, not a `TypeError`), a missing and an empty id, each required string missing or not a string, one bad entry among good ones rejecting the list, a numeric id accepted, and the lenient fields of design.md decision 1 accepted when missing. The rejection cases fail before task 1.3.
- [ ] 1.2 Page tests, one per caller, each with a malformed entry and failing before task 1.3: `[web-teacher-students/R1-S4]` in `StudentsPage.test.tsx`, `[web-course-students/R1-S10]` in `CourseStudents.test.tsx` (assign dialog), `[web-student-content/R1-S6]` in `CabinetPage.test.tsx`, `[web-student-content/R2-S9]` in `StudentCoursePage.test.tsx`, `[web-student-teachers/R1-S9]` in `StudentTeachersPage.test.tsx`. Each asserts the load error with "Try again" and no partial list. Also add a malformed-list run to the existing `[web-student-content/R2-S5]` test in `StudentCoursePage.test.tsx` and `[web-student-content/R3-S6]` test in `StudentLessonPage.test.tsx`, asserting the unchanged silent fallback; no existing assertion changes, and the "Try again" assertion does not apply to these two.
- [ ] 1.3 Move `toId` to `src/api/toId.ts`, import it in `adminTeachers.ts`, and add the guards of design.md decision 1 to `teacherStudents.ts`, `studentCourses.ts` and `studentTeachers.ts`. The tests of 1.1 and 1.2 pass.
- [ ] 1.4 Type check, lint and format check pass.
- [ ] 1.5 Partial mocks: the whole Vitest suite passes, so no mock of these four lists is rejected by a guard; search the mocks of the same answers under `frontend/e2e` for entries without a required field. Also search the Vitest mocks of `student/courses` for entries without `id` or `title`. A partial mock is completed without weakening an assertion.
- [ ] 1.6 `scripts/check-scenario-coverage.sh --strict` passes.

## Workflow follow-up

- Code review gate with `code-gate-reviewer`.
- Archive the change in the same PR after code approval and check scenario coverage.
- Mark the PR ready for the final code owner review.
