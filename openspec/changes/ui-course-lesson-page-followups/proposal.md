# Proposal

## Clarifications

The run is unattended (delegated mode). Each answer says who decided it. Base: `main` a84a8317.

**Engineer's decision (2026-12-22, the engineer's own answer)**

1. May this PR edit the design sources? No edit of `.agents/design/design-code.md` or anything under `.agents/design/`. The design-code edits of the last checklist item (D14 into the Tree section, the D7 exception in "Verb forms") are left out and listed for the engineer. The Purpose line of `openspec/specs/web-content-structure/spec.md` stays in scope.

**Decided by the main agent on the engineer's delegation** (the engineer was not asked)

2. Scope: the 7 checklist items of the issue body, in the order listed, less the design-code edits of decision 1. If the PR grows too large, take the items in order, leave the rest for a second PR of this issue and state which are left. No item was left out for size.
3. The 11 comments on the issue are out of this PR and stay on the issue for a second PR (listed under "Out of scope"). One exception: the wrong decision number in a test comment of `LessonPage.test.tsx` (D30 should be D32) is fixed because this PR touches that file.
4. (Q1) Item 5 covers the course page and the lesson page, not the course page only, because the lesson page has the same leak. It does not cover every reader of link state. The student-name leak on the student pages is an existing defect outside this PR: follow-up #853. The fix removes the stale titles and adds no exposure.
5. (Q2) The spec records the new behaviour: MODIFIED R5 and R9 of `web-content-structure` (one clause in R9-S3, new R5-S10 and R9-S42). No new requirement.
6. (Q3) `pages.test.tsx` gets the tag `web-client/R36-S1` and the `focusRing.spec.ts` lesson case the tag `web-client/R30-S1`, each only if the test really asserts what the scenario says; a missing assertion is added. `pages.test.tsx` already asserts exactly one `main`. The `focusRing.spec.ts` case asserts the ring on lesson page controls, none of them named by R30-S1, so it gets one added step: the not-found page's home link, reached by keyboard, has the 2px solid ring at a 2px offset. Nothing is removed. Tags only: no delta to R30 or R36.
7. (Q4) Item 6 is ticked as already done on `main` (commit a52979ac); no code.
8. (Q5) Of the "Course" fallbacks only the tree's name line goes empty while pending; the header course line, the back button and the parent line keep "Course", so no control loses its name.
9. (Q6) The empty line keeps its height by CSS `min-block-size: 1lh`; no new token, text or component.
10. (Q7) Item 1 is fixed by tracking the newest list request and clearing the lock once it has answered, in the delete, part-gone and move paths, not by the issue's `partsSeq` comparison: a create or a rename bumps `partsSeq` without a request, so the lock would never clear. No delta: R11 already demands the behaviour.
11. (Q8) Only the comment at `LessonPage.test.tsx:4656` changes; the test title at `:4629` stays.

**Run decisions of the unattended run, on the engineer's delegation: spec critique round 1** (the engineer was not asked)

12. (F1) The lesson page's preview link keeps its state `{title, courseTitle}` (web-content-items/R21-S4): no user id there, and its test expectation stays. That reader and writer stay with #853.
13. (F2) The empty tree name is tied to the code's condition, until the first load (course, lessons and parts) has answered; when `course` is set does not change.
14. (F3) R9-S42 also requires the titles for the same teacher after a lesson opened from the tree and after an item push below 64rem.
15. (F4) MODIFIED R20 joins the delta, for R20-S16 only (this extends decision 5, which named R5 and R9): the entry's other state is kept except titles and a part written for another account or with no user id. For the same teacher's own entry nothing changes. Rejected: keeping the foreign state, which would adopt it under the new id.
16. (F5) `pages.test.tsx` gets the teacher rail assertions of R36-S1; none is removed.
17. (F6) The part lock waits on a promise that never rejects.
18. (F7) The move and part-gone tests are tagged R11-S10 and R12-S7 or R11-S5, not R11-S14.
19. (F8) R5 and R9 each get one SHALL sentence for the new rule; their other wording is shortened to stay under the validator's limit, with no rule removed.

**Run decision of the code phase, on the engineer's delegation** (the engineer was not asked)

20. The edits to existing tests are those of design.md "Existing tests this change edits". A fresh `reviewer` checked them: none weakens its scenario; the R36-S1 test got the rest of the teacher's rail clauses, and two `userId` additions were added to that list.

