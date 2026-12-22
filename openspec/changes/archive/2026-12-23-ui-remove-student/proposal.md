# The teacher removes a student from the Students page

## Clarifications

Unattended run. Sources: issue #648, `.agents/reports/ui-remove-student/clarify.md`, `.agents/reports/ui-remove-student/frontend-researcher-1.md` and `.agents/reports/ui-remove-student/frontend-spec-critic-1.md`. The `en` and `ru` copy (design.md "Copy") is a draft the engineer has not read.

### Decisions of the engineer (before the run)

1. Q: May the action call the existing endpoint? A: Yes: the remove action calls `DELETE /api/teacher/students/{id}` behind a confirmation dialog; this is not a stop. A new endpoint, a wider deletion or no confirmation is a stop. Undo: remove the row action and the dialog; data already removed stays removed.
2. Q: Which tone has the copy? A: Neutral in `en` and `ru` (#102). Undo: edit the strings.
3. Q: Are the notes of the issue binding? A: No, they are proposals. The deletion warning stays consistent with the deactivate-teacher dialog of #121 and the delete dialogs of #137. Undo: not needed.
4. Q: Is `web-course-students` in scope? A: No, it is #649. Undo: not needed.

### Engineer must look

5. **Tab order in two existing scenarios** (critique F1). "Remove" sits between "Password reset link" and the link box, so web-teacher-students R2-S1 and R3-S2 no longer hold as written. Options: (a) MODIFIED R2 and R3, copied whole from the main spec, changing only the Tab order; (b) treat the changed THEN as a stop. Choice: (a). Reason: the requirement changes through a delta the spec gate reviews, nothing is checked less, and each scenario keeps every assertion and gains one step, as R4-S5 of the answer changes on `main` did. Old R2-S1: "Tab from there reaches the new student's "Password reset link" button, then the link box's field and then its Copy". New: "Tab from there reaches the new student's "Password reset link" button, then its "Remove" button, then the link box's field and then its Copy". Old R3-S2: "and the next Tab reaches the link box's field and then its Copy". New: "and the next Tabs reach that row's "Remove" button, then the link box's field and then its Copy". The e2e tests of R2-S1 and R3-S2 in `frontend/e2e/students.spec.ts` change with them, and a fresh `reviewer` checks that test diff in the code phase. Undo: drop the two MODIFIED blocks and restore the two tests; the row order then has to keep "Remove" out of that Tab path. [decided by the main agent on the engineer's delegation]
6. **The way back after a mistaken removal** (critique F2). A removed student who has a password can return only through the join link: "Add student" answers 409 `STUDENT_EXISTS`, and the dialog does not say how. Options: (a) keep the accepted text; (b) add the sentence "If they already have a password, they can join you again only through your join link." Choice: (a). Reason: the accepted warning text stays, and the limit is recorded here and in design.md "Risks". Undo: (b), in `students.remove.body` en and ru and in R5-S2. [decided by the main agent on the engineer's delegation]
7. **Row icon** (Q2). Options: (a) `userOff`, with a one-line edit of `.agents/design/design-code.md`, which names `user-off` an admin row action (the research recommendation); (b) `trash`, already in the icon set; (c) no icon (contradicts web-teacher-students R1-S7 "icon and word"). Choice: (b). Reason: a one-line swap and no edit of a written design line on a delegation; the action deletes data for good, and the label and the dialog say what stays. Undo: (a), the icon name and the design-code line. [decided by the main agent on the engineer's delegation]
8. **The student's sign-in** (departs from the issue's Scope, which says the student "can still sign in"). Options: the issue's sentence, or "The student's account is not deleted." Choice: the latter. Reason: the sentence is false for a student who has no password, whose unused link this removal voids. Undo: edit two strings. [decided by the main agent on the engineer's delegation]
9. **Homework** (Q3). The backend also deletes the student's homework and live-session participation, and the dialog does not name them. Options: not named; or "…answers, with their answer files, and their homework are deleted". Choice: not named, as #121. Reason: the web client has no homework screen; same list as #121. Undo: edit `students.remove.body`. [decided by the main agent on the engineer's delegation]
10. **Voided password links** (Q4). This teacher's unused set-password or reset links for the student stop working, and the dialog is silent about it. Options: not named; or a fifth sentence "Unused password links you created for them stop working." Choice: not named, as #121. Reason: four sentences, same as #121's handling of links. Undo: edit `students.remove.body`. [decided by the main agent on the engineer's delegation]
11. **Where a failure is shown** (Q7; differs from #121). Options: in the dialog (as Unassign, #137 and "Turn off" of the join link); or close the dialog and show a page alert (#121). Choice: in the dialog. Reason: the teacher retries without reopening. Undo: move the message to the page. [decided by the main agent on the engineer's delegation]
21. **An existing join-link test changes** (code phase, after #864 merged). The Students page now always holds the empty status region of the removal message (web-client R31), so `findByRole('status')` in the Vitest test `[web-teacher-students/R4-S9]` (`StudentsJoinLink.test.tsx`) finds two regions. Options: (a) assert `statusTexts()` equal to exactly the "turned off" text, as the other tests of that file do since #864; (b) mount the region only once a remove dialog was opened. Choice: (a). Reason: the THEN is unchanged and nothing is checked less (exactly one non-empty status with the same text); (b) departs from the #864 pattern. A fresh `reviewer` checks the test diff. Undo: (b), and restore the assertion. [decided by the main agent on the engineer's delegation]

### Other answers

12. **Russian wording** (Q1). Options: (a) «Удалить из списка» for the row action, title and confirm; (b) «Открепить»; (c) «Убрать». en "Remove" / "Remove student". Choice: (a). Reason: it says the account stays; «Открепить» is the much weaker unassign action. Undo: edit the `ru` strings. [decided by the main agent on the engineer's delegation]
13. **R1 wording** (Q5). Options: MODIFIED R1 to name R3 and R5; or leave it. Choice: modify, copied whole from the main spec. Reason: "with a row action (R3)" would be incomplete. Undo: drop the MODIFIED block. [decided by the main agent on the engineer's delegation]
14. **Order with #864** (Q6). Options: wait for it; or go on. Choice: do not wait. If #864 merges first, the new status follows its pattern (a status region already there); if this change merges first, the PR notes that the second to merge converts the status message. Outcome: #864 merged first, its pattern is followed. Undo: not needed. [decided by the main agent on the engineer's delegation]
15. **Row button and order** (Q7). Options: quiet; or red text. Choice: quiet, after "Password reset link". Reason: red text is only for admin account actions. Undo: one prop. [decided by the main agent on the engineer's delegation]
16. **Danger button and first focus** (Q7). Options: the safe choice first and focused; or the confirm focused. Choice: "Keep student" first and focused, and the dialog's confirm is the only danger button. Reason: the design code's dialog rules. Undo: one ref. [decided by the main agent on the engineer's delegation]
17. **A 404 answer** (Q7). Options: treat as already removed; or show an error. Choice: drop the row and say "This student is no longer in your list. The list has been updated." Reason: as Unassign. Undo: route 404 to the error. [decided by the main agent on the engineer's delegation]
18. **After success** (Q7). Options: drop the row at once and reload; or reload only. Choice: drop at once, status message, list reload, and close that student's link box. Reason: with a reload only, the removed row stays until the list answers, and stays for good if it fails. Undo: remove the local drop. [decided by the main agent on the engineer's delegation]
19. **Focus** (Q7). Options: a named target; or leave it to the browser. Choice: after success or 404 the next row's "Remove", else the previous row's, else "Add student"; after cancel the same row's "Remove". Reason: not the next row's "Password reset link", where Enter issues a link at once. Undo: change the target. [decided by the main agent on the engineer's delegation]
20. **Warning text** (Q7). Options: the proposed text (design.md "Copy"); or other text. Choice: the proposed text, with no counts (no endpoint gives them), no `aria-describedby` and no alert role, as #121. Undo: edit the strings. [decided by the main agent on the engineer's delegation]

## Research

One angle, chosen by the orchestrator in the unattended run; no other was needed.

- `frontend-researcher-1` (UI, existing patterns, the backend contract as the UI sees it): `DELETE` answers 204, 404 `NOT_FOUND`, 401 or 403, and deletes assignments, lesson access, answers and their files, homework and live participation; the account stays; no counts endpoint. The page needs one dialog file and one API function, no token and no component. No open PR modifies `web-teacher-students`; #863 and #864 modify `web-client` only.

## Why

The backend can remove a student from a teacher, but the web client has no way to do it (found at Clarify of #121). The deletion is permanent, so the teacher must be told what is lost before confirming.

## What Changes

- Each row of `/teacher/students` gets a quiet "Remove" action.
- A confirmation dialog warns that course assignments, lesson access and answers with their answer files are deleted; on confirm it calls `DELETE /api/teacher/students/{id}`.
- The page drops the row, reports the result, closes that student's link box and keeps focus.
- New strings in `en` and `ru` under `students.remove`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-teacher-students`: ADDED R5 (remove a student); MODIFIED R1 (it names R3 and R5 as the row actions), R2 and R3 (only the Tab order of R2-S1 and R3-S2, which now passes "Remove").

## Impact

Frontend only: `StudentsPage.tsx`, a new `RemoveStudentDialog.tsx`, `api/teacherStudents.ts`, `en.json`, `ru.json`, `StudentsPage.test.tsx`, `e2e/students.spec.ts` (new tests, and the existing R2-S1 and R3-S2 tests gain one Tab step), screenshots. No backend, API, migration, dependency, token or shared component change. No `web-client` or `web-course-students` delta.

## Out of scope

- The unassign dialog of `web-course-students` (#649).
- Any backend change: a new endpoint, counts, a wider or narrower deletion.
- Naming homework, live participation, password links or the join link in the dialog.
- Removing several students at once, and undo of a removal.
- Changes to `.agents/design/`.
