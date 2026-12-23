# Design

## Context

See proposal.md. `pages/StudentsPage.tsx` has one quiet row action ("Password reset link"); `busyRef`/`busyId` disable every row action while a link request runs; a link box whose student is not in the list renders above the table; `load()` keeps the last list on failure and only the newest load may change state (`loadSeq`). `DELETE /api/teacher/students/{id}` answers 204, 404 `NOT_FOUND` (already removed, another teacher's, unknown), 401 or 403; it needs no list, count or body change.

## Goals / Non-Goals

**Goals:** web-teacher-students R5 with the existing components, tokens and patterns.

**Non-Goals:** see proposal.md "Out of scope"; no change to `ui/`, to shared CSS or to `useSubmit`.

## Decisions

1. **A new `pages/RemoveStudentDialog.tsx`, modelled on `UnassignStudentDialog.tsx`**: `useSubmit`, `useRefocusAfterError` on the confirm button, `initialFocus` on the safe button, `returnFocusTo` the row's "Remove", `fallbackFocus` "Add student" (a reload may drop the row while the dialog is open), `onCancel` ignored while in flight, 404 calls `onGone`. Alternative, one generic confirm component for both: more change for no behaviour.
2. **`removeStudent(id)` in `api/teacherStudents.ts`**, a `DELETE` through `apiRequest`. 401 goes to the session-ended flow (web-teacher-students R1-S9, web-auth R6) and 403 `FORBIDDEN` to the role check inside `apiRequest`; the dialog adds nothing for them.
3. **On 204 or 404 the page** filters the student out of its list, clears `shownLink` and `pinnedId` when they are the removed id, sets the message, closes the dialog and calls `load()` (which outdates any load already running). Alternative, reload only: see proposal.md decision 18.
4. **Focus** follows `CoursePage.tsx` `onUnassigned`: the next row's "Remove", else the previous row's, else "Add student". "Next" and "previous" are rows as displayed (`shown`, where a just-added student is first), not indexes of the `students` state array, which `CoursePage` can use because it does not reorder. Focus moves through `usePendingFocus`, because the opener is removed. Cancel uses the dialog's `returnFocusTo`.
5. **The message** is one page state (removed with a name, or already gone), shown in `PageContent` beside `actionError`: a success `StatusMessage`, or a danger one for 404. Opening the dialog, pressing a link action and a successful add clear it and `actionError`.
6. **#864.** It merged first (2026-12-22, `d1933db2`), so the success message uses a status region already on the page (web-client R31, the `ui-live-regions` pattern); the danger message for 404 stays an alert. The tests find the message by its text (`findByText`), not by `findByRole('status')`.
7. **One-letter Russian words** in the new strings are followed by U+00A0 (#863 asks for it; valid in both merge orders).
8. No new dependency and no Flyway migration.

## Tests

Each scenario R5-S1 to R5-S12 has a Vitest test in `StudentsPage.test.tsx`; R5-S13 is a Playwright test in `e2e/students.spec.ts`, which also proves focus (R5-S3, R5-S4, R5-S5) and the second Escape (R5-S10) in a real browser.

Two existing tests change, both in `frontend/e2e/students.spec.ts`: `[web-teacher-students/R2-S1]` and `[web-teacher-students/R3-S2]`. Each gets one step, Tab to the row's "Remove", between "Password reset link" and the link box's field, and keeps every other assertion. In the code phase a fresh `reviewer` checks the diff of these two tests against the scenarios. One more changes in `StudentsJoinLink.test.tsx`: `[web-teacher-students/R4-S9]` asserts `statusTexts()` instead of `findByRole('status')`, because the page now holds a second, empty region (proposal.md decision 21); the same reviewer checks it.

## Risks / Trade-offs

- [A removal by mistake of a student who has not signed up voids the sent link] → the teacher adds the student again and gets a new link; the dialog does not say so (proposal.md decision 10).
- [A removed student rejoins through the active join link] → not said in the dialog; the teacher can turn the link off.
- [A student with a password, removed by mistake, can come back only through the join link: "Add student" answers 409 `STUDENT_EXISTS`] → accepted; the dialog does not say it (proposal.md decision 6).
- [The answer to a successful `DELETE` is lost and the teacher presses "Keep student"] → the row stays until a reload; a retry ends in the 404 path.
- [The dialog, like #121's, does not name homework] → revisit when homework gets teacher screens.
- [Merge conflicts with #863 in `StudentsPage.tsx`, `en.json`, `ru.json`, `StudentsPage.test.tsx`] → resolve by merging `main`.

## UI design

### Screens touched

`/teacher/students` (the list) and a new remove-student dialog on it.

### Layout (desktop and 360 px)

The actions cell is a `ButtonRow flush` with "Password reset link" then "Remove". Wide `en`: beside the name. `ru` with the main container at 72rem or less: on their own line under the name (web-client R40). Below 64rem: on their own line, wrapping at 360. The dialog is `--dialog-width` with a right-aligned footer, stacked below 64rem, and scrolls inside when taller than the viewport.

### States per screen

- Empty: after the last removal, count 0, `students.empty` under the message, no table.
- Loading: the existing list loading is unchanged; the reload after a removal shows nothing extra.
- Error: in the dialog for network, 5xx and `CSRF_INVALID`; a page alert for 404; the existing load alert if the reload fails.
- Disabled: both row actions while a link request runs; "Keep student", "Close" and the busy confirm while removing.
- Success: a success message under the header; row and link box gone, count one less.

### Copy (i18n keys and text)

A draft the engineer has not read. In `ru.json` a U+00A0 follows every one-letter word (it is in the text below). Errors reuse `errors.*`; no existing key changes.

| key `students.remove.*` | en | ru |
|---|---|---|
| `action` | Remove | Удалить из списка |
| `actionFor` | Remove: {{name}} | Удалить из списка: {{name}} |
| `title` | Remove {{name}}? | Удалить из списка: {{name}}? |
| `body` | The student is removed from your list. Their course assignments, lesson access and answers, with their answer files, are deleted. If the student joins you again, none of the deleted data comes back. The student's account is not deleted. | Ученик будет удалён из вашего списка. Его прикрепления к курсам, доступ к урокам и ответы вместе с файлами ответов будут удалены. Если ученик снова присоединится к вам, ничего из удалённого не вернётся. Учётная запись ученика не удаляется. |
| `keep` | Keep student | Оставить ученика |
| `confirm` | Remove student | Удалить из списка |
| `confirming` | Removing… | Удаление… |
| `done` | {{name}} is removed from your students. | Ученик удалён из списка: {{name}}. |
| `alreadyRemoved` | This student is no longer in your list. The list has been updated. | Этого ученика больше нет в списке. Список обновлён. |

### A11y (focus order, keyboard, aria-*)

- The row button's name "Remove: {{name}}" starts with the visible word; the icon is decorative.
- Row order: name, "Password reset link", "Remove"; with a link box shown, Tab goes from the row's link action to its "Remove", then to the box's field and Copy (R2-S1, R3-S2).
- The dialog is a native `<dialog>` named by its heading; Tab order Close, "Keep student", "Remove student"; first focus on "Keep student".
- Cancel, Escape and Close return focus to the row's "Remove"; success and 404 move it as in decision 4; a failure moves it back to "Remove student". Escape is ignored while busy.
- No `aria-describedby` and no alert role on the warning.

### Components and tokens (reused or new)

Reused: `Button` (quiet `rowAction`, secondary, danger), `ButtonRow`, `Dialog`, `DialogActions`, `StatusMessage`, `Text`, `DataTable`, the `trash` icon, `useSubmit`, `useRefocusAfterError`, `usePendingFocus`. Tokens: existing only (`--space-button-gap`, `--row-action-size`, `--control-height`, `--text-small`, `--color-text`, `--color-text-muted`, `--dialog-width`, `--space-block`). New components: none; one new page file. New tokens: none.

### Visual plan per screen and state

- **List, idle.** Hierarchy: primary "Add student", secondary the names, tertiary the row actions (quiet, `--text-small`, muted icon). "Remove" weighs the same as the link action and is never red. One row per student as today; no new column, header or divider. While a link request runs both actions are disabled and only the pressed link button shows its busy label.
- **Dialog, idle.** Title primary; one muted body paragraph; footer "Keep student" (secondary, focused) and "Remove student" (danger); "Close" tertiary. About 5 lines of body on desktop, 8-9 at 360 (estimate).
- **Dialog, busy.** "Removing…", width kept, "Keep student" and "Close" disabled.
- **Dialog, error.** A danger `StatusMessage` between body and footer.
- **After removal.** A success `StatusMessage` in `PageContent` under the header; it stays until the next action.
- **Already removed (404).** The same place, danger tone.
- **Last student removed.** Count 0, the empty text under the message, no table.
- **Reload failed after removal.** The success message plus the existing load alert with secondary "Try again".

### Live-check items

1. `/teacher/students`, teacher, `ru`, 360x800: rows with both actions wrap, no horizontal scroll.
2. Same, `ru`: at 1280x800 the actions are beside the name (the main container is 75rem, above the 72rem of web-client R40); at 1152 wide they are on their own line under the name.
3. Same, `en`, 1024x768: two actions beside the name without squeezing it.
4. Remove dialog, `en` and `ru`, 360x800 and 640x360, a name of 100+ characters and one long unbroken word: wraps, scrolls inside, buttons reachable.
5. Same page, `en`, VoiceOver: after confirm, the message or at least the next "Remove: …" is read.
6. Same page, keyboard: Escape and "Keep student" return to the row's "Remove"; a second Escape in Chrome during the request keeps the dialog.
7. Same page, removing the student whose link box is open: the box closes.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- `design-code.md#Components/Dialog`: "foot: buttons right-aligned, `--space-button-gap` apart, stacked in a column when narrow. The safe choice comes first ... First focus skips the head close button and goes to the first field, or to the safe choice when there are no fields. Padding is `--space-block`."
- `design-code.md#Buttons, icons and tooltips/Button roles`: "Quiet: transparent, text colour, hover fill. Danger: `--color-danger-action` fill and on-accent text, only for the destructive confirmation inside a dialog. Danger text: `--color-danger-text`, only for admin account actions such as Deactivate."
- `design-code.md#Buttons, icons and tooltips/Button roles`: "Both always open a confirmation dialog ..., and the danger button appears only for the destructive confirmation inside that dialog."
- `design-code.md#Buttons, icons and tooltips/Icons`: "Decorative icons carry `aria-hidden="true"` and `focusable="false"`." and "Meanings are fixed: ... `user-off`, `user-check`, `link` are admin row actions" (`trash` has no fixed meaning there; this change uses it, proposal.md decision 7)
- `design-code.md#Buttons, icons and tooltips`: "Form buttons, primary buttons, dialog footer buttons ... keep their text."
- `design-code.md#Components/Data table`: rows: "name with the email under it, native language, time zone, row actions"; narrow: "the actions below"
- `design-code.md#Space and shape`: "Buttons never touch fields, cards or each other (`--space-button-gap` between buttons ...)."
- `design-code.md#States`: "Loading (a request in flight): the button is disabled, its label becomes the progressive form ..., `aria-busy="true"`, and its minimum width is kept" and "Empty: text that says what is missing"
- `design-code.md#Components/Banner`: "Error banners are `role="alert"`; success and neutral banners are `role="status"`."
- `design-code.md#Accessibility`: "Escape closes an idle dialog and returns focus to its opener. A pending request keeps the dialog open."
- `design-code.md#Accessibility`: "A dialog that closes returns focus to the element that opened it, unless the confirmed action removed that element; then the delete rule applies." "When the pressed control disappears, focus moves to a named target, never to `<body>`"
- `design-code.md#Layout and screens`: "At 360 every page fits without horizontal scroll" and "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping"
- `design-code.md#Copy and languages`: "UI copy is neutral, sentence case, second person, no apologies." "A busy label on a button is a noun" "A name stays in the base case through a colon form" "Always write ё"
- `project-rules.md` base rules: "pages in `frontend/src/pages/` import no CSS and set no `className`" and C3 "Reuse an existing token first"
- `project-rules.md#Resolved conflicts` C7: "Native elements first ... Never add key handlers to a `<button>`"
- `refactoring-ui.md#1. Visual hierarchy`: "a muted secondary button often beats loud red for routine destructive actions"; "don't use hierarchy tricks to hide important information such as terms, deletions or cancellation options." (met as in #121: the warning is the dialog's only body text)
- `refactoring-ui-patterns.md#Dialogs`: "Put the safe choice first"
- `critique-rubric.md#4. Consistency and standards`: "the same words for the same things throughout"; `#5. Error prevention`: "confirmation or undo before destructive actions"
- `checklist.md#Navigation & State`: "Destructive actions need a confirmation in a native `<dialog>` ... never immediate"
- `frontend-design-copy.md#Writing in the interface`: "An action keeps the same name through the whole flow"
- `accessibility.md#Target size (2.5.8), new in 2.2`: "at least 24 × 24 CSS pixels"
- `index.md#Visual sources`: "only desktop is shot (1280x800 and state crops)."

### Shot list

Desktop 1280x800, `en`, in `frontend/screenshots/ui-remove-student/`.

1. Full: the list with both row actions, with a before shot from `main` (the rows change).
2. Full: the remove dialog, idle (the new dialog).
3. Full: the list after a removal, success message and the focused next "Remove".
4. Crop: the dialog busy ("Removing…").
5. Crop: the dialog with the error alert.
6. Crop: the empty list after the last removal.
7. Crop: a row with both actions disabled while a link request runs (a new state of the changed row, R5-S11).
8. Crop: the page alert after a 404 (a new state, in the danger tone, R5-S8).
9. Crop: the success message with the load alert and "Try again" after a failed reload after a removal (two stacked banners, R5-S6).
