# Tasks

Frontend only: no "Failing tests" section and no test review task. Each slice writes its tests with its code and is reviewed at the code gate. Groups 1-5 are one slice each, for a `frontend-implementer`, in the issue's order; each can be built, tested and pushed on its own. Test first: each new assertion is run before its fix and seen red. A test of a scenario starts with "[<scenario ID>]". Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots`. No existing assertion is weakened. Paths are under `frontend/` unless they start with `.agents/` or `scripts/`.

## 1. Banner width

- [x] 1.1 Before any code change, take the "before" crops of design.md "Shot list" (1, 4, 5 and 6) into `screenshots/ui-states-layout/before/` by `.agents/zshots.md`. Verify: the files exist.
- [x] 1.2 Add `e2e/errorBanner.spec.ts` with `[web-client/R31-S12]` (mocked requests, 1280 and 360): the runs of the scenario and every "assert" row of design.md "Banner re-check list" except the assign dialog. See it red, then change `src/ui/ErrorWithRetry.module.css` (design.md decision 1). Verify: the test is green.
- [x] 1.3 Run lint, format check, Vitest of `src/ui` and the pages with a retry, build, `scripts/check-scenario-coverage.sh`, and Playwright `errorBanner`, `students`, `courses`, `studentsJoinLink`, `studentLesson`, `studentResults`, `lessonPreview`. Verify: green. Commit.

## 2. Assign student dialog

- [x] 2.1 `[web-course-students/R1-S10]`: in `src/pages/CourseStudents.test.tsx` change the load-error button order to `['', cancel, tryAgain]`; in `e2e/courseAssign.spec.ts` add the geometry test (1280 and 360, `en` and `ru`: same dialog height and same top of the title and of each foot button in loading, ready and load error, left edges not compared; the gap from the field's space, and from the select, to the first foot button is 20 px; the banner fills the body). In `CourseStudents.test.tsx` also add to R1-S10 the failed retry (one request, the alert stays, focus on "Try again" in the foot). See the order and geometry assertions red; the failed-retry case guards today's behaviour and is green before the change.
- [x] 2.2 Add `src/ui/FieldSpace.tsx` and its CSS module and change `src/pages/AssignStudentDialog.tsx` (decision 2; keys for "Assign" and "Try again" not needed: separate conditional children are not matched by React). Verify: `CourseStudents.test.tsx` green (focus after retry on the select included), Playwright `courseAssign` and `courseStudentsFit` green, build and lint green. Commit.

## 3. `reserveCount`

- [x] 3.1 Add `[web-client/R42-S5]` tests: in `src/ui/PageHeader.test.tsx` (with `reserveCount` and no count there is an `aria-hidden` placeholder with no text; none without the option), in `e2e/students.spec.ts` and `e2e/adminTeacher.spec.ts` (header height at 360 in `en` and `ru` across loading, load error, retry and loaded; 404 keeps no line; 1280 unchanged). Add to `e2e/adminTeacher.spec.ts` a `[web-admin-teachers/R7-S5]` test (loading to loaded: nothing under the header moves) and a `[web-admin-teachers/R7-S8]` test (the same on the load error and after a successful retry). See the geometry red.
- [x] 3.2 Add `reserveCount` to `src/ui/PageHeader.tsx` and its CSS and pass it in `AdminTeacherPage.tsx` and `StudentsPage.tsx` (decision 3; only that prop in `StudentsPage.tsx`). Verify: Vitest `PageHeader`, `AdminTeacherPage`, `StudentsPage` green; Playwright `students`, `adminTeacher`, `dataTable` green; build and lint green. Commit.

## 4. Delete dialogs' count line

- [x] 4.1 Add `e2e/deleteDialogs.spec.ts` with `[web-content-structure/R13-S2]`, `[web-content-structure/R13-S5]` and `[web-content-structure/R13-S6]`: lesson, part and item dialogs, 1280 and 360, `en` and `ru`, the buttons' top edge while the count is held equals the one after 3, 0 and 500, and in every state the gap from the bottom of the reserved line area to the first button is 20 px. See the button-position assertions red (the gap one guards today's 20 px).
- [x] 4.2 Add `reserve` to `src/ui/Text.tsx` and its CSS and pass it from `src/pages/DeleteImpactLine.tsx` (decision 4). Verify: the new tests green; the lesson, part, item dialog tests and `useDeleteImpact.test.tsx` green unchanged; Playwright `lessons`, `parts`, `items`; build and lint green. Commit.

## 5. Data table rows (tried and removed) and design code

- [x] 5.1 Add `content-visibility` to the `DataTable` rows below 64rem with a test. Done in c312a33b and removed again in 49c700e3, with its tests: in WebKit a scroll to the end stopped short (decision 5). Verify: `rail` R36-S24 green on `phone-safari`; `DataTable.module.css` and `dataTable.spec.ts` have no change against `main`.
- [x] 5.2 Make the wording edits of decision 6 in `.agents/design/design-code.md`. Verify: `scripts/check-design-index` passes. If the permission system refuses the edit, report it and do not work around it. Commit.

## 6. Full suite, shots, live check

- [x] 6.1 Full Playwright suite on all 3 projects: the main agent starts the `test-runner` role; no implementer runs it. Verify: its summary; a failure is rerun on its own and reported plainly. Result on ea0e3b32 (local, 2026-12-23): 3103 passed, 0 failed, 0 flaky, 665 skipped, 18.5 min.
- [x] 6.2 Take the final shots 1-6 of design.md "Shot list" (item 5 with the pending retry, item 6 with "Counting students…" and the failed count) into `screenshots/ui-states-layout/` by `.agents/zshots.md`. Verify: the files exist.
- [x] 6.3 Write the live-check items of design.md "UI design" into the PR block and run them as the brief of the code phase says. Verify: the block in the PR.

## Workflow follow-up

- PR-level reviews: `code-gate-reviewer` and `visual-reviewer`; fix all their findings in this PR.
- Archive the change in the same PR after code approval; sync the deltas and verify scenario coverage.
- Mark the PR ready for the final code owner review.