**Research angles**

One `frontend-researcher` angle (the 7 items against the current code, specs and tests; read from the code, nothing run). Conclusions: items 1 to 5 and 7 are still open; item 6 is already fixed; comparing `partsSeq` for item 1 would leave "Up" and "Down" locked; the lesson page has the leak of item 5 too; the Purpose line can only be edited directly (a delta `## Purpose` is ignored for an existing spec).

## Why

Issue #568 collects the leftovers of the course page and lesson page: a lock cleared too early, a doubled "Course" in the loading tree, another teacher's titles shown after an account switch in one tab, and gaps in tests, tags and spec text.

## What Changes

| Issue item | State |
|---|---|
| 1. A stale reload clears the part lock | Fixed: "Up" and "Down" stay ignored until the newest list request has answered. |
| 2. The loading tree shows "Course" over "Course" | Fixed: the name line is empty and keeps its height until the first load (course, lessons and parts) has answered, if the link gave no title. |
| 3. The R9-S10 test runs only the failed case | Test adds the loading case. |
| 4. Test tags and a stale comment | Two tests retagged to `web-client` scenarios (one gets one added step), one comment reworded. |
| 5. A stale title after a teacher switch | Fixed on the course page and the lesson page: link state carries the user's id, and a state of another user, or without an id, gives no title and no part. |
| 6. The rail marks "Courses" on any `/teacher/*` | Already done on `main` by a52979ac; no code. |
| 7. The spec Purpose names only the Courses page | Purpose line edited at archive. The design-code edits of this item are left to the engineer (decision 1). |

Design-code edits left to the engineer: D14 into the Tree section; the D7 exception in "Verb forms"; and, found by this change, `design-code.md` "Components/Tree (lesson tree)" does not describe the empty name line of a pending course.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-content-structure`: R5 (new R5-S10) and R9 (a clause in R9-S3, new R9-S42), each with one new SHALL sentence about link state and its other wording shortened with no rule removed; R20 (the clause of R20-S16 about the entry's other state; its text is unchanged).

## Out of scope

- The 11 comments on #568, which stay on the issue for a second PR: the reveal rule and a pointer press; focus and guards while a request runs; `showGone` and the item delete dialog; the 500 text of the two delete dialogs; the wide `replace` that drops the title state; the rename status below 64rem; the part link's focus ring and padding; `load()` and the lesson dialogs; the late 404 row; `enterGone` neighbours and `onPartGone`; the stale preview title. (The D30/D32 comment of the same list is fixed here, decision 3.)
- The student-name leak on the student pages: #853.
- The other readers of link state: the lesson preview page, the student-role pages and the two teacher-side student pages (decision 4). #853 also lists the preview page and the student-role pages as readers to check.
- The design sources under `.agents/design/` (decision 1). No backend, API, migration, i18n key or dependency change.

## Impact

- Code: `frontend/src/pages/LessonPage.tsx`, `CoursePage.tsx`, `CoursesPage.tsx`, a new `pages/linkState.ts`, `ui/LessonTree.tsx` and `ui/LessonTree.module.css`.
- Tests: `PartDialogs.test.tsx`, `LessonPage.test.tsx`, `LessonPageActions.test.tsx`, `LessonPageMarker.test.tsx`, `CoursePage.test.tsx`, `pages.test.tsx`, `e2e/parts.spec.ts`, `e2e/focusRing.spec.ts`, `e2e/lessons.spec.ts`.
- Open PR overlap: #851 modifies `web-client` R12, R29 and R36, `web-auth` R2, R5 and R6, and `web-admin-teachers` R5. This change has no delta to any of them (R36 and R30 get test tags only). No open PR modifies `web-content-structure`.

## Engineer must look

- Deviation: item 5 also covers the lesson page (the issue names the course page only), decision 4.
- Deviation: item 1 does not use the issue's `partsSeq` recipe, decision 10.
- The issue's design-code edits are left out (decision 1).
- R20-S16 is modified although decision 5 named only R5 and R9: decision 15.
- The PR says `Closes #568`, but the issue must stay open, or be reopened, for the comment points.
- Changed existing tests: two tags, one added step, added rail assertions, one comment reworded and link state data gaining the user's id (design.md "Existing tests this change edits").
- The student-name leak is filed as #853.
