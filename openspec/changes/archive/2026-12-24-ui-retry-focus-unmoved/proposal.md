# Proposal

## Why

On eight pages, when a pressed "Try again" is answered, the app moves focus even if the person has moved it to another control while the request ran. `design-code.md` "Accessibility" says that nothing is restored then. Issue #900.

## Clarifications

Decided by the main agent on the engineer's delegation:

1. One PR for all pages. After a retry answers, focus moves only if the user has not moved it meanwhile (`frontend/src/ui/focusUnmoved.ts`, already used by StudentsPage, CoursesPage, CoursePage, AdminTeachersPage). One condition per page, no redesign.
2. Pages: JoinLinkPanel (the two success branches), StudentResultsPage, LessonPreviewPage, StudentTeachersPage, StudentCoursePage, StudentLessonsPage, CabinetPage, AdminTeacherPage. This is over the one-page limit of `openspec/workflow.md`; accepted because each is the same one-line condition (goes to "Decisions to check").
3. StudentLessonPage is left out: open PR #936 changes its test and AnswerFrame, open PR #951 changes the page, its test and web-student-content R4. Its retries are tracked in #968 (depends on #900, #936, #951). LessonPage was done in #568 (PR #958). AnswerFrame "Send" is in #700. The stale preview title is #957.
4. Only MODIFIED requirements, no ADDED ones. New scenario ids continue after the last on main.
5. Unit tests only, no new e2e. `UI design: none`, no screenshots.
6. Open PRs of andreilebedevops checked by the orchestrator on 2026-12-24: #959 modifies web-content-items R2, R7, R12, R13, R15; #951 modifies web-student-content R4 and adds R8, R9; #936 adds web-student-content R6, R7; #935 web-client. None changes a requirement or page file of the eight pages, so no further page is left out.

Decided by the orchestrator in the unattended run:

7. Each existing scenario that states the focus move without a condition gets the short condition "when the person has not moved focus meanwhile" (or equivalent). In addition each page gets one new scenario for the person who has moved focus, so that the scenario coverage check demands a test for it. Where a page moves focus after success and after failure, the one scenario covers both outcomes.
8. The meaning of "has not moved" is that of `focusUnmoved`: focus is nowhere, on `<body>`, on `<main>` or still on the pressed button. The helper is not changed.
9. Two existing tests in `StudentsJoinLink.test.tsx` (web-teacher-students R4-S10, "no link" part, and R4-S14) focus the button before the click, as a real press does. jsdom's click left focus on "Join link", which now counts as moved. Their assertions are unchanged; a fresh `reviewer` checked the test diff (no findings).

## Research

One angle, `frontend-researcher`: where the unconditional move is, which spec sentences state it and which tests sit beside it. Conclusion: it is in all eight pages of decision 2 (and in StudentLessonPage), each needs one `focusUnmoved` condition, nothing visible changes, and the existing tests stay valid.

## What Changes

- After "Try again" is answered (success, failure or not-found, wherever the page moves focus then), the eight pages move focus only when the person has not moved it meanwhile.
- The JoinLinkPanel failure case already behaves so; only its two success cases change.
- The specs state the condition and gain one scenario per page.

## Out of scope

- StudentLessonPage (#968), LessonPage, the "Send" focus of AnswerFrame and the preview title (decision 3).
- Focus moves at the press itself, and moves after other actions than "Try again".
- Any change to `focusUnmoved` or to what is shown.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-teacher-students`: R4 (join link panel).
- `web-course-students`: R3 (lessons for one student), R5 (results page).
- `web-content-items`: R22 (lesson preview, page and part retry).
- `web-student-teachers`: R1.
- `web-student-content`: R1 (courses), R2 (lessons of a course). R3 and R4 are not touched.
- `web-admin-teachers`: R7 (teacher page).

## Impact

`frontend/src/pages/`: the eight pages of decision 2 and their unit tests. No API, dependency, i18n, style or backend change.
