# Design

## Context

See proposal.md "Why". `toTeacherStudent` (`frontend/src/api/adminTeachers.ts`) casts with `String(item.x)`; its only caller chain ends on `AdminTeacherPage.tsx`, where any non-404 error is already the load-error state. Open PRs #864 and #851 edit some of the same test files.

No new dependency and no Flyway migration.

## Goals / Non-Goals

**Goals:** a malformed student is never shown as data; each listed test fails when its behaviour breaks.

**Non-Goals:** see proposal.md "Out of scope".

## Decisions

1. **Guard like `toTeacher`:** `toTeacherStudent` throws `Error('Response is not a teacher student')` unless `toId(item?.id)` is usable and `name`, `email`, `timeZone` are strings. `active` and `nativeLanguage` are read as today. One bad item fails the answer, so the page needs no change. Dropping the item is rejected: the count would silently lie.
2. **`expectInert(button)` in `e2e/layout.ts`,** for a button behind an open modal dialog: `focus()` from a script does not move focus to it, and `document.elementFromPoint` at its centre is not null, is not the button and is inside the dialog. Each use first shows that the button takes focus while no dialog is open. jsdom has no inertness, so this is Playwright.
3. **English check (R2-S1):** in each dialog state, and in `main` with the loaded table, after each status, and in the empty and load-error states, the visible text and every `aria-label` hold no Latin letter. R2-S1 alone overrides the mocks with Cyrillic names and Russian course and lesson titles; the shared defaults and the other tests stay. Latin text that is fixture data (a level code in a title) is stripped before the check. The two existing `not.toContain` assertions stay.
4. **R2-S2 walk:** Tab until focus leaves the list after having entered it, at most 40 presses. The expected list stays exact: "Greetings", "Colours", each once. Today's 4 entries are these two twice, only because 14 presses go round the page again; no closed row is still proven over the whole list.
5. **Placement:** `ProfilePage.test.tsx` between R5-S8 and R6-S1; `CourseStudents.test.tsx` after the second R1-S4 test; in `CoursePage.test.tsx` only the three named tests, leaving the delete run's `queryByRole('status')` to #864.

## Test table

Paths are under `frontend/`. "New" is a new test; "extend" changes an existing one. All items but the first are expected to pass on today's code. Titles with a tag start with `[<capability>/R<n>-S<m>]`.

| Item | State on main (evidence) | File | Test | Fails if |
|---|---|---|---|---|
| Student guard, api | open (`toTeacherStudent` casts) | `src/api/adminTeachers.test.ts` | extend file: a null item, no id, `id: ''`, `name: 5`, no email, no time zone reject; a numeric id without `active` and `nativeLanguage` is accepted | a check is missing or too strict |
| Student guard, page | open | `src/pages/AdminTeacherPage.test.tsx` | new `[web-admin-teachers/R7-S4] A list with a malformed item is a load error` (second student without `email`) | a row, count or empty text is shown |
| Course students, api | open (no test file) | `src/api/courseStudents.test.ts` (new) | a non-list and malformed items reject; a numeric id is a string; `assignedAt: 'soon'` passes | the parser accepts bad data |
| Course students, page | open (R1-S4 fails only with a 500) | `src/pages/CourseStudents.test.tsx` | new `[web-course-students/R1-S4] A response with %s is the load error` (a non-list, a malformed item) | read as empty or shown with a missing value |
| Unreadable date | open (R1-S1 has valid dates only) | same | new `[web-course-students/R1-S1] A student with an unreadable date is shown without the date line` | the page throws or shows a date line |
| Profile focus | open (hook unit test only) | `src/pages/ProfilePage.test.tsx` | new `[web-profile/R5-S8] A field error leaves focus in the password field the person moved to` | the time zone field takes focus |
| Cancel while busy | open (Cancel not asserted) | `src/pages/CoursePage.test.tsx` | extend `[web-content-structure/R6-S12]`: Cancel is disabled | Cancel stays enabled |
| Rows replaced on retry | open (retry returns the same rows) | same | extend `[web-content-structure/R7-S11]`: the third answer differs, the row titles follow it | old rows stay |
| Link-state run | open (link state in run 2 only) | same | extend `[web-content-structure/R5-S5]`: a fourth run, lesson request fails, link state in `initialEntries` | no load error or retry with link state |
| Preview props | open (only an enabled input) | `src/items/gapFill/View.test.tsx` | extend `[web-content-items/R11-S1]`: spy on `gapFillEntry.View`; called, and each first argument's keys are exactly `content`, `lang` | the preview passes an answer prop |
| Hook: field removed while waiting | open | `src/ui/useFieldErrors.test.tsx` | new `a pending focus on a disabled field that is removed is dropped` | focus is applied later |
| Hook: clear of another field | open | same | new `clear of another field keeps the pending focus` | the focus is lost |
| Assign dialog inert | open (`actionLock` only) | `e2e/courseAssign.spec.ts`, `e2e/layout.ts`, `e2e/hold.ts` (reused) | new `[web-course-students/R1-S18] The page behind the busy assign dialog is inert`, held re-GET, "Assign student", "Unassign" and a lesson button | the dialog is not modal or closes early |
| Lesson dialogs inert | open (Tab only) | `e2e/lessons.spec.ts` | extend `[web-content-structure/R8-S3]`: `expectInert` on a row button in each dialog | a dialog is not modal |
| No English (R2-S1) | open (checks only the last state) | `e2e/courseStudentsFit.spec.ts` | extend `[web-course-students/R2-S1]` (decision 3) | an English string shows in a dialog state or in `main` |
| CSRF helper | open (token fetched by hand) | `e2e/auth.spec.ts` | extend `[web-auth/R1-S1]`: `csrfHeaders` from `accounts.ts` | refactoring; the 200 assertion stays |
| R2-S2 walk | open (fixed 14 presses) | `e2e/studentCourses.spec.ts` | extend `[web-student-content/R2-S2]` (decision 4) | a closed row is a stop, or order changes |
| "No form-level message" scoped (R17-S6, S7) | closed (`e2e/fieldErrors.spec.ts` lines 51, 82, 110 use `form.getByRole`) | none | no edit | |
| R17-S7 header | closed (line 113, `expectUserName`) | none | no edit | |
| R17-S2 split | closed (six one-case tests in `App`, `SetPasswordPage`, `ProfilePage` tests) | none | no edit | |

Existing tests that change are the "extend" rows with a tag; none loses an assertion, except the repeated entries of decision 4.

## Risks / Trade-offs

- [`vi.spyOn(gapFillEntry, 'View')` may not type-check, `View` being a `ComponentType`] → narrow the object to a function-component type.
- [A third R7-S11 answer equal to the first proves nothing] → it has another order, and the new order is asserted.
- [A stricter guard breaks a mock with a partial student] → the full runs show it.

## UI design

UI design: none, no rendered UI change except that a malformed student list on the teacher page now shows the existing load-error state.
