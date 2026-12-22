# Design

## Context

See proposal.md for the motivation and the decisions. Line numbers are those of `main` a84a8317; paths are under `frontend/src/`.

- `pages/LessonPage.tsx`: `reloadParts` numbers each list request with `partsSeq` and answers `'stale'` when superseded, but every caller that holds `lock` clears it when its own request answers. `onDeleted` and `onPartGone` set `lock = 'reload'`, `onMove` sets `'move'`. `onCreated` and `onRenamed` also bump `partsSeq`, with no request.
- The tree gets `courseName`, which falls back to "Course"; `course` is set only when the course, lessons and parts requests have all settled.
- `CoursePage` (`stateTitle`) and `LessonPage` (`readState`) show titles from the router state. `history.state` outlives a logout, so the next account of the same tab reads them after Back.

## Goals / Non-Goals

- Goals: the three behaviour fixes (items 1, 2, 5) with the smallest change, and the test and tag items (3, 4).
- Non-goals: the 11 issue comments; the other readers of link state (preview, student and teacher-side student pages, #853 for the student name); `CoursePage`'s own lock (Delete and Rename are refused while it is held, so no second reload can start); any change to `.agents/design/`.

## Decisions

### D1. The lock is released when the newest list request has answered (item 1)

A ref (`latestReload`, initially a resolved promise) holds the promise that `reloadParts` itself returns for its newest call, not the `listParts` one: that promise resolves to `'failed'` or `'gone'` and never rejects, so a failed newest reload ends the wait and the lock is still released. A helper waits until the newest one has answered:

```ts
let seen
do {
  seen = latestReload.current
  await seen
} while (seen !== latestReload.current)
```

The delete path (`onDeleted`), the part-gone path (`onPartGone`) and the move path (`onMove`) release `lock` only after that wait. Each releases only the kind of lock it set (`'reload'` or `'move'`): the older delete's request can answer after the newer one has released the lock and the teacher has started a move, and it must not end that move's lock. `onMove` keeps using the result of its own request for the status and focus, as today; only the release waits.

Why not compare `partsSeq`, as the issue says: a create or a rename bumps it with no request behind it, so the delete's reload reads as superseded while nothing newer runs, and the lock would stay for the life of the page. Alternative considered: a second counter with `reloadParts` releasing the lock itself: smaller for delete, but it leaves the move case, where a "Try again" pressed during the move's reload supersedes it.

`load()` (the first load and the lessons "Try again") is not a list reload of this kind: it has its own sequence (`loadSeq`) and stays as it is (an issue comment, out of scope).

Interleavings the tests cover: two deletes, the older answering first; the newer answering first, then a move started, then the older answering; a delete, then a rename while the reload is held; the same with a create; the newest reload failing (R11-S14 run 2) or answering 404 (not-found, R9-S6); a move whose reload is superseded by "Try again" of the list alert.

### D2. The pending tree name is empty (item 2)

`LessonPage` passes `LessonTree` no name (`courseName?: string`, `undefined`) until the first load (course, lessons and parts) has answered, that is while `course === undefined`, if the link gave no course title; otherwise the present `courseName`. When `course` is set does not change. `ui/LessonTree.module.css` `.name` gets `min-block-size: 1lh`, so the line keeps its height (precedent `ui/StatusMessage.module.css`). `courseName` itself keeps its "Course" fallback for the header course line, the back button and the phone parent line. Alternative: a non-breaking space in the markup, which puts filler text in the tree.

### D3. A test-only run for the loading tree (item 3)

The R9-S10 test "focuses Hide" gets a second run with the lessons request held. No code change: the Show handler already falls back to the "Hide" button.

### D4. Link state carries the user's id (item 5)

A small new module `pages/linkState.ts`, one pure function:

```ts
// The link state as written for this user; titles and the part of anyone else, or of a state
// with no user id, are dropped. Other keys (the frame's and the item entry's markers) stay.
ownLinkState(state: unknown, userId: string | undefined): Record<string, unknown>
```

If `state.userId === userId` (and `userId` is defined) it returns the state; else the state without `title`, `courseTitle`, `partId` and `userId`; `{}` for a non-object. The pages take `userId` from `useAuth()` (`state.status === 'user' ? state.user.id : undefined`).

Readers: `CoursePage`'s `stateTitle` (the `h1` and the `courseTitle` it passes to a lesson link) and `LessonPage`'s `readState` (`title`, `courseTitle`, `partId`) read the result of this function. `hasMarker` and `withoutMarker` keep reading the raw state.

Writers add `userId` beside the titles:

| Writer | Where |
|---|---|
| Courses list, course title link | `CoursesPage.tsx:165` |
| Course page, lesson title link | `CoursePage.tsx:614` (`courseTitle` is the loaded one or the checked state's) |
| Lesson page, item pushes below 64rem | `LessonPage.tsx:1056`, `:1146`, `:1403` |
| Lesson page, the replace after a part pick (R9-S12) | `LessonPage.tsx:2234` |
| Lesson page, `openLesson` | `LessonPage.tsx:2255` |
| Lesson page, the replace after a lesson rename | `LessonPage.tsx:2373` |

The lesson page's preview link (`LessonPage.tsx:2507`, `:2519`) keeps its state `{title, courseTitle}`, taken from loaded data, with no `userId` (web-content-items/R21-S4). `LessonPreviewPage` does not check the writer; that reader and writer stay with #853.

Replaces that must keep the user id: the part pick builds a new object, so it names `userId`. The rename replace spreads the old state: it spreads the result of `ownLinkState`, then sets `userId` and the new `title`, so a foreign `courseTitle` or `partId` is never adopted under the new id. Replaces through `withoutMarker` and `latestLocation.current.state` pass the raw object on unchanged, so they keep its `userId`, own or foreign.

Edge cases: a reload keeps `history.state`, so the same user keeps the titles; the same user logging in again matches; an entry written before the deploy has no `userId` and shows "Course" or "Lesson" until the load answers; creating a lesson or course writes no state.

The id adds no exposure: the state already holds the titles, and the only new value is the id of the user who wrote it. Alternative considered: clearing foreign state once in `AppFrame`: pages read the state on their first render, and a replace there would disturb the focus rule.

## Existing tests this change edits

None loses an assertion or gets a weaker one.

| Test | Edit | Why not weaker |
|---|---|---|
| `pages/pages.test.tsx:566` | tag `web-content-structure/R9-S1` becomes `web-client/R36-S1`; added teacher rail assertions: no header, the wordmark, the nav "Main" with "Courses" and "Students", the Profile button, no "Back" button, each link's icon, Profile directly below the last item as the only other rail control | Only adds; it asserted of R36-S1 only the one `main`. R9-S1 stays covered by `LessonPage.test.tsx` and `e2e/parts.spec.ts`. |
| `e2e/focusRing.spec.ts:107` | tag `web-content-structure/R9-S10` becomes `web-client/R30-S1`; one added step for the not-found home link | Only adds an assertion. R9-S10 stays covered by `LessonPage.test.tsx`, `e2e/parts.spec.ts` and `usePendingFocus.test.tsx`. |
| `e2e/lessons.spec.ts:396` | comment reworded to "R5-S2: each title is a link to its lesson page; only the link targets are checked here." | Comment only. |
| `pages/LessonPage.test.tsx` R9-S3 | two assertions on the tree's name | Only adds. |
| `pages/LessonPage.test.tsx` R9-S10 "focuses Hide" | a second run, lessons held | Only adds. |
| `pages/LessonPage.test.tsx:270` (`linkState`), and the hand-built states of the R9-S12 (`:905`) and R21-S10 (`:4956`) tests | gain `userId` of the test's teacher | Setup data: the tests keep testing the same user's path. |
| `pages/LessonPage.test.tsx:4656` | comment "(D30)" becomes "(D32)" | Comment only; the title at `:4629` stays. |
| `pages/LessonPageActions.test.tsx:200`, `pages/LessonPageMarker.test.tsx:273`, `pages/PartDialogs.test.tsx:203` | hand-built link state gains `userId` | Setup data, as above. |
| `pages/CoursePage.test.tsx` (every hand-built state with a title) | gains `userId` | Setup data, as above. |

The step added in `e2e/focusRing.spec.ts` repeats what the R30-S1 test at `focusRing.spec.ts:52` already checks on the home link; it is there so that the retagged test asserts its scenario.

## Risks / Trade-offs

- A writer left without `userId` → the same teacher sees the fallback until the load → R9-S42 and R5-S10 go through the real writers.
- A list request that never answers keeps "Up" and "Down" ignored → as today for the request that started the lock; a newer hung request now holds it too, which is the required behaviour.
- A two-line course title still grows the tree head by one line when it arrives → accepted; the common one-line title moves nothing.
- `1lh` needs Safari 16.4 → already used by `StatusMessage`.

## Migration Plan

None: static frontend only. History entries written before the deploy have no `userId` and fall back until the load. Rollback is a revert.

## UI design

### Screens touched

The lesson page's tree while loading (in place from 80rem, the drawer from 64rem). The course page and the lesson page's title fallbacks for a state of another user: existing looks, no new one.

### Layout (desktop and 360 px)

Unchanged. Desktop: the tree's name line keeps one line while empty, so the rows below do not move when a one-line title arrives. Below 64rem there is no tree; the parent line reads "Course" as today.

### States per screen (empty, error, loading, disabled, success)

- Loading (until course, lessons and parts have all answered), typed address, tree shown: muted "Course" label, empty name line, muted "Loading…"; the `h1` reads "Lesson".
- Loading from the course page link: the link's course title, as today.
- Course request failed, once the first load has answered: "Course" under the label, as today (R9-S5).
- Loading with a state of another user or without a user id: the typed-address look; on the course page the `h1` reads "Course".
- Empty, error, disabled and success states: unchanged.

### Copy (i18n keys and text)

No new or changed key.

### A11y (focus order, keyboard, aria-*)

No focus or tab order change. The empty name has no `aria-busy` and no announcement: the outline already says "Loading…". Back button and parent line keep the name "Course", so none becomes "Back: ". "Up" and "Down" ignored during a reload behave as today (no disabled state).

### Components and tokens (reused or new)

Reused `ui/LessonTree` (its `courseName` becomes optional). No new component or token; `min-block-size: 1lh` on the existing `.name`.

### Visual plan per screen and state

**Lesson page, loading, typed address, 80rem and wider (tree in place)**
- Hierarchy: primary the h1 "Lesson"; secondary "Loading…" in the outline; tertiary the tree: muted "Course" label, empty name line, muted "Loading…".
- Tokens: `--text-large`, `--weight-strong`, `--line-height-large` on the name line (unchanged); `min-block-size: 1lh`. No new token.
- Layout: the name line keeps one line, so the tree rows do not move when a one-line title arrives. A two-line title still grows the block by one line.
- Density: unchanged.

**Lesson page, loading, 64rem to 80rem (drawer)**
- The same tree content inside the drawer; the muted course line above the h1 still reads "Course".

**Lesson page, loading from the course page link; course request failed**
- Unchanged: the link's course title; "Course" under the "Course" label after a failure (R9-S5).

**Lesson page below 64rem** and **course page deep link / foreign state**
- Unchanged look: parent line "Course"; h1 "Course" or "Lesson" fallback until the load answers.

### Live-check items

- `/teacher/courses/{c}/lessons/{l}`, teacher, `ru`, 1024 px: open the drawer while the request is slow; empty name line and "Курс" label. Not a shot: drawer width and locale.
- Same route, teacher, `en`, 360 px, slow network: parent line "Course", back button named "Back: Course". Phone is not shot.
- `/teacher/courses/{c}/lessons/{l}`, teacher, 1280 px: delete two parts quickly on a slow network, then "Up": ignored until the list settles, then works. Timing, not visible in a shot.
- `/teacher/courses/{c}` and a lesson of it: teacher A logs out, teacher B logs in in the same tab, presses Back: h1 shows "Course"/"Lesson", then not-found; never A's title. Needs two accounts.
- Same routes, teacher A: reload keeps the title at once. Behaviour, not a look.
- Unreachable states: none new.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- `design-code.md#States`: "Page loading is the text "Loading…" in the page body, with the layout space kept: no spinner or skeleton until lists are real."
- `design-code.md#Components/Tree (lesson tree)`: "Top: a "Course" label (muted, `--text-small`) above the course name (`--text-large` 600)".
- `design-code.md#Components/Builder`: "The tree is never disabled as a whole and nothing in it is greyed out while a request runs."
- `design-code.md#Components/Builder`: between 64rem and 79.999rem "the course appears as a small muted line above the lesson title."
- `design-code.md#Components/Rail and phone tab bar`: "Courses on `/teacher` exactly and on `/teacher/courses/*`, Students on `/teacher/students` and below".
- `design-code.md#Accessibility`: "When the pressed control disappears, focus moves to a named target, never to `<body>`".
- `project-rules.md#Resolved conflicts` C3: "Tokens only. Reuse an existing token first".
- `project-rules.md#Base rules`: "CSS has no raw colours and no raw px or rem lengths"; "UI copy goes through i18n".
- `refactoring-ui.md#2. Spacing and sizing`: "Spacing between groups must exceed spacing within groups".
- `visual-criteria.md#6. Density`: "Do empty, loading and error states keep the layout steady, with no jumps?"

### Shot list

Desktop 1280x800. Fewer than 3 full screens: only one state of one screen changes its look.

1. `lesson-loading.png` (full screen): lesson page by typed address, teacher, `en`, requests held. Reason: the only visible change.
2. `before/lesson-loading-tree.png` (crop of the tree head, from main): "Course" over "Course".
3. `lesson-loading-tree.png` (crop, after): label over the empty name line, for comparison with 2.
