# Loading, error and banner layout

## Clarifications

Unattended run (orchestrator mode). Issue #567. "issue" marks a decision written in the issue; "comments" one from its comments; the others are "decided by the main agent on the engineer's delegation".

1. **How wide is a banner with "Try again"?** It fills its container; the button keeps its own width. One change in `ErrorWithRetry.module.css`. (issue)
2. **What is added to the banner re-check list?** The student lesson page (load error, answers read failed, re-read failed), the teacher lesson preview (page load error, part items error), the teacher results page, and `/teacher/students` with a success banner and a load error together. (comments)
3. **The assign student dialog's height?** Steady between loading, ready and load error. (issue)
4. **The count arriving late on phones?** `PageHeader` gets `reserveCount`, used on the admin teacher page. (issue)
5. **Space for a list of unknown height?** `design-code.md#States` records that page loading reserves nothing. No code change. (issue)
6. **Long lists?** `content-visibility: auto` on `DataTable` rows, if focus, scroll-into-view and the phone layout still work. (issue; they do not, see 16)
7. **An "Open" badge on open lesson rows?** Not added. No code change. (issue)
8. **The delete dialogs' buttons when the count answers 0?** They stay still: the line is reserved, in the shared part, so #651 reuses it. (decided by the main agent on the engineer's delegation; reason: a tap aimed at Keep could land on Delete)
9. **May `design-code.md` change?** Wording edits are allowed in this PR. No token, radius or shadow change. Other `.agents/design/` files are not edited; an engineer point is logged instead. (decided by the main agent on the engineer's delegation; reason: the stated behaviour changes)
10. **If the PR grows too big?** Take the items in the issue's order; the rest is a second PR of the same issue. (decided by the main agent on the engineer's delegation; reason: the issue's Size section)
11. **Assign dialog mechanism?** The body keeps the field's height in loading, ready and load error; the load error's secondary "Try again" stands in the foot after "Cancel", in the place of "Assign". (decided by the main agent on the engineer's delegation; reason: only this keeps title and foot still at 360 too, with the least empty space; undo: put `ErrorWithRetry` back in the body)
12. **Delete dialog reserve?** The shared `DeleteImpactLine` keeps the height of the count sentence in every state (a hidden CSS copy, not in the accessibility tree). (decided by the main agent on the engineer's delegation; reason: one line still lets the buttons move for a count of 1 or more. The n = 0 dialog has a gap of up to two lines, which departs from the "about one line" of the issue comment)
13. **Where is `reserveCount` used?** `/admin/teachers/:id` and `/teacher/students`. The second is covered by `web-client` R42, not by `web-teacher-students` (overlap with PR #868); in `StudentsPage.tsx` only that prop is added. (decided by the main agent on the engineer's delegation; reason: the same jump, one prop)
14. **When does the count line stay reserved?** While the count can still come (loading, load error); not-found drops it. (decided by the main agent on the engineer's delegation; reason: "Try again" then moves nothing on success)
15. **`visual-criteria.md` §6 reads against item 5.** The file is not edited; `design-code.md` ranks above it; engineer point. (decided by the main agent on the engineer's delegation; reason: decision 9)
16. **Where does `content-visibility: auto` apply?** Nowhere: `DataTable` rows render in full at every width. From 64rem it breaks the subgrid columns (measured in Chromium and WebKit). Below 64rem it was built and removed in the code phase: in WebKit a scroll to the end stops short, because the rows get their real height only when near and the scroll position is not corrected (`/admin`, 8 teachers, 360 x 520: rows guessed at 113 px become 153.6 px, `scrollHeight` goes from 1330 to 1492 px while `scrollY` stays 810; without the rule the scroll reaches the end). `rail.spec.ts` R36-S24 caught it. No size guess fits rows of any height. `design-code.md#Components/Data table` records the exception to `checklist.md`. (decided by the main agent on the engineer's delegation; reason: the issue's own condition fails)
17. **A scenario or test for item 6?** None: no code changes; R36-S24 guards the scroll to the end. (decided by the main agent on the engineer's delegation)
18. **What stays still in the assign dialog?** Its height and the top of the title and of the foot's buttons between loading, ready and load error. "Cancel" may shift sideways at 1280, because "Try again" and "Assign" have different widths: no width reserve. (decided by the main agent on the engineer's delegation; reason: `Button` reserves one label only, and the shift can only bring a tap onto "Try again", which is harmless)
19. **The assign dialog body's height at 360 px?** The larger of the field and a two-line banner, not the field alone: at 360 the load-error banner has two lines in `en` and `ru` and is 3.2 px taller than the field, so R1-S10 would fail. The field sits at the bottom of the space, so the 20 px gap to the foot stays; the dialog is 3.2 px taller at every width. (decided by the main agent on the engineer's delegation; reason: found in the code phase, the closest solution that keeps the scenario)

## Research

Two angles, both `frontend-researcher`:

- Items 1-5 and the delete dialogs: the banner also needs `align-self: stretch` (join-link panel); the assign dialog needs "Try again" in the foot; the delete line needs a reserve sized to the count sentence; `/teacher/students` has the same header jump as the admin teacher page. No new token, i18n key or ADDED requirement.
- Item 6: the rule breaks the subgrid columns from 64rem; below 64rem it seemed to work, and the gain is small at 100 rows and clear at 500. The code phase found the WebKit scroll defect of Clarification 16.

## Why

Loading, error and delete states move content or buttons while a person is aiming at them, and banners with "Try again" are narrower than every other banner.

## What Changes

- Banners with "Try again" fill their column or container; the button keeps its own width.
- The assign student dialog keeps its height and the top of its title and foot buttons between loading, ready and load error; the load error's "Try again" is in the foot.
- `PageHeader` gets `reserveCount`, used on the admin teacher page and `/teacher/students`.
- The lesson, part and item delete dialogs keep their buttons still from "Counting students…" to the count, zero or the failure.
- `DataTable` rows do not get `content-visibility: auto` (item 6: no code change, no scenario; Clarification 16).
- `design-code.md` records the above and that a list of unknown height reserves no space (item 5: wording only, no scenario).
- No "Open" badge is built (item 7: no change, no scenario).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: R31 (R31-S12, the retry banner's width), R42 (`reserveCount`, R42-S5; the header's padding rule leaves the description and stays in R42-S4).
- `web-admin-teachers`: R7 (R7-S5 and R7-S8, the kept count line).
- `web-course-students`: R1 (R1-S10, the dialog's foot and steady height).
- `web-content-structure`: R13 (R13-S2, R13-S5 and R13-S6, the buttons stay where they were).

Items 5, 6 and 7 have no scenario: they change no behaviour.

## Impact

Frontend only: `frontend/src/ui/` (`ErrorWithRetry`, `PageHeader`, `Text`, one small new layout component for the dialog's field space), `frontend/src/pages/` (`AssignStudentDialog`, `DeleteImpactLine`, `AdminTeacherPage`, `StudentsPage`), their tests, and `.agents/design/design-code.md`. No API, backend, migration, i18n key, token or dependency change.

## Out of scope

- Reserving space for lists of unknown height; the "Open" badge.
- The assign dialog's other states (none, all assigned, submit error, student gone): their height changes as today.
- `content-visibility` on table rows, and paging.
- Edits to `.agents/design/visual-criteria.md`, `checklist.md` or other design files.
- Requirements touched by open PRs (`web-client` R2, R15, R43; `web-teacher-students` R1, R2, R3, R5; `web-course-students` R6; `web-content-items` R4, R5; `web-item-test` R5; `web-item-numeric`; `web-item-free-text`).
