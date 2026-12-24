# Proposal

## Why

The students, courses, lessons and teachers lists are cast with `String(...)` and no check, so a missing field renders as the text "undefined" (issue #866). The admin teacher page rejects such an entry since #570.

## Clarifications

No question was put to the engineer (unattended run).

1. What is guarded? Ids with `toId` (a non-empty string or a number); `name`, `email`, `timeZone` and `title` must be strings. `open`, `instructionLanguage`, `targetLanguage` and `nativeLanguage` are not required and keep today's handling. A null entry is the same `Error`, not a `TypeError`. `toId` moves to a small shared module in `frontend/src/api/` instead of being copied. Decided by the main agent on the engineer's delegation.
2. What does one bad entry do? It rejects the whole list: the page shows its normal load error with "Try again", never a partial list. The two silent lookups (web-student-content R2-S5 and R3-S6) keep their behaviour. Decided by the main agent on the engineer's delegation.
3. What changes in the specs? Existing scenarios are edited: web-teacher-students R1-S4, web-course-students R1-S10, web-student-content R1-S6 and R2-S9, web-student-teachers R1-S9, plus the requirement sentences that say what a load error is. No added requirement or scenario ID; only MODIFIED requirements. Decided by the main agent on the engineer's delegation.
4. What about the same unchecked casts elsewhere (`api/profile.ts:14`, `auth/AuthProvider.tsx:82`, `api/media.ts:30,45-48`, `api/adminTeachers.ts:78`)? Out of scope; they are follow-up issue #971. Decided by the main agent on the engineer's delegation.
5. UI design and tests? `UI design: none`, because nothing rendered changes and the existing load-error states are reused; no screenshots. Vitest unit tests only, no new e2e test. Decided by the main agent on the engineer's delegation.
6. What about the open PRs #951 (web-student-content R4, R8, R9) and #936 (R6, R7)? Both edit `frontend/src/api/studentLessons.ts`, in `listAnswers` and at the end of the file. This change should not need that file; if it does, the edit stays minimal and away from those lines. Neither PR modifies a requirement of this change. Decided by the main agent on the engineer's delegation.
7. Did an existing test change beyond an addition? One mock did: `[web-profile/R1-S4]` in `ProfilePage.test.tsx` answered `student/courses` with the languages list, whose entries have no id or title; it now answers `[]`. No assertion changed. Decided by the main agent on the engineer's delegation.

## Research

One angle, `frontend-researcher` (the parsers, their callers, the specs and the mocks): four parsers need a guard like `toTeacherStudent`; every caller already turns a rejection into its load error or a silent fallback, so no page code changes; no existing mock needs a change (the implementation found one, Clarification 7). The report predates #958 and #967; the requirement texts are copied from the current specs.

## What Changes

- A list with a malformed student, course, lesson or teacher is a load error instead of showing "undefined".

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-teacher-students`: R1 (R1-S4 covers a malformed student).
- `web-course-students`: R1 (R1-S10 covers a malformed student in the assign dialog).
- `web-student-content`: R1 (R1-S6, a malformed course), R2 (R2-S9, a malformed lesson).
- `web-student-teachers`: R1 (R1-S9, a malformed teacher).

## Out of scope

- The unchecked casts of Clarification 4 (follow-up issue #971).
- Requiring `open` or the language fields.
- Any change to page code, copy, styles or e2e tests.

## Impact

`frontend/src/api` (`teacherStudents.ts`, `studentCourses.ts`, `studentTeachers.ts`, `adminTeachers.ts`, a new `toId.ts`) and Vitest tests under `frontend/src`. No backend, API, copy, migration or dependency change.
