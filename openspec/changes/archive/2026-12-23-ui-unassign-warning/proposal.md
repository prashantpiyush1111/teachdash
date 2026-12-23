# Proposal

## Clarifications

Unattended run: the engineer delegated every question of #649 to the main agent. Source: `.agents/reports/ui-unassign-warning/clarify.md`.

1. Q: Which dialog text? Options: (A) the draft strings below; (B) keep the current text. A: option A. `en`: "The student no longer sees the course. Their lesson access and answers in this course, with their answer files, are deleted. If the course is assigned again, none of the deleted data comes back, and all lessons start closed." `ru`: «Ученик больше не будет видеть курс. Его доступ к урокам и ответы в этом курсе вместе с файлами ответов будут удалены. Если снова прикрепить ученика к курсу, ничего из удалённого не вернётся, и все уроки будут закрыты.» Reason: accurate, and the same phrases as the other destructive warnings (#121, PR #868). Undo: edit the string. [decided by the main agent on the engineer's delegation]
2. Q: Name homework, which is deleted too? Options: (A) do not name it; (B) add "and their homework". A: option A. Reason: the same list as #121 and PR #868, and no web screen shows homework. Undo: add it to the string. [decided by the main agent on the engineer's delegation]
3. Q: Which spec requirements change? Options: (A) MODIFIED `web-course-students` R1 (S13) and R2 (S1) only; (B) R1 only. A: option A. Reason: R2-S1 quotes the Russian text, so R1 alone is not enough. Undo: drop the delta with the string change. [decided by the main agent on the engineer's delegation]
4. Q: How is the text proven? Options: (A) assert the literal text in Vitest for R1-S13 and in e2e for R2-S1; (B) rely on the existing bundle-key assertions. A: option A, as additions to the existing tests, none weakened. Reason: with bundle keys the tests stay green with any text. Undo: remove the added assertions. [decided by the main agent on the engineer's delegation]
5. Q: Does the dialog's structure change? Options: (A) one muted paragraph as today; (B) a second key, a list, or new layout, token, button or aria. A: option A. Reason: the design sources and the earlier destructive dialogs settle it, and only the words are wrong. Undo: a later change to the dialog. [decided by the main agent on the engineer's delegation]
6. Q: Are the busy and error states of the dialog shot too? Options: (A) add a busy crop and an error crop; (B) shoot the idle dialog only. A: option A. Reason: both states render under the longer body, and without them the visual review reports a list gap. Undo: drop the two crops. [decided by the main agent on the engineer's delegation]

## Why

Unassigning a student from a course permanently deletes their lesson access and answers in that course, but the confirmation dialog only says that the lessons are closed (issue #649). A teacher can destroy student work without being told.

## What Changes

- The body of the unassign-student dialog on the course page states what is deleted and that reassigning does not bring it back, in `en` and `ru` (key `courseStudents.unassign.body`).
- No change to the dialog's layout, buttons, focus or behaviour, and none to the backend.

## Out of scope

- Naming homework in the dialog text.
- Any change to the dialog's structure or behaviour, or to the backend.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-course-students`: R1 (scenario R1-S13) and R2 (scenario R2-S1) quote the new dialog text. No new scenario, scenario IDs unchanged.

## Impact

- `frontend/src/i18n/en.json`, `frontend/src/i18n/ru.json`: one string each.
- Tests: literal-text assertions added to the existing R1-S13 (`CourseStudents.test.tsx`) and R2-S1 (`courseStudentsFit.spec.ts`) tests.
- No API, dependency or database change.
- Open PR #871 also has a delta for `web-course-students`, but it modifies only R6, so the requirements do not conflict. Open PRs also edit `en.json` and `ru.json`, so the string edits stay minimal.

## Research conclusions

Unassign really deletes lesson access, answers, answer-file links, homework and live-session participation at once. The answer-file bytes go at a later cleanup run (03:00 UTC, uploads older than 7 days); nothing restores them, so "deleted" is right for the dialog. Vocabulary entries, the student account and the enrolment stay. The existing tests of the dialog text read the bundle key, so they neither break nor prove the words. Source: `.agents/reports/ui-unassign-warning/frontend-researcher-1.md`.
