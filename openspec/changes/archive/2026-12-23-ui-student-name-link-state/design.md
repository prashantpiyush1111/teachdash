# Design

## Context

`pages/linkState.ts` has `ownLinkState(state, userId)`, used by the course and lesson pages. Five other pages read `location.state` directly, and some links to them write no `userId`. Pages under `RequireRole` render only for a signed-in user of the role, so the id is known on the first render. A logout unmounts the page and replaces its entry with `/login`; a login replaces that entry with the cabinet. Earlier entries keep their state, so the next user reaches them with Back.

## Decisions

- **One helper.** `ownLinkState` also deletes `studentName` and `lessonTitle`. Each of the five readers takes the id from `useAuth()` and passes `location.state` through it before reading. Markers stay. Reusing the helper beats a check per page; clearing history at logout is not possible in the browser.
- **Writers stamp `userId`.**

| Writer | Keys | Change |
|---|---|---|
| `CabinetPage` course link | `title` | add `userId` |
| `CoursePage` student row | `title`, `courseTitle` | add `userId` |
| `StudentLessonsPage` "Results" | `lessonTitle`, `studentName` | add `userId` |
| `LessonPage` "Preview" (`state` and `navigate`) | `title`, `courseTitle` | add `userId` |
| `StudentCoursePage` lesson link | `title`, `courseTitle` | add `userId` |

  `CoursesPage`, the lesson row of `CoursePage` and the other `LessonPage` writes already stamp. A writer passes only values from the filtered state or its own loads, so a foreign title is never re-stamped. A reader guarded while its writer is missed would lose the name for the right user, so each writer is asserted (web-client R49-S4).
- **Not-found.** `StudentLessonsPage` uses `lessonAccess.titleFallback` for the `h1` when not assigned. `StudentResultsPage` uses no `studentName` in the parent line, back link and button when not found. The other three pages need no not-found change (proposal D6).
- **Requirement number.** web-client R49; R47 and R48 are reserved by open issue #581.
- **Tests.** web-client R49-S1 in a new `e2e/linkStateUsers.spec.ts`; R49-S2 to S4 in the pages' Vitest files.

No new dependency. No Flyway migration. Nothing logged (constitution section 5). No text from the backend or new string: the UI stays in English and Russian from existing keys (section 9). Access rules are unchanged and stay on the backend (section 8); no new external request (section 10).

## Risks

- web-course-students R3 loses its sentence "The scenarios give the details.": with it the description is over the 500-character limit of `--strict`.
- On a history entry written before the deploy the results page shows "Results" and "Back: Lessons" for good (no lookup). One-off.
- The student's lessons page with a dropped state now requests the course's students; a 404 of it gives the same not-assigned state.
- web-course-students R4-S1, R4-S2 and R5-S13 speak of names in the `h1` or parent line across several states. They stay as they are: in the not-found states there is now no name to translate or wrap.
- A Vitest state with a hard-coded id that differs from the signed-in user of the test would pass a negative case for the wrong reason; R49-S2 and S3 use the state the real link wrote.

## UI design

### Screens touched

Student's lessons page, results page, lesson preview, student's course page, student's lesson page. No layout, token, component or density change; only text differs.

### Layout (desktop and 360 px)

Unchanged on every screen.

### States per screen

| Screen | Empty, success | Loading, failed | Not found |
|---|---|---|---|
| Student's lessons | unchanged | own state: unchanged; other: "Lessons" until the lookup answers | `h1` "Lessons", alert, "Go to the course"; phone parent is the own course title or "Course" |
| Results | unchanged | own state: unchanged; other: "Results", "Back: Lessons" | "Results", back link "Back: Lessons" (below 64rem parent "Lessons", button "Back: Lessons") |
| Preview | unchanged | own state: unchanged; other: "Lesson", "Back: Lesson", parent "Course" | unchanged |
| Student course | unchanged | own state: unchanged; other: "Course" until the lookup answers | unchanged |
| Student lesson | unchanged | own state: unchanged; other: "Lesson", "Back: Course" until the own reads answer | unchanged |

