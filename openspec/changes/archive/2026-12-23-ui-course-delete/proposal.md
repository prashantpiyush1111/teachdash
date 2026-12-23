# Proposal

## Clarifications

Unattended run: no question was put to the engineer. Direction from the main agent: a Delete control on the course list row in the existing row-action pattern, a confirmation built on the shared delete-dialog parts, text that is honest about the cascade; no new pattern, token or dependency.

1. Row control: a quiet button with the `trash` icon and the word "Delete" after "Rename" in the same row, not red, accessible name "Delete: {title}". Reason: the same look as "Rename" beside it and "Remove" on the students rows; the lessons' muted word would make the pair unlike. (Decided by the main agent on the engineer's delegation.)
2. The count sentence of a course says whom it counts: "N students with an open lesson lose access to this course." It differs from the sister sentences, which also say the answers are deleted. Reason: the backend counts only students with an open lesson (courses R7), while every assigned student loses the course. This is a deviation from the other dialogs in wording only; undo is an i18n edit. (Decided by the main agent on the engineer's delegation.)
3. The dialog body states the full loss: the content, the students' answers and the access of every assigned student. Reason: the count line alone under-states it, and at 0 there is no line. (Decided by the main agent on the engineer's delegation.)
4. After success or 404 the row is removed locally, with no new list read, as students remove and unassign do (courses have no positions). A list read in flight is superseded and a pending "Try again" is cleared; one helper is used by create, rename and delete. (Decided by the main agent on the engineer's delegation.)
5. A 404 of the count read runs the same "already gone" flow as a 404 of the delete. A failed delete keeps the dialog, shows the banner and puts focus on "Keep course". Reason: the behaviour of the shared delete dialog. (Decided by the main agent on the engineer's delegation.)
6. Focus after a success and after "gone": the next row's "Rename", else the previous row's "Rename", else "Add course". Reason: the focus rule of the existing delete flows, and focus never lands on a destructive control. (Decided by the main agent on the engineer's delegation.)
7. A success is a status region, "gone" is a danger alert; both are cleared on the next Add, Rename or Delete press. Reason: the accessibility rule of the design code and the existing status behaviour. (Decided by the main agent on the engineer's delegation.)
8. Only ADDED requirements (R22-R25), no MODIFIED R1: its scenarios stay true with "Rename" first. (Decided by the main agent on the engineer's delegation.)
9. No edit of `.agents/design/`: no design rule changes. (Decided by the main agent on the engineer's delegation.)
10. Link state, the rail and the back links need no change: nothing remembers a deleted course beyond router link state, and the course page already answers with its not-found state. (Decided by the main agent on the engineer's delegation.)
11. After critique round 1: the shot list gains the counting, failed-count and busy crops; R24-S6 gains the run where the held list read answers during the delete and the ignored late retry answer; the R24 text and "What Changes" cover create and rename too; a Russian desktop live check is added. Reason: accepted as the critic asked. (Decided by the main agent on the engineer's delegation.)
12. The dialog body of decision 3 is: "The course and everything in it are deleted, including students' answers. Every student assigned to it loses access. This cannot be undone." (ru: «Курс и всё его содержимое будут удалены, в том числе ответы учеников. Все ученики, которым он назначен, потеряют к нему доступ. Это действие нельзя отменить.»). Reason: the answers of students unassigned earlier are deleted too, so the text must not tie the answers to assigned students only. (Decided by the main agent on the engineer's delegation.)

Research angles: one, the UI of the course list and the delete flows (`frontend-researcher`). Conclusion: the shared delete dialog, count hook and count line fit a course unchanged; the client lacks the delete call and the course count read; the backend deletes an assigned course with 204 and its count covers only students with an open lesson.

## Why

The backend can delete a course (courses R6), but the web client offers no way to do it, so a teacher cannot get rid of a course (#651).

## What Changes

- Each row of the course list gets a "Delete" action after "Rename".
- It opens a confirmation dialog that states what is lost and shows the affected-student count (courses R7).
- After the delete the row leaves the list, a message says so and focus moves on; a course already gone is reported the same way as in the other delete flows.
- After a course create, rename or delete, a list read in flight no longer undoes the change or leaves "Try again" busy.
- All in English and Russian, on desktop, phones and by keyboard.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-content-structure`: ADDED R22 (Delete control and dialog), R23 (affected-students count), R24 (after the delete), R25 (Russian, phones, keyboard, announcements).

## Out of scope

- Any backend change; undo, archive or restore of a course.
- Delete from the course page.
- Changes to the lesson, part and item delete dialogs, to the count hook and count line, and to link state, rail and back links.
- A rename of a course that was deleted elsewhere (it shows the generic not-found banner today).
- Live update of the list from other tabs.

## Impact

`frontend/` only: `api/courses.ts`, `api/deleteImpact.ts`, `pages/CoursesPage.tsx`, `pages/CourseDialogs.tsx`, the `en` and `ru` resources, Vitest and Playwright tests. Uses the existing `DELETE /api/teacher/courses/{courseId}` and `GET /api/teacher/courses/{courseId}/delete-impact`. No new dependency, no migration.
