# Design

## Context

See proposal.md. `CoursesPage` holds the list and one status and guards list reads with `loadSeq`; `retrying` marks a pending "Try again". The lesson, part and item delete dialogs share `DeleteDialog` (`pages/LessonDialogs.tsx`), `useDeleteImpact` and `DeleteImpactLine`; nothing in them is specific to lessons or parts. `api/courses.ts` has no delete and `api/deleteImpact.ts` no course reader.

## Goals / Non-Goals

**Goals:** R22-R25 with the shared parts unchanged. **Non-Goals:** see proposal.md, Out of scope.

## Decisions

1. **API.** `deleteCourse(id)` in `api/courses.ts`; `courseDeleteImpact(courseId, signal)` in `api/deleteImpact.ts` through the existing `readCount`.
2. **Dialog.** `DeleteCourseDialog` in `pages/CourseDialogs.tsx` renders `DeleteDialog` with `impact={{ read, pluralKey: 'courses.delete.impact' }}`. Busy state, double press, focus on "Keep course", return focus, the held count and both 404 paths come with it. `useDeleteImpact`, `DeleteImpactLine` and `DeleteDialog` do not change. A dialog of its own was rejected: it would copy the timing rules.
3. **One `supersedeLoad` helper** in `CoursesPage` (`loadSeq` bumped, `retrying` cleared), used by create (when a list is shown), rename, delete and gone, as `CoursePage` does. Today create and rename can leave "Try again" busy when they overtake a retry; the helper fixes that too (R24-S6).
4. **Local removal, no re-read.** Courses have no positions, and students remove and unassign work this way. A re-read was rejected: it adds a failed-reload state.
5. **Focus.** Success and gone set a pending target before the dialog unmounts, applied by an effect after the close (as `CoursePage`), since the opener is gone: next row's "Rename", else previous, else "Add course".
6. **Status.** The status gains `deleted` and `gone`; `gone` renders with the danger tone (alert). Every Add, Rename and Delete press already or newly clears it, so a later success is announced.

## Test plan

- Vitest, `pages/CoursesPage.test.tsx`: R22-S1 to S4, R23-S1 to S8, R24-S1 to S7, R25-S7.
- Vitest, `ruPages.test.tsx`: R25-S1 and R25-S2.
- Vitest, `api/courses.test.ts` and `api/deleteImpact.test.ts`: path, method, signal, malformed count of the two new functions.
- Playwright, `e2e/deleteDialogs.spec.ts`: R23-S9. `e2e/courses.spec.ts`: R24-S8, R25-S3, S4, S6. `e2e/russianFit.spec.ts`: R25-S5 and the Russian dialog fit.

Existing test files that change, each by adding only:

- `pages/CoursesPage.test.tsx`: its `backend()` has no `DELETE` and no `delete-impact` route; new tests pass their routes.
- `ruPages.test.tsx`: new Russian delete tests in the Courses part.
- `api/courses.test.ts`, `api/deleteImpact.test.ts`: tests of the new functions.
- `e2e/courses.spec.ts`: new tests; R1-S6, R1-S7 and R4-S3 pass unchanged.
- `e2e/russianFit.spec.ts`: the courses block gains the delete dialog, with a `delete-impact` mock: its ids are fake, and an unmocked read would reach the real backend, whose 404 closes the dialog.
- `e2e/deleteDialogs.spec.ts`: a `course` dialog kind on `/teacher` with a course list mock, run by a new R23-S9 test; the R13 tests keep their three kinds.

No existing assertion changes. `e2e/fixtures/dataTable.tsx` renders only "Rename" and stays.

## Risks / Trade-offs

