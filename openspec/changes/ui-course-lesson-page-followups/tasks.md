# Tasks

Frontend change: no "Failing tests" section; each group lands its own tests. Paths are under `frontend/`. Targeted Playwright runs use `desktop-chromium` (with `--grep-invert zshots` while a temporary zshots spec exists).

## 1. The part lock waits for the newest list request (item 1)

- [x] 1.1 `src/pages/LessonPage.tsx`: the newest list request's promise, the wait, and the release of the own lock kind in the delete, part-gone and move paths (design D1). Verify with 1.2 and 1.3.
- [x] 1.2 Unit tests in `src/pages/PartDialogs.test.tsx`, titles starting `[web-content-structure/R11-S14]`: two deletes with two held reloads, the older released first, "Up" sends no `PATCH`, after the newer it sends; the newer released first, a move started with its `PATCH` held, then the older released, a further "Up" or "Down" sends nothing; a delete, then a rename while the reload is held, released, "Up" sends; the same with a create; the newest reload failing releases the lock; a newest reload answering 404 shows not-found. The part-gone path with two held reloads, titles starting `[web-content-structure/R12-S7]` for a delete answered 404 and `[web-content-structure/R11-S5]` for a rename answered 404. Verify `npm test`, and that the two-delete run fails without 1.1.
- [x] 1.3 Unit test in the same file, `[web-content-structure/R11-S10]`: after a failed reload, "Up" pressed and its list reload held, "Try again" pressed; the move's reload released first, "Up" is still ignored; after the second it sends. Verify `npm test`.

## 2. The loading tree (items 2 and 3)

- [x] 2.1 `src/pages/LessonPage.tsx`, `src/ui/LessonTree.tsx`, `src/ui/LessonTree.module.css`: no tree name until the first load has answered, with no link title, `min-block-size: 1lh` on `.name` (design D2). Verify with 2.2 and 2.3.
- [x] 2.2 `src/pages/LessonPage.test.tsx`, the `[web-content-structure/R9-S3]` test (unit): in the typed run the tree holds "Course" once (the label) and an empty name line; in the linked run it shows "English B1". Verify `npm test`.
- [x] 2.3 `e2e/parts.spec.ts`, `[web-content-structure/R9-S3] The pending course name line keeps its height` (E2E): by typed address with the course request held, the empty name line has the height it has once a one-line title has arrived. Verify the spec passes on `desktop-chromium`.
- [x] 2.4 `src/pages/LessonPage.test.tsx`, the `[web-content-structure/R9-S10]` "focuses Hide" test (unit): run it with the lessons failing and with the lessons held, both ending with focus on "Hide" (design D3). Verify `npm test`.

## 3. Link state belongs to its user (item 5)

- [x] 3.1 `src/pages/linkState.ts` with `ownLinkState`; readers and writers of `CoursesPage.tsx`, `CoursePage.tsx` and `LessonPage.tsx` as the table of design D4. Verify with 3.2 and 3.3.
- [x] 3.2 `src/pages/CoursePage.test.tsx`, `[web-content-structure/R5-S10]` (unit): a state with another user's id and one with none give the `h1` "Course" while held and the not-found state after the 404s; the own state, and the state the Courses list's title link writes, give "English B1" while held. Add `userId` to the hand-built states of the existing tests. Verify `npm test`.
- [x] 3.3 `src/pages/LessonPage.test.tsx`, `[web-content-structure/R9-S42]` (unit): the three runs of the scenario; teacher A's entry after the part pick and after a lesson rename, and a lesson opened from the tree, and the entry an item push below 64rem writes, still give the same teacher the titles while held. Add `userId` to `linkState` and to the hand-built states in `LessonPageActions.test.tsx`, `LessonPageMarker.test.tsx` and `PartDialogs.test.tsx` (the preview link's state and its `toEqual` stay); change the comment "(D30)" near line 4656 to "(D32)", the test title unchanged. Verify `npm test`.

## 4. Tags and comment (item 4)

- [x] 4.1 `src/pages/pages.test.tsx`: retag the `[web-content-structure/R9-S1]` test to `[web-client/R36-S1]` (it already asserts one `main`) and add the teacher rail assertions: no header (no `banner` landmark), the wordmark "teachdash" with `translate="no"` that is not a link, the `nav` "Main" after it with the links "Courses" to `/teacher` and "Students" to `/teacher/students` in that order, and the "Profile" button. Verify `npm test`.
- [x] 4.2 `e2e/focusRing.spec.ts`: retag the lesson page `[web-content-structure/R9-S10]` test to `[web-client/R30-S1]` and add, at its end, a visit to `/no-such-page` and the not-found page's home link reached by keyboard with the ring 2px solid at a 2px offset. Verify the spec passes on `desktop-chromium`.
- [x] 4.3 `e2e/lessons.spec.ts` near line 396: the comment reads "R5-S2: each title is a link to its lesson page; only the link targets are checked here." Verify by reading the diff.
- [x] 4.4 Verify `scripts/check-scenario-coverage.sh --strict` passes.

Item 6 (the rail) is already done on `main` by a52979ac: no task.

## 5. Checks, shots and reviews

- [x] 5.1 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run `parts`, `lessons`, `focusRing` and `rail` on `desktop-chromium`. All pass.
- [x] 5.2 Capture the shot list of design.md "UI design" (one full screen and the two tree-head crops, the "before" from `main`) in `screenshots/ui-course-lesson-page-followups/` by `.agents/zshots.md`.
- [x] 5.3 The `test-runner` role runs the full Playwright suite on all 3 projects. Verify it reports no failure of this change.
- [ ] 5.4 Write the live-check items of design.md into the PR block.
- [ ] 5.5 PR-level review: `code-gate-reviewer` and `visual-reviewer` together; no open finding to fix in the PR.

## Workflow follow-up

- Code review gate, as 5.5 says.
- List in the PR block "Engineer must look" the points of proposal.md "Engineer must look", with the design-code edits left to the engineer.
- Archive in the same PR after code approval: sync the delta (MODIFIED `web-content-structure` R5, R9 and R20).
- At archive, its own step: replace the Purpose line of `openspec/specs/web-content-structure/spec.md` (a delta cannot change it) with exactly: "The teacher's content structure screens in the web client: the Courses page, the course page with its lessons, and the lesson page with its parts and lesson tree. Creating and renaming courses; creating, renaming, moving and deleting lessons and parts; the affected-student count in delete dialogs; in English and Russian, on desktop and phones, and by keyboard."
- Mark the PR ready for the final code owner review.