Disabled states: unchanged.

### Copy (i18n keys and text)

No new or changed key. Used: `lessonAccess.titleFallback` "Lessons", `lessonResults.titleFallback` "Results", `lessonResults.backFallback` "Back: Lessons", `parts.pageTitleFallback` "Lesson", `lessons.pageTitleFallback` "Course", `lessonPreview.back` "Back: {{lesson}}", `studentLesson.back` "Back: {{course}}".

### A11y

Focus order, focus moves and keyboard are unchanged. The back button's accessible name follows the parent line or target shown, so it holds no foreign name. `role="alert"` and `role="status"` regions are unchanged.

### Components and tokens

`TitleBar`, `BackLink`, `PageHeader`, `StatusMessage`, all reused unchanged. New tokens: none.

### Visual plan

- **Results, not found:** primary the danger alert, secondary `h1` "Results" and the link "Go to the course", tertiary the back link "Back: Lessons". Tokens used: as now; new: none. Layout and density: unchanged.
- **Results, other user's or unstamped state, loading or failed:** as a pasted address.
- **Student's lessons, not assigned:** `h1` "Lessons", alert, link; phone back label stays the own course title or "Course". Layout and density: unchanged.
- **Student's lessons, other user's state:** as a pasted address.
- **Preview, student course, student lesson, other user's state:** as a direct open. Not-found look unchanged.

### Live-check items

- `/teacher/courses/:c/students/:s` and `.../lessons/:l`, teacher A then teacher B in one tab, `en`, 1280 and 360 px: B presses Back; no name of A anywhere, also after the alert. Not a shot: needs a real logout, login and Back.
- `/teacher/courses/:c/lessons/:l/preview`, the same two teachers, `en`, 360 px: back button and parent line are generic. Not a shot: phone width.
- `/student/courses/:c` and a lesson, student A then student B in one tab, `en`: no course or lesson title of A. Not a shot: needs the account switch.
- `/teacher/courses/:c/students/:s` and `.../lessons/:l`, teacher A from the link, student unassigned elsewhere, `ru`, 360 px: no student's name in the title bar, parent line or back button name. Not a shot: locale and width.
- Own teacher, `ru`, 360 px: a reload of the results page keeps «Результаты: ...» and the back name. Not a shot: locale and width.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- "Empty: text that says what is missing and, where there is one, a `src/ui/` action" (`design-code.md#States`).
- "Error banners `role="alert"`, success and neutral `role="status"`" (`design-code.md#Accessibility`).
- "a view change focuses the new view's heading unless a rule names another target" (`design-code.md#Accessibility`).
- "A title bar ... shows the page title ..., a small muted parent line above it when there is one, and a back icon button when the page has a parent" (`design-code.md#Components/Rail and phone tab bar`).
- "The `aria-label` is the tooltip's i18n text plus the object, built from the same key"; "so the visible text is the start of the accessible name (WCAG 2.5.3)" (`design-code.md#Buttons, icons and tooltips/Tooltips and icon-only buttons`).
- "UI copy is neutral, sentence case, second person, no apologies" (`design-code.md#Copy and languages`); "UI copy goes through i18n" (`project-rules.md#Base rules`).
- "A name stays in the base case through a colon form" (`design-code.md#Copy and languages`): the existing "Back: {{name}}" keys do this.
- "Pages in `frontend/src/pages/` import no CSS and set no `className`" (`project-rules.md#Base rules`).
- "Keep terminology ... and factual copy consistent" (`visual-passes.md#Polish`): not-found states reuse the fallbacks that a direct open already shows.
- "Teacher data is private and its owner is always clear" (`product-brief.md#Product Principles`).

### Shot list

Desktop 1280x800. No full screens: no screen's layout or main content changes, so there are fewer than 3.

1. Crop, results page not found reached from the "Results" link (back link, `h1`, alert), before and after: the back link text changes.
2. Crop, student's lessons page not assigned reached from the name link (`h1`, alert, link), before and after: the `h1` changes.

The other users' states look like the direct-open states, so tests cover them.