- [A late list answer brings the deleted row back] -> decision 3, R24-S6.
- [The count does not include assigned students with every lesson closed] -> the body says they lose access; the sentence names whom it counts.
- [Open PR #902 also edits `en.json`, `ru.json`, `ruPages.test.tsx` and `e2e/russianFit.spec.ts`] -> the i18n edit is one contiguous addition under `courses`, the tests are new blocks; whoever merges second resolves the conflict.

## Migration Plan

None: no Flyway migration, no new dependency. Rollback is reverting the PR.

## UI design

### Screens touched

`/teacher` (Courses): the row actions, a new delete dialog, the status above the table. Nothing else.

### Layout (desktop and 360 px)

- 64rem and wider: "Rename" and "Delete" in one `ButtonRow` in the actions cell. English: beside the title; Russian: under the title when the main container is 72rem or less.
- Below 64rem, 360 px and 200% zoom: title, language and target line, then both actions on their own line, wrapping if needed. No label is shortened.
- Dialog: `--dialog-width`; title wraps; buttons stacked below 64rem with "Keep course" first; scrolls inside itself.

### States per screen

- List: loading, empty and load-failed states unchanged. After deleting the only course: the success banner and the empty text, no table.
- Dialog: counting (line "Counting students…", "Delete course" enabled); n >= 1 (sentence); n = 0 (blank reserved line); count failed (failure line); busy ("Deleting…", others disabled); failed delete (danger banner).
- Success: success banner with check icon. Already gone: danger alert. Disabled: only the dialog's controls while busy.

### Copy

All under `courses`, added as one contiguous block at its end (`errors.gone` last in `errors`, then `delete` and `deleted`).

| Key | en | ru |
| --- | --- | --- |
| `delete.action` | Delete | Удалить |
| `delete.actionFor` | Delete: {{title}} | Удалить: {{title}} |
| `delete.title` | Delete “{{title}}”? | Удалить «{{title}}»? |
| `delete.body` | The course and everything in it are deleted, including students’ answers. Every student assigned to it loses access. This cannot be undone. | Курс и всё его содержимое будут удалены, в том числе ответы учеников. Все ученики, которым он назначен, потеряют к нему доступ. Это действие нельзя отменить. |
| `delete.cancel` | Keep course | Оставить курс |
| `delete.confirm` | Delete course | Удалить курс |
| `delete.confirming` | Deleting… | Удаление… |
| `delete.impact_one` | {{count, number}} student with an open lesson loses access to this course. | {{count, number}} ученик с открытым уроком потеряет доступ к курсу. |
| `delete.impact_few` | (none) | {{count, number}} ученика с открытым уроком потеряют доступ к курсу. |
| `delete.impact_many` | (none) | {{count, number}} учеников с открытым уроком потеряют доступ к курсу. |
| `delete.impact_other` | {{count, number}} students with an open lesson lose access to this course. | {{count, number}} ученика с открытым уроком потеряют доступ к курсу. |
| `deleted` | Course “{{title}}” deleted. | Курс «{{title}}» удалён. |
| `errors.gone` | This course no longer exists. The list has been updated. | Этого курса больше нет. Список обновлён. |

U+00A0 after `{{count, number}}` and after every one-letter word in `ru` («и», «к», «с», «в», «а»). `deleteImpact.loading` and `deleteImpact.failed` are reused.

### A11y

- Tab order per row: title link, "Rename", "Delete".
- The row button's accessible name is "Delete: {title}"; its icon is `aria-hidden`.
- Dialog: native `<dialog>` named by its title; focus on "Keep course"; Escape and close stopped while busy; cancel returns focus to the row's "Delete".
- After success or gone: next row's "Rename", else previous, else "Add course"; never `<body>`.
- Success `role="status"`, gone `role="alert"`, failed delete banner `role="alert"`, count line a polite status region.

### Components and tokens

Reused: `Button variant="quiet" icon="trash" rowAction`, `ButtonRow flush`, `DeleteDialog`, `DeleteImpactLine`, `StatusMessage`, `DataTable`. No new token, component or icon; `--space-button-gap` and the existing dialog tokens only.

### Visual plan

`/teacher`, rows (64rem and wider)

- Primary: "Add course" (page header). Secondary: course title link. Tertiary: language, then row actions Rename, Delete (quiet, equal weight, muted icons; no red).
- Reuse `Button variant="quiet" icon="trash" rowAction` in `ButtonRow flush`; `--space-button-gap`; no new token or component. English: actions beside the title; Russian: under the title at main <= 72rem.

`/teacher`, rows (below 64rem, 360, 200% zoom)

- Title, language + target line, then Rename and Delete on one line, wrapping if needed; title bar and "Add course" unchanged.

Delete dialog (native `Dialog`, `--dialog-width`)

- Title `Delete “…”?` (wraps, never truncated) / body / muted count line with reserved height / error banner / "Keep course" (secondary), "Delete course" (danger). The danger button is the only danger-coloured element.
- States: counting (line "Counting students…", Delete enabled); n >= 1 (sentence); n = 0 (blank reserved line); count failed (failure line); busy ("Deleting…", others disabled); failed delete (danger banner); buttons never move on count states.
- Below 64rem: buttons stacked, "Keep course" first.

After delete

- Success banner (check icon) above the table; row gone; focus ring on the next row's "Rename".
- Last course: banner, then "No courses yet. …" text, no table, focus on "Add course".
- Already gone: danger alert above the table, row gone, same focus rule.

Density: unchanged from the current table and sister dialogs. No new tokens.

### Live-check items

All as a teacher on `/teacher`.

- 360 px, `ru` and `en`, list with a 200-letter Cyrillic title: both buttons visible, no horizontal scroll, last row above the tab bar. Not a shot: phone width is covered by Playwright.
- 360 px, `ru`: delete dialog with the long title and count 5: scrolls inside itself, buttons stacked. Not a shot: same reason.
- 1024 px, `ru`: both actions on one line under the title. Not a shot: not 1280x800.
- 1024 px `en`, 1280 px `ru`, 1920 px: actions beside the title. Not a shot: other widths/locale.
- 200% zoom at 1280x800: narrow layout, dialog fits, focus visible. Not a shot: zoom.
- Keyboard: Tab title, Rename, Delete; Enter opens; Escape returns to Delete; after delete focus on the next Rename. Not a shot: behaviour.
- Second tab deletes the course first: danger alert and row removed. Not a shot beyond the crop below.
- Real backend: a course assigned to a student with an open lesson shows the count; the student's list no longer holds it. Not a shot: needs two accounts.
- 1280 px, `ru`, teacher, `/teacher`: delete dialog with count 5 and with a failed count. Not a shot: other locale.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- "Primary ... one primary per group. ... Danger: `--color-danger-action` fill and on-accent text, only for the destructive confirmation inside a dialog." (`design-code.md#Buttons, icons and tooltips/Button roles`)
- "Admin row actions are icon + word at every width, in `--text-small`, icon muted, hover on `--color-surface-sunken`" (`design-code.md#Buttons, icons and tooltips/Button roles`)
- "Danger and Delete: danger (red) text is only for admin account actions ... the builder's Delete is a muted, non-red word button. Both always open a confirmation dialog" (`design-code.md#Buttons, icons and tooltips/Button roles`)
- "trash | `M4 6h12M8 6V4h4v2...`" and "Decorative icons carry `aria-hidden`" (`design-code.md#Buttons, icons and tooltips/Icons`)
- "The safe choice comes first ... First focus skips the head close button and goes to ... the safe choice when there are no fields. ... A delete dialog keeps the count line's height in every state, so its buttons never move." (`design-code.md#Components/Dialog`)
- "Loading (a request in flight): the button is disabled, its label becomes the progressive form ... `aria-busy=\"true\"`, and its width does not change" (`design-code.md#States`)
- "Empty: text that says what is missing and, where there is one, a `src/ui/` action; no image assets" (`design-code.md#States`)
- "Focus: `:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring` at `--focus-offset`" (`design-code.md#States`)
- "A dialog that closes returns focus to the element that opened it, unless the confirmed action removed that element; then the delete rule applies." and "When the pressed control disappears, focus moves to a named target, never to `<body>`" (`design-code.md#Accessibility`)
- "Error banners `role=\"alert\"`, success and neutral `role=\"status\"`." (`design-code.md#Accessibility`)
- "A pending request keeps the dialog open." (`design-code.md#Accessibility`)
- "Status is never colour alone: success, neutral and danger always carry an icon and a word." (`design-code.md#Direction`)
- "In Russian, when the main container is `72rem` or less, the actions take their own line under the name" (`design-code.md#Buttons, icons and tooltips/Button roles`); "below `64rem` ... Courses: the title, the language with its target line, then the actions, each on its own line" (`design-code.md#Components/Data table`)
- "UI copy is neutral, sentence case, second person, no apologies" (`design-code.md#Copy and languages`)
- "Verb forms: action buttons are verbs in the infinitive"; "A busy label on a button is a noun too"; "In Russian copy a one-letter word is followed by a non-breaking space (U+00A0)."; "Always write ё"; "Labels are not shortened to fit" (`design-code.md#Copy and languages`)
- "Destructive actions need a confirmation in a native `<dialog>` (`src/ui/Dialog`) or an undo window—never immediate" (`checklist.md#Navigation & State`)
- "An action keeps the same name through the whole flow" (`frontend-design-copy.md#Writing in the interface`)
- "A message says what happened and how to fix it." (`project-rules.md#Resolved conflicts`, C10)

### Shot list

Desktop 1280x800, `en`, teacher.

1. Before: full `/teacher` with two courses (the rows' look changes).
2. After: the same screen with Rename and Delete per row.
3. Full: delete dialog with count 3 (the new dialog).
4. Full: empty list after deleting the only course, with the success banner.
5. Crop: dialog with count 0 (the honest body without a line).
6. Crop: dialog with a failed delete (banner, buttons).
7. Crop: status area "This course no longer exists. …" alert above the table.
8. Crop: dialog while counting ("Counting students…").
9. Crop: dialog with a failed count (failure line).
10. Crop: busy dialog ("Deleting…", others disabled).
