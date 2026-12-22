# Tasks

This is a frontend-only change: no "Failing tests" section and no test review task. Tests and code are reviewed together at the code gate. A test that covers a scenario has "[<scenario ID>]" at the start of its title; a test of an invisible fix has none. Targeted Playwright runs use `desktop-chromium` with `--grep-invert zshots`; the full suite on all 3 projects is run by the `test-runner` role after the slice. Group 1 is one slice for one `frontend-implementer`. Test first: each new test or assertion is written and run before its fix, and seen red where it is red today (1.2, 1.4, 1.5, 1.6). No existing assertion is weakened. Paths are under `frontend/` unless they start with `.agents/`.

## 1. Frontend fixes

- [ ] 1.1 Before any code change, take the "before" crops of design.md "Shot list" (1, 2 and 4) into `screenshots/ui-datatable-pageheader-polish/before/` by `.agents/zshots.md`, with fixed seeded texts; for shot 4 choose a title with which the action is squeezed. Verify: the files exist and shot 4 shows a two-line action.
- [ ] 1.2 Item 2 (design.md decision 1): add the test "Row actions keep no top margin whatever order the styles load in" to `e2e/dataTable.spec.ts` (read the spaced class of `tbody td:last-child > div`, append a style tag that sets its `margin-block-start` to `--space-block` last, expect a computed top margin of `0px` and an unchanged row height), see it red, then change the selector to `.row > .actions > *`. Verify: the test is green.
- [x] 1.3 Item 3 (decision 2): delete the `.hidden` grid rule and reword the comment. Verify: the existing R40-S1 and R40-S3 tests stay green; no new test.
- [ ] 1.4 Item 4 (decisions 3 and 4). In `e2e/dataTable.spec.ts` "Page header, wide": add `[web-client/R42-S2] A title that leaves no room moves the action to the next line at 1024 px` (font-independent: replace the `h1` content with an inline-block span 80 px narrower than the header's content box; assert the button keeps the width it had before, has one line box, `button.y - h1.bottom >= 4` and an unchanged right edge; assert the count's top is at or below the `h1`'s bottom and its left edge equals the `h1`'s left edge), and add to the existing R42-S2 test that the computed `content` of the wrapper's `::before` is `"\u200b" / ""`. See both red, then change `PageHeader.module.css` (flex, `row-gap`, the two `content` lines, the comment). Verify: the R42 tests are green, the 1280 and 1920 assertions unchanged.
- [ ] 1.5 Item 6 (decision 6): add `[web-course-students/R1-S1] The student names are as light as the lesson titles` to `e2e/courseStudentsFit.spec.ts` (computed `font-weight` of the student link and of the lesson link are both `400`), see it red, and in `e2e/dataTable.spec.ts` the control `A table without regularNames keeps the strong names` (no scenario ID; the computed `font-weight` of a fixture name is `600`), then add `regularNames` to `DataTable` and its CSS, and the one line in `src/pages/CoursePage.tsx`. Verify: both tests are green and `CoursePage.tsx` differs by one added line.
- [ ] 1.6 Item 7 (decision 7): in `e2e/lessons.spec.ts`, next to the number assertions, assert that the number's computed `min-width` equals the resolved `--control-height`; see it red, then change `.position`. Verify: the test is green.
- [x] 1.7 R41-S1 (decision 8): render a text and a button in the follow row of `src/ui/DataTable.test.tsx` and assert the text. Verify: Vitest green, the old assertions unchanged.
- [x] 1.8 Item 5 (decision 5): reword the comments of `src/ui/PageHeader.tsx` (above the component and on the `reserveAction` prop) and of R39-S3 in `e2e/dataTable.spec.ts`. Verify: the diff of these places changes comments only.
- [x] 1.9 Add the two sentences of decision 9 to `.agents/design/design-code.md`. Verify: one sentence in "Page header", one in "Data table"; `scripts/check-design-index` passes. If the permission system refuses the edit, report it and do not work around it.
- [ ] 1.10 Run lint, format check, unit tests, build, `scripts/check-scenario-coverage.sh`, and on `desktop-chromium` the specs `dataTable`, `lessons`, `courseStudentsFit`, `studentLessonsFit`, `russianFit`, `courses`, `students` and `rail`. Verify: all green. Commit the slice.

## 2. Full suite, shots, live check

- [ ] 2.1 Run the full Playwright suite on all 3 projects with the `test-runner` role. Verify: its summary; a failure is rerun on its own and reported plainly.
- [ ] 2.2 Take the final shots 1 to 4 into `screenshots/ui-datatable-pageheader-polish/` by `.agents/zshots.md`. Verify: the files exist; the 1024 crop shows a one-line action on the second line.
- [ ] 2.3 Write the live-check items of design.md "UI design" into the PR block and run them as the brief of the code phase says. Verify: the block in the PR.

## Workflow follow-up

- PR-level reviews: `code-gate-reviewer` and `visual-reviewer`; fix all their findings in this PR.
- Archive the change in the same PR after code approval; sync the delta (MODIFIED `web-client` R42, `web-course-students` R1) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
