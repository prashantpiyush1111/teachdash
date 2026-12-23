# Proposal

## Clarifications

All decided by the main agent on the engineer's delegation (unattended run); no question was put to the engineer.

1. **D1. Which readers are fixed?** `StudentLessonsPage`, `StudentResultsPage`, `LessonPreviewPage`, `StudentCoursePage` and `StudentLessonPage`; all five read the state through `ownLinkState`, and every link to them writes `userId`. Reason: same rule, one call each, and the issue asks to check them.
2. **D2. Which are left out?** `AdminTeacherPage` (`title`, `from`): only an admin renders it (the role guard redirects everyone else) and every admin may read every teacher. `joined` on the student's home and the join page: the entry is replaced with `state: null` on mount, so it does not outlive the visit; the join page is also changed by open PR #893.
3. **D3. What does the helper drop for another user's state?** Also `studentName` and `lessonTitle`. The markers (`itemEntry`, `ownQueryChange`) stay.
4. **D4. A state with no user id (written before the deploy)?** It counts as another user's, as on the course and lesson pages (web-content-structure R5-S10, R9-S42). Pages with a lookup fetch the name; the results page has none and shows "Results" and "Back: Lessons" on that one old entry.
5. **D5. Names in not-found states?** No student's name, also not the teacher's own: the student's lessons `h1` is "Lessons"; the results parent line is "Lessons", its back link and button "Back: Lessons". Existing copy, no new key. This changes web-course-students R3-S9. An owner check alone that keeps R3-S9 was rejected because the issue asks for no name.
6. **D6. Other not-found states?** The preview, student course and student lesson pages do not change for the own user: they hold lesson and course titles, not a person's name, and the owner check removes another user's titles. A load failure (not a 404) keeps the own names too.
7. **D7. Where does the rule live?** One ADDED requirement, web-client R49 (R47 and R48 are reserved by open issue #581). MODIFIED: web-course-students R3 and R5 only. Scenarios elsewhere that list the state's keys (web-content-items R21-S4, web-student-content R2-S13) are not modified: R49 says the user id is added to those keys.
8. **D8. How is the two-user flow tested?** In Playwright with a real logout and login in one tab, and per page in Vitest with held requests.
9. **D9. Existing tests?** Those whose states have no user id, or assert the exact keys, are updated; no scenario is weakened except the THEN of R3-S9, changed on the issue's own words.

Research angles: one, agreed for the run by the main agent, on the readers and writers of link state and the not-found states (`frontend-researcher`). Conclusion: five readers need the owner check, five writer files need `userId`, the helper needs two more keys and two pages need a not-found fix; no requirement touched by an open PR is needed.

## Why

The browser keeps a link's router state in the history entry, also across a logout. After another account logs in in the same tab, Back shows the first user's student names and lesson and course titles (#853). The results and student's lessons pages also show the student's name after a 404.

## What Changes

- The names and titles of a link state count only for the signed-in user who wrote it, on five pages; every link to them adds the user's id.
- The not-found states of the student's lessons page and the results page show no student's name.
- A history entry written before the deploy is read as one without names (D4).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: ADDED R49, link state counts only for the user who wrote it.
- `web-course-students`: MODIFIED R3 (not-found `h1`) and R5 (state keys of "Results", not-found back link and parent line).

## Out of scope

- The admin's teacher page and the `joined` message (D2).
- The not-found states of the preview, student course and student lesson pages for the own user (D6).
- Clearing the browser history at logout; any backend change (access is already checked there).
- web-auth R7 and R8, web-teacher-students R4, web-admin-teachers R3, web-client R24 and web-content-items R4-R6 (open PRs), and `.agents/design/`.

## Impact

`frontend/src/pages/` only: `linkState.ts`, the five readers, the writers (`CoursePage`, `StudentLessonsPage`, `LessonPage`, `StudentCoursePage`, `CabinetPage`), their Vitest tests and Playwright tests. No API, dependency, migration or i18n change.
